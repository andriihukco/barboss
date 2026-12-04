/** Quiet plucked-string loop and small effects, synthesised so there is nothing to license. */
let ctx: AudioContext | null = null;
let timer = 0;
let out: BiquadFilterNode | null = null;
let cut = 18000;
const SCALE = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392];

function pluck(f: number, when: number, gain: number, len = 1.6): void {
  const n = Math.round(ctx!.sampleRate / f), buf = ctx!.createBuffer(1, ctx!.sampleRate * len, ctx!.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = i < n ? Math.random() * 2 - 1 : (d[i - n] + d[i - n + 1]) * 0.4975;
  const s = ctx!.createBufferSource(), g = ctx!.createGain();
  s.buffer = buf; g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.001, when + len);
  s.connect(g).connect(bus()); s.start(when);
}
function bus(): AudioNode {
  if (!out) { out = ctx!.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = cut; out.connect(ctx!.destination); }
  return out;
}
/** Through the wall the music is only a hum. */
export function muffle(on: boolean): void { cut = on ? 420 : 18000; if (ctx && out) out.frequency.setTargetAtTime(cut, ctx.currentTime, 0.35); }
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
  o.connect(g).connect(bus()); o.start(t); o.stop(t + 0.55);
  pluck(f * 2, t, 0.05, 0.8); if (strong) pluck(110, t, 0.16, 1.4);
}
/** The end of a life: a horn and a thud, or a failing heartbeat; then a soft chord and a whoosh while the spirit climbs. Returns a way to hush it. */
export function deathScore(kind: 'car' | 'health'): () => void {
  ctx ??= new AudioContext(); void ctx.resume();
  const c = ctx, t0 = c.currentTime, master = c.createGain(); master.connect(c.destination);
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
  for (const f of [220, 261.6, 329.6, 440]) tone('sine', f, f * 1.008, 2, 9.5, 0.03, 2.2);
  noise(2.2, 7, 0.07, 300, 4200, 'bandpass');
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
/** A die on the table. */
export function knock(): void { if (ctx) pluck(170 + Math.random() * 120, ctx.currentTime, 0.12, 0.07); }
export function ding(): void { if (ctx) { pluck(1046, ctx.currentTime, 0.1, 0.5); pluck(1568, ctx.currentTime + 0.08, 0.1, 0.6); } }
/** Small brass bell above the door. */
export function doorbell(): void { if (ctx) { pluck(1568, ctx.currentTime, 0.08, 0.9); pluck(2093, ctx.currentTime + 0.14, 0.06, 0.9); } }
/** Something hard meets something hard: billiard balls, a puck, a flipper. `force` goes from 0 to 1, `pitch` in hertz. */
export function clack(force: number, pitch = 900): void { ctx ??= new AudioContext(); if (force > 0.02) pluck(pitch * (0.92 + Math.random() * 0.16), ctx.currentTime, 0.04 + Math.min(1, force) * 0.2, 0.06); }
