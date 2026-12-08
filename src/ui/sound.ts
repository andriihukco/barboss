/** Quiet plucked-string loop and small effects, synthesised so there is nothing to license. */
let ctx: AudioContext | null = null;
let timer = 0;
let out: BiquadFilterNode | null = null;
let cut = 18000;
const SCALE = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392];

/**
 * The mixer: one gain per kind of sound and one master, saved on this device. Web Audio sounds go through the gain nodes;
 * players that are plain <audio> elements (voices, the karaoke track) read `level()` instead.
 * `people` holds each other player's own volume and mute, by lower-case nickname.
 */
export type Channel = 'voice' | 'music' | 'piano' | 'karaoke' | 'fx';
export const CHANNELS: Channel[] = ['voice', 'music', 'piano', 'karaoke', 'fx'];
export interface Person { vol: number; mute: boolean }
export interface Mix extends Record<Channel, number> { master: number; off: boolean; people: Record<string, Person> }
const MIX_KEY = 'barboss.mix', QUIET: Person = { vol: 1, mute: false };
export const DEFAULT_MIX: Mix = { master: 1, voice: 1, music: 1, piano: 1, karaoke: 1, fx: 1, off: false, people: {} };
const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
/** Reads a saved mix; anything odd falls back to the default, and at most 300 people are kept. */
export function readMix(raw: unknown): Mix {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Mix>, people: Record<string, Person> = {};
  for (const [k, v] of Object.entries(o.people && typeof o.people === 'object' ? o.people : {}).slice(0, 300)) {
    const p = (v ?? {}) as Partial<Person>, q = { vol: unit(p.vol, 1), mute: p.mute === true };
    if (q.mute || q.vol !== 1) people[k.toLowerCase().slice(0, 40)] = q;
  }
  return { master: unit(o.master, 1), voice: unit(o.voice, 1), music: unit(o.music, 1), piano: unit(o.piano, 1), karaoke: unit(o.karaoke, 1), fx: unit(o.fx, 1), off: o.off === true, people };
}
let mix: Mix = (() => { try { return readMix(JSON.parse(localStorage.getItem(MIX_KEY) ?? 'null')); } catch { return DEFAULT_MIX; } })();
const heardMix = new Set<() => void>();
let gains: { master: GainNode; ch: Record<Channel, GainNode> } | null = null;
function applyMix(): void {
  if (!gains || !ctx) return;
  const t = ctx.currentTime;
  gains.master.gain.setTargetAtTime(mix.off ? 0 : mix.master, t, 0.03);
  for (const c of CHANNELS) gains.ch[c].gain.setTargetAtTime(mix[c], t, 0.03);
}
export const mixer = {
  get: (): Mix => mix,
  subscribe(fn: () => void): () => void { heardMix.add(fn); return () => heardMix.delete(fn); },
  set(patch: Partial<Omit<Mix, 'people'>>): void { mix = { ...mix, ...patch }; this.save(); },
  /** One other player's volume and mute; a nickname nobody set is at full volume. */
  person: (nick: string): Person => mix.people[nick.toLowerCase()] ?? QUIET,
  setPerson(nick: string, patch: Partial<Person>): void {
    const k = nick.toLowerCase().slice(0, 40), p = { ...(mix.people[k] ?? QUIET), ...patch }, people = { ...mix.people };
    if (!p.mute && p.vol === 1) delete people[k]; else people[k] = { vol: unit(p.vol, 1), mute: p.mute };
    mix = { ...mix, people }; this.save();
  },
  save(): void { try { localStorage.setItem(MIX_KEY, JSON.stringify(mix)); } catch { /* private mode: holds until the page closes */ } applyMix(); for (const fn of heardMix) fn(); },
};
/** How loud a kind of sound plays right now, 0 to 1: master times the channel, 0 while the sound is off. */
export const level = (c: Channel): number => (mix.off ? 0 : mix.master * mix[c]);
/** The gain node of a channel, made on first use. */
export function channel(c: Channel): AudioNode {
  const a = ctx ?? audioContext();
  if (!gains) {
    const master = a.createGain(); master.connect(a.destination);
    const ch = Object.fromEntries(CHANNELS.map((n) => { const g = a.createGain(); g.connect(master); return [n, g]; })) as Record<Channel, GainNode>;
    gains = { master, ch };
    master.gain.value = mix.off ? 0 : mix.master; for (const n of CHANNELS) ch[n].gain.value = mix[n];
  }
  return gains.ch[c];
}

function pluck(f: number, when: number, gain: number, len = 1.6, to: AudioNode = bus()): void {
  const n = Math.round(ctx!.sampleRate / f), buf = ctx!.createBuffer(1, ctx!.sampleRate * len, ctx!.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = i < n ? Math.random() * 2 - 1 : (d[i - n] + d[i - n + 1]) * 0.4975;
  const s = ctx!.createBufferSource(), g = ctx!.createGain();
  s.buffer = buf; g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.001, when + len);
  s.connect(g).connect(to); s.start(when);
}
function bus(): AudioNode {
  if (!out) { out = ctx!.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = cut; hallGain = ctx!.createGain(); hallGain.gain.value = hallVol; out.connect(hallGain).connect(channel('music')); }
  return out;
}
let hallGain: GainNode | null = null, hallVol = 1;
/** The admin's volume for the whole hall, 0 to 1. It sits before the player's own music volume, so both count. */
export function setHallVolume(v: number): void { hallVol = Math.min(1, Math.max(0, v)); if (hallGain && ctx) hallGain.gain.setTargetAtTime(hallVol, ctx.currentTime, 0.1); }
/** Through the wall the music is only a hum. */
export function muffle(on: boolean): void { cut = on ? 420 : 18000; if (ctx && out) out.frequency.setTargetAtTime(cut, ctx.currentTime, 0.35); }
/** The one audio context of the page, so one switch and one bus cover every sound. Throws when the browser has no Web Audio. */
export function audioContext(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error('no_audio');
    ctx = new Ctor();
  }
  void ctx.resume();
  return ctx;
}
let quiet = false;
/** The background loop stays silent while somebody sings. */
let side: ((on: boolean) => void) | null = null;
export function pauseMusic(on: boolean): void { quiet = on; side?.(on); }
/** A recorded song (the jukebox) goes through the same wall filter and goes quiet while somebody sings. */
export function joinBus(el: HTMLMediaElement, onQuiet: (on: boolean) => void): void {
  ctx ??= new AudioContext(); void ctx.resume();
  const src = ctx.createMediaElementSource(el); side = onQuiet;
  // The song comes out of every loudspeaker in the hall, so it is loud next to one and soft far from all.
  if (!speakers.length) return void src.connect(bus());
  for (const s of speakers) {
    const p = ctx.createPanner(), g = ctx.createGain();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.2; p.rolloffFactor = 0.8; p.maxDistance = 60;
    p.positionX.value = s.x; p.positionY.value = s.y; p.positionZ.value = s.z; g.gain.value = 1.6 / Math.sqrt(speakers.length);
    src.connect(p).connect(g).connect(bus());
  }
}
let speakers: { x: number; y: number; z: number }[] = [];
export const placeSpeakers = (list: { x: number; y: number; z: number }[]) => { speakers = list; };
/** Where the listener stands and which way the picture looks. */
export function hear(x: number, z: number, yaw: number): void {
  const l = ctx?.listener; if (!ctx || !l?.positionX) return;
  const t = ctx.currentTime;
  l.positionX.setTargetAtTime(x, t, 0.05); l.positionY.setTargetAtTime(1.5, t, 0.05); l.positionZ.setTargetAtTime(z, t, 0.05);
  l.forwardX.setTargetAtTime(Math.sin(yaw), t, 0.1); l.forwardY.setTargetAtTime(0, t, 0.1); l.forwardZ.setTargetAtTime(Math.cos(yaw), t, 0.1);
}
export const unjoinBus = () => { side = null; };
/** One sung note with a soft bass under it; the scale is A minor pentatonic with passing tones. */
export function melody(step: number, strong: boolean): void {
  ctx ??= new AudioContext();
  void ctx.resume();
  const f = 220 * 2 ** ([0, 2, 3, 5, 7, 8, 10, 12][step] / 12), t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  const to = channel('karaoke');
  o.connect(g).connect(to); o.start(t); o.stop(t + 0.55);
  pluck(f * 2, t, 0.05, 0.8, to); if (strong) pluck(110, t, 0.16, 1.4, to);
}
/** The end of a life: a horn and a thud, or a failing heartbeat; then a soft chord as the spirit rises out of the body, and a whoosh once it climbs. Returns a way to hush it. */
export function deathScore(kind: 'car' | 'health'): () => void {
  ctx ??= new AudioContext(); void ctx.resume();
  const c = ctx, t0 = c.currentTime, master = c.createGain(); master.connect(channel('fx'));
  const tone = (type: OscillatorType, f0: number, f1: number, at: number, len: number, gain: number, attack = 0.04) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0 + at); o.frequency.exponentialRampToValueAtTime(f1, t0 + at + len);
    g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(gain, t0 + at + Math.min(attack, len / 2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    o.connect(g).connect(master); o.start(t0 + at); o.stop(t0 + at + len + 0.05);
  };
  const noise = (at: number, len: number, gain: number, f0: number, f1: number, type: BiquadFilterType) => {
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = type; f.frequency.setValueAtTime(f0, t0 + at); f.frequency.exponentialRampToValueAtTime(f1, t0 + at + len);
    g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(gain, t0 + at + Math.min(0.6, len / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    s.connect(f).connect(g).connect(master); s.start(t0 + at);
  };
  if (kind === 'car') { tone('sawtooth', 415, 410, 0, 0.55, 0.07); tone('sawtooth', 523, 520, 0, 0.55, 0.06); noise(0.02, 0.4, 0.5, 1800, 300, 'lowpass'); tone('sine', 95, 32, 0.02, 0.5, 0.6, 0.01); }
  else for (const [at, g] of [[0, 0.55], [0.35, 0.4], [1.05, 0.45], [1.5, 0.3], [2.5, 0.35]]) { tone('sine', 62, 38, at, 0.2, g, 0.02); tone('sine', 52, 34, at + 0.17, 0.2, g * 0.6, 0.02); }
  tone('sine', 1000, 1000, kind === 'car' ? 0.8 : 3, 2.4, 0.03, 0.2);
  for (const f of [220, 261.6, 329.6, 440]) tone('sine', f, f * 1.008, 2, 11, 0.03, 2.2);
  noise(4.8, 7, 0.07, 300, 4200, 'bandpass'); // the whoosh starts as the spirit opens its arms and climbs
  return () => { master.gain.setTargetAtTime(0, c.currentTime, 0.2); setTimeout(() => master.disconnect(), 1200); };
}
export function setMusic(on: boolean): void {
  clearInterval(timer);
  if (!on) return;
  ctx ??= new AudioContext();
  void ctx.resume();
  let bar = 0;
  const play = () => {
    if (quiet) return;
    const root = [0, 2, 1, 3][bar++ % 4], t = ctx!.currentTime + 0.05;
    pluck(SCALE[root] / 2, t, 0.13, 2.4);
    for (let i = 0; i < 8; i++) if (i % 2 === 0 || Math.random() < 0.45) pluck(SCALE[(root + [0, 2, 4, 2, 5, 4, 2, 1][i]) % 8], t + i * 0.28, 0.06);
  };
  play();
  timer = window.setInterval(play, 2240);
}
/** The games room's own machine: a livelier tune that is only heard while the player is in that room. */
let roomTimer = 0, roomOn = false, roomHere = false;
export const roomMusicOn = (): boolean => roomOn;
export function setRoomHere(here: boolean): void { roomHere = here; }
export function setRoomMusic(on: boolean): void {
  clearInterval(roomTimer); roomOn = on;
  if (!on) return;
  ctx ??= new AudioContext(); void ctx.resume();
  let bar = 0;
  const play = () => {
    if (quiet || !roomHere) return;
    const root = [0, 3, 4, 2][bar++ % 4], t = ctx!.currentTime + 0.05;
    pluck(SCALE[root] / 2, t, 0.12, 1.2);
    for (let i = 0; i < 8; i++) pluck(SCALE[(root + [0, 2, 4, 7, 4, 2, 4, 5][i]) % 8], t + i * 0.16, 0.07, 0.9);
  };
  play();
  roomTimer = window.setInterval(play, 1280);
}
/** A die on the table. */
export function knock(): void { if (ctx) pluck(170 + Math.random() * 120, ctx.currentTime, 0.12, 0.07, channel('fx')); }
export function ding(): void { if (ctx) { pluck(1046, ctx.currentTime, 0.1, 0.5, channel('fx')); pluck(1568, ctx.currentTime + 0.08, 0.1, 0.6, channel('fx')); } }
/** Small brass bell above the door. */
/** The end of a game: three rising notes for a win, two falling ones for a loss, one soft note for a draw. Its visual twin is the result panel. */
export function outcome(kind: 'won' | 'lost' | 'draw'): void {
  if (!ctx) return;
  const at = ctx.currentTime, notes = kind === 'won' ? [784, 988, 1175] : kind === 'lost' ? [523, 392] : [659];
  notes.forEach((f, i) => pluck(f, at + i * 0.11, 0.1, kind === 'won' ? 0.55 : 0.4, channel('fx')));
}
/** The brass bell on the bar counter: one bright strike with a long ring. Its visual twin is the bell swinging on the button. */
export function counterBell(): void { if (ctx) { const t = ctx.currentTime, fx = channel('fx'); pluck(2349, t, 0.12, 1.6, fx); pluck(3520, t, 0.05, 0.9, fx); pluck(1175, t + 0.01, 0.06, 1.2, fx); } }
export function doorbell(): void { if (ctx) { pluck(1568, ctx.currentTime, 0.08, 0.9, channel('fx')); pluck(2093, ctx.currentTime + 0.14, 0.06, 0.9, channel('fx')); } }
/** Through a mirror: a glassy run of notes, up going in, down coming back. Its visual twin is the ripple on the glass and the white flash. */
export function glassStep(into: boolean): void { if (ctx) { const t = ctx.currentTime, fx = channel('fx'), notes = [1568, 1976, 2349, 3136]; (into ? notes : [...notes].reverse()).forEach((f, i) => pluck(f, t + i * 0.07, 0.06, 1.4, fx)); } }
/** A find in Задзеркалля: a soft rising pair, and a third bright note for a rare one. Its visual twin is the find's toast on the maze panel. */
export function sparkle(rare: boolean): void { if (ctx) { const t = ctx.currentTime, fx = channel('fx'); pluck(1318, t, 0.07, 0.6, fx); pluck(1760, t + 0.07, 0.07, 0.7, fx); if (rare) pluck(2637, t + 0.15, 0.08, 1.2, fx); } }
/** Something hard meets something hard: billiard balls, a puck, a flipper. `force` goes from 0 to 1, `pitch` in hertz. */
export function clack(force: number, pitch = 900): void { ctx ??= new AudioContext(); if (force > 0.02) pluck(pitch * (0.92 + Math.random() * 0.16), ctx.currentTime, 0.04 + Math.min(1, force) * 0.2, 0.06, channel('fx')); }

/**
 * Street sounds, all made here from noise and tones: the hum of the road, a car going by, a cat, and at Christmas sleigh bells and a cold wind.
 * They have their own filter: outside they are clear, inside they come through the wall.
 */
let air: { hum: GainNode; wind: GainNode; wall: BiquadFilterNode; master: GainNode } | null = null;
const noiseBuffer = (c: AudioContext, sec: number): AudioBuffer => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + (Math.random() * 2 - 1) * 0.08) / 1.04; d[i] = last * 3.2; } return b; };
function street(): NonNullable<typeof air> {
  if (air) return air;
  ctx ??= new AudioContext(); void ctx.resume();
  const c = ctx, master = c.createGain(), wall = c.createBiquadFilter(), hum = c.createGain(), wind = c.createGain();
  master.gain.value = 0; wall.type = 'lowpass'; wall.frequency.value = 400; wall.connect(master); master.connect(channel('fx'));
  const loop = (f: number, type: BiquadFilterType, out: GainNode) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(); s.buffer = noiseBuffer(c, 3); s.loop = true; fl.type = type; fl.frequency.value = f; s.connect(fl).connect(out); s.start(); };
  loop(260, 'lowpass', hum); loop(900, 'bandpass', wind); hum.connect(wall); wind.connect(wall); hum.gain.value = 0; wind.gain.value = 0;
  return (air = { hum, wind, wall, master });
}
/** Called a few times a second. `out` is how far outdoors the listener is (0 inside, 1 on the street), `traffic` how busy the road is near them (0 to 1). */
/** The player's own sound switch: off silences the street too. */
let deaf = false;
/** Whether the player turned the sound off. */
export const isDeaf = (): boolean => deaf;
export function setDeaf(on: boolean): void { deaf = on; if (air && ctx) air.master.gain.setTargetAtTime(0, ctx.currentTime, 0.1); }
export function streetBed(on: boolean, out: number, traffic: number, snow: boolean): void {
  on &&= !deaf;
  if (!on && !air) return;
  const a = street(), t = ctx!.currentTime;
  if (ctx!.state === 'suspended') void ctx!.resume();
  a.master.gain.setTargetAtTime(on ? 0.5 : 0, t, 0.6); a.wall.frequency.setTargetAtTime(out > 0.5 ? 16000 : 380, t, 0.4);
  a.hum.gain.setTargetAtTime((0.05 + traffic * 0.22) * (out > 0.5 ? 1 : 0.35), t, 0.5); a.wind.gain.setTargetAtTime(snow ? (out > 0.5 ? 0.05 : 0.01) : 0, t, 1.2);
}
/** A car going past: a rush of tyres and a falling engine note. `pan` is -1 left to 1 right. */
export function carPass(pan: number, big = false): void {
  if (!air || deaf) return;
  const c = ctx!, t = c.currentTime, len = big ? 3.4 : 2.4, p = c.createStereoPanner(), g = c.createGain(), s = c.createBufferSource(), f = c.createBiquadFilter(), o = c.createOscillator(), og = c.createGain();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  s.buffer = noiseBuffer(c, len); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1500, t + len * 0.45); f.frequency.exponentialRampToValueAtTime(420, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + len * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.type = 'sawtooth'; o.frequency.setValueAtTime(big ? 78 : 112, t); o.frequency.exponentialRampToValueAtTime(big ? 52 : 80, t + len);
  og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.1, t + len * 0.42); og.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(p); o.connect(og).connect(p); p.connect(air.wall); s.start(t); o.start(t); o.stop(t + len);
}
/** A cat's meow: a voice that rises and falls through two vowel-like filters. */
export function meow(pan = 0): void {
  if (!air || deaf) return;
  const c = ctx!, t = c.currentTime, len = 0.75, p = c.createStereoPanner(), g = c.createGain(), o = c.createOscillator(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter();
  p.pan.value = pan; o.type = 'sawtooth';
  o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(820, t + len * 0.35); o.frequency.linearRampToValueAtTime(430, t + len);
  f1.type = 'bandpass'; f1.Q.value = 4; f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1500, t + len * 0.4); f1.frequency.linearRampToValueAtTime(900, t + len);
  f2.type = 'bandpass'; f2.Q.value = 6; f2.frequency.value = 2600;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  const m = c.createGain(); m.gain.value = 1; o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(p).connect(air.wall); o.start(t); o.stop(t + len + 0.05);
}
/** Sleigh bells: a quick shake of small bright bells. */
export function sleighBells(pan = 0): void {
  if (!air || deaf) return;
  const c = ctx!, t = c.currentTime, p = c.createStereoPanner(); p.pan.value = pan; p.connect(air.wall);
  for (let i = 0; i < 9; i++) {
    const at = t + i * (0.07 + Math.random() * 0.05), f = 2400 + Math.random() * 1800, o = c.createOscillator(), h = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f; h.type = 'sine'; h.frequency.value = f * 2.4;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.03, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
    o.connect(g); h.connect(g); g.connect(p); o.start(at); h.start(at); o.stop(at + 0.4); h.stop(at + 0.4);
  }
}

/** The browser keeps every sound silent until the person taps or presses a key once; then the street may start. */
addEventListener('pointerdown', () => { if (ctx?.state === 'suspended') void ctx.resume(); }, { passive: true });
addEventListener('keydown', () => { if (ctx?.state === 'suspended') void ctx.resume(); }, { passive: true });

/**
 * The cellar: a low, slowly breathing drone while the player is down there, and now and then a creak or a whisper.
 * Visual twins: the dark (scene/Stage mood) for the drone, and a shade crossing the far side of the room (scene/shades) for each creak or whisper.
 */
let cellar: { gain: GainNode } | null = null;
export function cellarBed(on: boolean): void {
  on &&= !deaf;
  if (!on && !cellar) return;
  // Silent until the first tap has made the context.
  if (!ctx) return;
  const c = ctx;
  if (!cellar) {
    const gain = c.createGain(), low = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain();
    gain.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 180; low.connect(gain).connect(channel('fx'));
    for (const f of [46, 49.3, 69]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = c.createGain(); g.gain.value = f > 60 ? 0.25 : 0.5; o.connect(g).connect(low); o.start(); }
    const s = c.createBufferSource(), bp = c.createBiquadFilter(); s.buffer = noiseBuffer(c, 3); s.loop = true; bp.type = 'bandpass'; bp.frequency.value = 120; s.connect(bp).connect(low); s.start();
    lfo.frequency.value = 0.09; depth.gain.value = 70; lfo.connect(depth).connect(low.frequency); lfo.start();
    cellar = { gain };
  }
  cellar.gain.gain.setTargetAtTime(on ? 0.09 : 0, c.currentTime, on ? 1.5 : 0.4);
}
/** An old board creaking somewhere, or a whisper behind the player. `pan` is -1 left to 1 right. */
export function cellarScare(kind: 'creak' | 'whisper', pan = 0): void {
  if (!ctx || deaf || !cellar) return;
  const c = ctx, t = c.currentTime, p = c.createStereoPanner(), g = c.createGain(), f = c.createBiquadFilter(), s = c.createBufferSource();
  p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(channel('fx'));
  if (kind === 'creak') {
    // A slow saw scraped through a narrow band: wood under weight.
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(140, t + 0.5); o.frequency.linearRampToValueAtTime(80, t + 1.1);
    f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1100, t + 1.1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.15); g.gain.linearRampToValueAtTime(0.03, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 1.2);
    o.connect(f).connect(g).connect(p); o.start(t); o.stop(t + 1.25);
  } else {
    // Breath through a moving formant: a word you almost hear.
    s.buffer = noiseBuffer(c, 1.6); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(1800, t); f.frequency.linearRampToValueAtTime(2600, t + 0.4); f.frequency.linearRampToValueAtTime(1400, t + 1.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.3); g.gain.linearRampToValueAtTime(0.02, t + 0.9); g.gain.linearRampToValueAtTime(0, t + 1.5);
    s.connect(f).connect(g).connect(p); s.start(t); s.stop(t + 1.6);
  }
}
/**
 * The player's own cough after a drag held too long: three rough bursts of noise, each a bark that drops in pitch. Its visual twins are
 * the cough pose, the smoke coughed out and the «Кашель» note by the cigarette.
 */
export function cough(): void {
  if (!ctx || deaf) return;
  const c = ctx, fx = channel('fx'), buf = noiseBuffer(c, 0.4);
  [0, 0.34, 0.62].forEach((d, i) => {
    const at = c.currentTime + d, s = c.createBufferSource(), band = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; band.type = 'bandpass'; band.Q.value = 1.6;
    band.frequency.setValueAtTime(900 - i * 120, at); band.frequency.exponentialRampToValueAtTime(380, at + 0.22);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5 - i * 0.1, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
    s.connect(band).connect(g).connect(fx); s.start(at); s.stop(at + 0.3);
  });
}
