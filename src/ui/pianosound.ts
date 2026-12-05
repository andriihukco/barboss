import { frequency } from '../game/piano';

/** A piano made of sound waves: a note is a few sine and triangle waves with a soft knock at the start, and low notes ring longer than high ones. Nothing to download or license. */
let ctx: AudioContext | null = null, master: GainNode | null = null;
const voices = new Set<() => void>();

/** Starts the sound. Browsers allow it only after a tap or a key, so the first key press calls this. Throws when the browser has no Web Audio. */
export function unlock(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error('no_audio');
    ctx = new Ctor(); master = ctx.createGain(); master.gain.value = 0.9;
    const room = ctx.createDynamicsCompressor(); master.connect(room).connect(ctx.destination);
  }
  void ctx.resume();
  return ctx;
}

/** Plays a note until `off` is called (or it fades out by itself). @param velocity 0..1, how hard the key was hit. */
export function noteOn(midi: number, velocity = 0.8, when = 0): () => void {
  const c = unlock(), t = c.currentTime + when, f = frequency(midi), ring = Math.max(0.9, 3.4 - (midi - 36) * 0.045), peak = 0.22 * velocity * Math.min(1.3, 1.6 - midi / 120);
  const out = c.createGain(), tone = c.createBiquadFilter();
  tone.type = 'lowpass'; tone.frequency.value = Math.min(9000, f * 6 + 800 * velocity);
  out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(peak, t + 0.006); out.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.18); out.gain.exponentialRampToValueAtTime(0.0001, t + ring);
  out.connect(tone).connect(master!);
  const waves: [OscillatorType, number, number][] = [['sine', 1, 1], ['triangle', 2, 0.32], ['sine', 3, 0.14], ['sine', 4.01, 0.05]], stops: OscillatorNode[] = [];
  for (const [type, mult, level] of waves) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f * mult; g.gain.value = level;
    o.connect(g).connect(out); o.start(t); o.stop(t + ring + 0.05); stops.push(o);
  }
  // The hammer: a very short burst of noise.
  const len = Math.floor(c.sampleRate * 0.03), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const knock = c.createBufferSource(), kg = c.createGain();
  knock.buffer = buf; kg.gain.value = 0.05 * velocity; knock.connect(kg).connect(out); knock.start(t);
  let done = false;
  const off = () => {
    if (done) return; done = true; voices.delete(off);
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), now); out.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    for (const o of stops) o.stop(now + 0.35);
  };
  voices.add(off);
  // Too many notes at once would crackle: the oldest one is let go.
  if (voices.size > 28) voices.values().next().value?.();
  return off;
}
export function silence(): void { for (const off of [...voices]) off(); }

const heard = new Map<string, () => void>();
/** Somebody else plays: the farther away they are, the softer it is, and from across the hall it is gone. */
export function remoteNote(who: string, midi: number, velocity: number, on: boolean, distance: number): void {
  const key = `${who}:${midi}`;
  if (!on) { heard.get(key)?.(); heard.delete(key); return; }
  const level = velocity / (1 + (distance / 3) ** 2);
  if (distance > 16 || level < 0.03) return;
  try { heard.get(key)?.(); heard.set(key, noteOn(midi, Math.min(1, level))); } catch { /* no sound in this browser */ }
}
