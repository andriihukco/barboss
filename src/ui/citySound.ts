/** The sounds of the city ride, on the game's one sound system (sound.ts). Loaded with the city. Every one has a visual twin, named with it. */
import { audioContext, channel, isDeaf } from './sound';

let noise: AudioBuffer | null = null;
const hiss = (c: AudioContext): AudioBuffer => {
  if (noise) return noise;
  noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
};
function rush(from: number, to: number, len: number, loud: number): void {
  const c = audioContext(); if (c.state !== 'running' || isDeaf()) return;
  const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = hiss(c); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + len * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(channel('fx')); s.start(t); s.stop(t + len + 0.05);
}
/** The speed-up button starts working. Twin: amber fire, the ring of the button runs out. */
export const dashStart = (): void => rush(300, 1400, 0.45, 0.16);
/** It is empty. Twin: the button goes grey and counts the seconds. */
export const dashEmpty = (): void => rush(900, 200, 0.35, 0.1);
/** Nitro is lit. Twin: blue fire and a wider view. */
export const nitroStart = (bottles = 1): void => { rush(180 * bottles, 2000 + 900 * bottles, 0.9, 0.28 + 0.04 * bottles); rush(90, 300, 1.1, 0.3); };
/** Getting on (up) or off (down): a soft door and a click. Twin: the figure is on it or beside it. */
export const cityMount = (on: boolean): void => { rush(on ? 500 : 900, on ? 900 : 350, 0.12, 0.3); rush(120, 70, 0.16, 0.5); };
/** A coin: one short bright note, a step higher for each one right after the last. Twin: the coin jumps up and the counter grows. */
export function coin(streak: number): void {
  const c = audioContext(); if (c.state !== 'running' || isDeaf()) return;
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), scale = [0, 2, 4, 7, 9];
  const n = Math.min(14, streak); o.type = 'triangle'; o.frequency.value = 880 * 2 ** ((scale[n % 5] + 12 * Math.floor(n / 5)) / 12);
  g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(channel('fx')); o.start(t); o.stop(t + 0.18);
}
/** The player reached the place on the map. Twin: «Приїхали до точки», the line and the beam go. */
export function cityArrive(): void {
  const c = audioContext(); if (c.state !== 'running' || isDeaf()) return;
  [523, 659, 784].forEach((hz, i) => { const t = c.currentTime + i * 0.11, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g).connect(channel('fx')); o.start(t); o.stop(t + 0.55); });
}
/** Into a wall at speed. Twin: a jolt of the picture, and the speedometer falls. */
export function crash(hard: number): void {
  const c = audioContext(); if (c.state !== 'running' || isDeaf()) return;
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); g.gain.setValueAtTime(0.15 + 0.25 * hard, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  o.connect(g).connect(channel('fx')); o.start(t); o.stop(t + 0.3); rush(1200, 300, 0.2, 0.1 + 0.12 * hard);
}
/** The wind in the ears, louder and higher with speed. Twin: the speedometer and the wider view. `set` takes 0 … 1. */
export function wind(): { set(k: number): void; stop(): void } {
  const c = audioContext(), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = hiss(c); s.loop = true; f.type = 'bandpass'; f.Q.value = 0.5; f.frequency.value = 300; g.gain.value = 0; s.connect(f).connect(g).connect(channel('fx')); s.start();
  return {
    set(k) { g.gain.setTargetAtTime(isDeaf() ? 0 : 0.11 * k * k, c.currentTime, 0.15); f.frequency.setTargetAtTime(260 + 900 * k, c.currentTime, 0.15); },
    stop() { g.gain.setTargetAtTime(0, c.currentTime, 0.1); s.stop(c.currentTime + 0.6); },
  };
}
