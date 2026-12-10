import * as THREE from 'three';
import { SIP_SECONDS, sipClock, sipTilt, smokeBlow, smokeDraw } from './gesture';
import type { Pack } from './pack';
import type { Person } from './Person';

export const POSES = ['idle', 'walk', 'run', 'talk', 'drink', 'smoke', 'dance', 'mix', 'wave', 'wash', 'sing', 'play', 'cheer', 'cig', 'puff', 'ash', 'flick', 'bin', 'clap', 'laugh', 'shrug', 'think', 'facepalm', 'sad', 'bow', 'salute', 'scoop', 'throw', 'phone', 'stroke', 'sip', 'light', 'cough', 'aim'] as const;
export type Pose = (typeof POSES)[number];
type Rot = [x: number, y: number, z: number];
const e = new THREE.Euler(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = Math.sin;

/** Both arms at once: raised forward, spread from the body, elbow bend. */
const arms = (o: Record<string, Rot>, up: number, out: number, bend: number, side: 'both' | 'R' = 'both') => {
  o.RightArm = [-up, 0, 1.42 - out]; o.RightForeArm = [0, bend, 0];
  if (side === 'both') { o.LeftArm = [-up, 0, -1.42 + out]; o.LeftForeArm = [0, -bend, 0]; }
};

const ease = (x: number) => x * x * (3 - 2 * x);
/** 0 to 1 to 0 once per `period` seconds: up over `up`, held for `hold`, down over `down` (fractions of the period), resting for the rest. */
export const lift = (t: number, period: number, start: number, up: number, hold: number, down: number): number => {
  const u = (t % period) / period - start;
  if (u < 0) return 0;
  if (u < up) return ease(u / up);
  if (u < up + hold) return 1;
  return u < up + hold + down ? 1 - ease((u - up - hold) / down) : 0;
};
const mix = (a: Rot, b: Rot, k: number): Rot => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export { SIP_SECONDS };
/** Gestures with a beginning and an end; looping ones (talking, dancing, sipping) keep a clock of their own so a crowd does not move in step. */
export const ONCE: ReadonlySet<Pose> = new Set<Pose>(['wave', 'cheer', 'clap', 'laugh', 'shrug', 'think', 'facepalm', 'sad', 'bow', 'salute', 'scoop', 'throw', 'puff', 'ash', 'flick', 'bin', 'stroke', 'sip', 'light', 'cough']);
/** Seats below this (chairs, sofas, benches) get legs posed from the body's own measurements; higher ones (stools, saddles) keep the clip, which was made for a bar stool. */
export const LOW_SEAT = 0.62;
/**
 * How to sit on a low seat with the feet flat on the floor and the shins upright. With level thighs the hips stand one thigh-length lower
 * than when standing; a higher seat lifts them, and the thighs then slope down by `angle` from level so the feet still reach the floor.
 * Never lower than `pad` above the seat: that is the flesh under the hip bone. All lengths in metres in the world.
 */
export function lowSit(seatY: number, standHip: number, thigh: number, pad = 0.12): { hips: number; angle: number } {
  const hips = Math.max(seatY + pad, standHip - thigh), drop = Math.min(1, Math.max(0, (hips - (standHip - thigh)) / thigh));
  return { hips, angle: Math.asin(drop) };
}

/** Movements drawn on top of the base clip. */
export function overlay(pose: Pose, t: number, seated: boolean): Record<string, Rot> {
  const o: Record<string, Rot> = {};
  // Sitting still: hands rest on the thighs, now and then the guest leans on the elbows, the weight shifts, the head wanders and the chest breathes.
  if (seated && pose === 'idle') {
    const br = s(t * 1.6) * 0.012, on = lift(t, 17, 0.5, 0.06, 0.2, 0.08), sh = s(t * 0.21) * 0.025;
    o.RightArm = mix([-0.32, 0.05, 1.3], [-0.85, 0.1, 0.75], on); o.RightForeArm = mix([0, 0.85, 0], [0, 1.3, 0], on);
    o.LeftArm = mix([-0.32, -0.05, -1.3], [-0.85, -0.1, -0.75], on); o.LeftForeArm = mix([0, -0.85, 0], [0, -1.3, 0], on);
    o.Spine = [-0.06 + br + on * 0.3, sh, sh * 0.6]; o.Head = [0.04 + s(t * 0.7) * 0.02 - on * 0.15, s(t * 0.35) * 0.16, s(t * 0.5) * 0.02];
  }
  else if (pose === 'drink' || pose === 'sip') {
    // The hand with the glass is placed by `Hands`; here the head tips back with the glass, the chest a little with it, and the other hand rests.
    const k = sipTilt(pose === 'sip' ? t : sipClock(t));
    o.Head = [-0.24 * k + s(t * 0.6) * 0.02, s(t * 0.4) * 0.1 * (1 - k), 0]; o.Neck = [-0.1 * k, 0, 0]; o.Spine = [(seated ? -0.07 : 0) - 0.04 * k, 0, 0];
    // The glass is in the left hand; the right one rests (or keeps its cigarette, placed by `Hands`).
    if (seated) { o.RightArm = [-0.32, 0.05, 1.3]; o.RightForeArm = [0, 0.85, 0]; } else { o.RightArm = [0.08, 0, 1.3]; o.RightForeArm = [0, 0.45, 0]; }
  }
  else if (pose === 'smoke') {
    // The cigarette hangs at the hip, goes to the mouth for a long drag, comes down, and the head tips up to blow the smoke out.
    const k = smokeDraw(t), out = smokeBlow(t);
    o.RightArm = mix([-0.18, 0, 1.3], [-0.78, 0, 1.1], k); o.RightForeArm = mix([0, 0.9, 0], [0, 2.15, 0], k);
    o.Head = [-0.06 * k - 0.3 * out, s(t * 0.3) * 0.12 * (1 - k), 0]; o.Spine = [seated ? -0.07 : 0.03, 0, 0];
    if (!seated) { o.LeftArm = [-0.45, -0.1, -0.7]; o.LeftForeArm = [0, -1.9, 0]; } else { o.LeftArm = [-0.32, -0.05, -1.3]; o.LeftForeArm = [0, -0.85, 0]; }
  }
  else if (pose === 'stroke') {
    // Crouches next to a pet: back bent, knees apart, one hand on the knee; the other hand is placed by Sim on the animal.
    const b = s(t * 1.4) * 0.02;
    o.Spine = [0.5 + b, 0, 0]; o.Spine1 = [0.2, 0, 0]; o.Head = [-0.15 + b, s(t * 0.5) * 0.1, 0];
    o.LeftUpLeg = [-1.2, 0, 0.14]; o.RightUpLeg = [-1.2, 0, -0.14]; o.LeftLeg = [1.55, 0, 0]; o.RightLeg = [1.55, 0, 0]; o.LeftFoot = [-0.35, 0, 0]; o.RightFoot = [-0.35, 0, 0];
    o.LeftArm = [-0.7, -0.05, -0.55]; o.LeftForeArm = [0, -0.7, 0];
  }
  else if (pose === 'talk') { arms(o, 0.35 + s(t * 2.4) * 0.15, 0.2, 1.25 + s(t * 3.1) * 0.35, 'R'); o.Head = [s(t * 2.2) * 0.07, s(t * 1.1) * 0.14, s(t * 0.9) * 0.05]; }
  else if (pose === 'mix') { const k = s(t * 16) * 0.18; arms(o, 0.75 + k, 0.15, 1.5 - k); o.Head = [0.12, 0, 0]; }
  else if (pose === 'wash') { arms(o, 0.55 + s(t * 6) * 0.14, 0.1, 1.1); o.Head = [0.22, 0, 0]; }
  else if (pose === 'play') { arms(o, 0.75, 0.08, 0.75 + s(t * 9) * 0.06); o.RightForeArm = [0, 0.75 + s(t * 13) * 0.1, 0]; o.Head = [0.16, s(t * 1.7) * 0.06, 0]; }
  else if (pose === 'cig') { o.RightArm = [-0.3 + s(t * 0.9) * 0.04, 0, 1.22]; o.RightForeArm = [0, 1.5, 0]; o.Head = [0, s(t * 0.5) * 0.12, 0]; }
  // Lighting up: the cigarette at the lips, the head bowed a little to the flame (both hands are placed by `Hands`).
  else if (pose === 'light') { o.RightArm = [-0.76, 0, 1.12]; o.RightForeArm = [0, 2.15, 0]; o.Head = [0.12, 0, 0]; }
  // A cough: bent forward in jerks, the free fist to the mouth, the cigarette held away at the side.
  else if (pose === 'cough') { const k = Math.abs(s(t * 13)) * (t < 1.4 ? 1 : 0); o.Spine = [0.16 + k * 0.14, 0, 0]; o.Head = [0.22 + k * 0.16, 0, 0]; o.LeftArm = [-0.95, 0, -1.0]; o.LeftForeArm = [0, -2.3, 0]; o.RightArm = [-0.3, 0, 1.22]; o.RightForeArm = [0, 1.5, 0]; }
  // A weapon raised in both hands, the right arm straight ahead and the left under it, the head level.
  else if (pose === 'aim') { o.RightArm = [-1.42, 0, 0.3]; o.RightForeArm = [0, 0.25, 0]; o.LeftArm = [-1.42, 0, -0.3]; o.LeftForeArm = [0, -0.5, 0]; o.Head = [-0.06, 0, 0]; o.Spine = [-0.03, 0.12, 0]; }
  else if (pose === 'puff') { o.RightArm = [-0.76, 0, 1.12]; o.RightForeArm = [0, 2.15, 0]; o.Head = [-0.06, 0, 0]; }
  else if (pose === 'ash') { o.RightArm = [-0.5, 0, 1.12]; o.RightForeArm = [0, 0.8 + s(t * 24) * 0.14, 0]; o.Head = [0.22, 0, 0]; }
  else if (pose === 'flick') { o.RightArm = [-1.25, 0, 1.15]; o.RightForeArm = [0, 0.25, 0]; }
  // Into the urn: lean in a little and lower the hand over its mouth.
  else if (pose === 'bin') { o.RightArm = [-0.7, 0, 1.25]; o.RightForeArm = [0, 0.15, 0]; o.Spine = [0.22, 0, 0]; o.Head = [0.25, 0, 0]; }
  else if (pose === 'cheer') { const k = s(t * 10) * 0.2; o.LeftArm = [0, 0, 1 + k]; o.RightArm = [0, 0, -1 - k]; }
  else if (pose === 'clap') { arms(o, 0.95, 0.62 + s(t * 13) * 0.12, 1.95); o.Head = [0.05, 0, 0]; }
  else if (pose === 'laugh') { const k = s(t * 15) * 0.05; arms(o, 0.45, 0.25, 1.75); o.Head = [-0.3 + k, 0, s(t * 7) * 0.04]; o.Spine = [-0.1 + k, 0, 0]; }
  else if (pose === 'shrug') { const k = Math.min(1, t % 4 * 3); arms(o, 0.15 * k, 0.75, 1.3); o.Head = [0, 0, 0.14 * k]; }
  // Both hands hold the phone (placed by `Hands`); the head bows to the screen, with the small drift of someone reading.
  else if (pose === 'phone') { o.RightArm = [-0.95, 0.1, 0.55]; o.RightForeArm = [0, 1.9, 0]; o.LeftArm = [-0.95, -0.1, -0.55]; o.LeftForeArm = [0, -1.9, 0]; o.Neck = [0.26, 0, 0]; o.Head = [0.36 + s(t * 0.8) * 0.025, s(t * 0.37) * 0.06, s(t * 0.23) * 0.02]; o.Spine = [0.06, 0, 0]; }
  else if (pose === 'think') { o.RightArm = [-0.95, 0, 1.0]; o.RightForeArm = [0, 2.2, 0]; o.Head = [0.12, 0.22 + s(t * 0.8) * 0.06, 0.08]; }
  else if (pose === 'facepalm') { o.RightArm = [-1.15, 0, 1.0]; o.RightForeArm = [0, 2.35, 0]; o.Head = [0.4, 0, 0.05]; o.Spine = [0.1, 0, 0]; }
  else if (pose === 'sad') { o.Head = [0.5 + s(t * 0.9) * 0.03, 0, 0]; o.Spine = [0.14, 0, 0]; o.RightArm = [0.05, 0, 1.3]; o.LeftArm = [0.05, 0, -1.3]; }
  else if (pose === 'scoop') { const k = s(Math.min(Math.PI, t * 2.6)); o.Spine = [0.85 * k, 0, 0]; o.Head = [0.2 * k, 0, 0]; o.RightArm = [-0.5 * k, 0, 0.5]; o.LeftArm = [-0.5 * k, 0, -0.5]; o.RightForeArm = [0, 0.4, 0]; }
  else if (pose === 'throw') { o.RightArm = [-1.5, 0, 0.55]; o.RightForeArm = [0, 0.15, 0]; o.Spine = [-0.12, 0.25, 0]; }
  else if (pose === 'bow') { const k = s(Math.min(Math.PI, (t % 3) * 1.6)); o.Spine = [0.75 * k, 0, 0]; o.Head = [0.2 * k, 0, 0]; o.RightArm = [0, 0, 1.3]; o.LeftArm = [0, 0, -1.3]; }
  else if (pose === 'salute') { o.RightArm = [-0.5, 0, 1.9]; o.RightForeArm = [0, 2.45, 0]; o.Head = [-0.05, 0, 0]; }
  else if (pose === 'sing') {
    o.RightArm = [-0.72, 0, 1.15]; o.RightForeArm = [0, 2.05, 0]; o.LeftArm = [-0.5 + s(t * 1.6) * 0.45, 0, -0.85 + s(t * 1.1) * 0.3]; o.LeftForeArm = [0, -0.5, 0];
    o.Spine = [s(t * 1.3) * 0.05, s(t * 0.9) * 0.2, s(t * 2.6) * 0.05]; o.Head = [-0.08 + s(t * 2.6) * 0.05, 0, 0];
  } else if (pose === 'dance') {
    const b = t * 5.2; arms(o, 0.55 + s(b) * 0.4, 0.35, 1.5 + s(b * 2) * 0.2); o.Spine = [0.05, s(b * 0.5) * 0.28, s(b) * 0.1]; o.Head = [s(b * 2) * 0.08, 0, 0];
    if (!seated) { o.LeftUpLeg = [-0.25 - s(b) * 0.16, 0, 0.05]; o.LeftLeg = [0.5 + s(b) * 0.22, 0, 0]; o.RightUpLeg = [-0.25 + s(b) * 0.16, 0, -0.05]; o.RightLeg = [0.5 - s(b) * 0.22, 0, 0]; o.LeftFoot = [-0.25, 0, 0]; o.RightFoot = [-0.25, 0, 0]; }
  }
  return o;
}

export class Animator {
  pose: Pose = 'idle';
  seated = false;
  /** Seconds this person has been animated; actions that depend on the beat (a sip) read it. */
  get time(): number { return this.t; }
  private t = Math.random() * 8;
  /** Seconds since the pose changed: one-off gestures play from their start, not from wherever a running clock happens to be. */
  private since = 0;
  /** Seconds since the pose changed. */
  get began(): number { return this.since; }
  /** Keeps a one-off gesture where it is for `dt` more seconds. */
  hold(dt: number): void { this.since = Math.max(0, this.since - dt); }
  private was: Pose = 'idle';
  private started = false;
  constructor(private pack: Pack, private p: Person) {}

  /** `rate` scales the steps to the walking speed; `seatY` is the height of the seat. */
  update(dt: number, seatY = 0.46, rate = 1): void {
    const { pose, seated } = this, clips = this.pack.head.clips, moving = pose === 'walk' || pose === 'run';
    this.t += dt * (moving ? rate : pose === 'smoke' ? 0.55 : 1);
    if (pose !== this.was) { this.was = pose; this.since = 0; } else this.since += dt;
    const sipping = pose === 'drink' || pose === 'sip' || pose === 'smoke';
    const clip = clips[seated ? (sipping ? 'sit_drink' : 'sit') : sipping ? 'drink' : moving || pose === 'wave' ? pose : 'idle'];
    const f = (this.t * clip.fps) % clip.frames, a = Math.floor(f), b = (a + 1) % clip.frames, u = f - a;
    const k = this.started ? 1 - Math.exp(-dt * (moving ? 16 : 10)) : 1, top = overlay(pose, ONCE.has(pose) ? this.since : this.t, seated);
    this.started = true;
    for (const name of this.pack.head.bones) {
      const ref = clip.tracks[name], o = top[name];
      if (o) q.setFromEuler(e.set(o[0], o[1], o[2]));
      else if (ref) { const v = this.pack.i16(ref); q.set(v[a * 4], v[a * 4 + 1], v[a * 4 + 2], v[a * 4 + 3]).normalize(); q2.set(v[b * 4], v[b * 4 + 1], v[b * 4 + 2], v[b * 4 + 3]).normalize(); q.slerp(q2, u); }
      else if (pose === 'dance' || pose === 'cheer' || this.p.bones[name].quaternion.w < 0.9999) q.identity();
      else continue;
      this.p.bones[name].quaternion.slerp(q, k);
    }
    const hips = this.p.bones.Hips.position, h = clip.hips;
    let y = (h ? (h[a * 3 + 1] * (1 - u) + h[b * 3 + 1] * u) : 1) * this.p.hip + (seated ? (seatY - 0.46) / this.p.fit : 0) - (pose === 'dance' && !seated ? 0.05 + s(this.t * 10.4) * 0.015 : 0) - (pose === 'stroke' ? 0.26 : 0);
    if (seated && seatY < LOW_SEAT) {
      // The clip keeps the hips at bar-stool height: on a chair that leaves a body floating a hand's width above the seat.
      const fit = this.p.fit, sit = lowSit(seatY, this.p.hip * fit, this.p.bones.LeftLeg.position.length() * fit), up = Math.PI / 2 - sit.angle;
      y = sit.hips / fit;
      for (const [name, rot] of [['LeftUpLeg', [-up, -0.07, 0]], ['RightUpLeg', [-up, 0.07, 0]], ['LeftLeg', [up, 0, 0]], ['RightLeg', [up, 0, 0]], ['LeftFoot', [0, 0, 0]], ['RightFoot', [0, 0, 0]]] as const) {
        if (top[name]) continue; // a pose that moves the legs itself wins
        this.p.bones[name].quaternion.slerp(q.setFromEuler(e.set(rot[0], rot[1], rot[2])), k);
      }
    }
    hips.y += (y - hips.y) * k;
  }
}
