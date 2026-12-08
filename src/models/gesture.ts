import * as THREE from 'three';
import type { Pose } from './Animator';
import type { Person } from './Person';
import { bodyDir, bodyPoint, orientHand, solveArm, type Side } from './reach';

/**
 * Hands that do something on purpose: a glass carried and lifted to the lips, a cigarette brought to the mouth, a phone held where the eyes
 * can read it, a fist under the chin. Each of these is a point and a turn of the hand in the world, measured from the body's own head and
 * shoulders, and the arm is solved to reach it. So the glass meets the mouth on every figure, tall or short, sitting or standing.
 *
 * Everything moves through smoothed targets: a hand never jumps from one hold to the next, it travels.
 */

/** What a hand holds, as far as the hands care: the glass goes in the left hand, everything else in the right. Glass sizes are in metres after the glass is scaled into the hand. */
export type GlassGrip = { kind: 'glass'; r: number; top: number; tilt: number };
export type Grip = GlassGrip | { kind: 'cig' } | { kind: 'phone' } | { kind: 'snow' } | null;

/** How a held thing sits in the right hand, in the hand bone's own frame (metres): fingers along -x, palm towards -y, thumb towards +z. */
export const HELD = {
  /** Centre of a glass's grip: this far along the fingers, and out from the palm by the palm's thickness plus the glass's radius. */
  glass: { along: 0.07, palm: 0.028 },
  /** Filter end of a cigarette, through the web between the index and middle fingers (`across` towards the thumb) from the palm side. */
  cig: { along: 0.098, palm: 0.03, across: 0.019 },
  /** Centre of a phone held upright in the palm, its top towards the thumb, the screen away from the palm; the fingers curl round its far edge. */
  phone: { along: 0.078, palm: 0.021 },
  /** Centre of a snowball: the ball rests on the palm. */
  snow: { along: 0.075, palm: 0.02 },
} as const;

const smoother = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10); };

/** One sip, in seconds: the glass comes up, tips while the drinker drinks, and goes back down. */
export const SIP = { up: 0.5, hold: 0.62, down: 0.55 } as const;
export const SIP_SECONDS = SIP.up + SIP.hold + SIP.down;
/** Seconds the flame is held under the tip before the hand goes back down. */
export const LIGHT_HOLD = 1.2;
/** How far the glass has travelled to the lips, 0 to 1, `s` seconds into a sip. */
export function sipReach(s: number): number {
  if (s <= 0) return 0;
  if (s < SIP.up) return smoother(s / SIP.up);
  if (s < SIP.up + SIP.hold) return 1;
  return 1 - smoother((s - SIP.up - SIP.hold) / SIP.down);
}
/** How far the glass is tipped, 0 to 1: it starts to tip just before the lips, tips further while drinking, and is level again early on the way down. */
export function sipTilt(s: number): number {
  const lead = SIP.up * 0.55;
  if (s <= lead) return 0;
  if (s < SIP.up) return 0.5 * smoother((s - lead) / (SIP.up - lead));
  if (s < SIP.up + SIP.hold) return 0.5 + 0.5 * smoother((s - SIP.up) / (SIP.hold * 0.8));
  return 1 - smoother((s - SIP.up - SIP.hold) / (SIP.down * 0.6));
}
/** A guest with a drink takes a sip now and then: seconds into the current sip on a clock that keeps going (negative while resting). */
export const sipClock = (t: number): number => (t % 7.5) - 2.2;

/** A drag on a cigarette, in seconds: to the lips, a long draw, down. */
export const PUFF = { up: 0.45, hold: 0.6, down: 0.45 } as const;
const puffAt = (s: number) => s <= 0 ? 0 : s < PUFF.up ? smoother(s / PUFF.up) : s < PUFF.up + PUFF.hold ? 1 : 1 - smoother((s - PUFF.up - PUFF.hold) / PUFF.down);
/** Guests who smoke draw on the cigarette now and then (the smoke clock runs slower than real time). */
const smokeClock = (t: number) => (t % 4.4) - 1.2;
/** How far a smoking guest's cigarette is at the lips, 0 to 1, and how far the head is tipped up blowing the smoke out after. */
export const smokeDraw = (t: number): number => puffAt(smokeClock(t));
export const smokeBlow = (t: number): number => { const s = smokeClock(t) - PUFF.up - PUFF.hold - 0.15; return s <= 0 ? 0 : s < 0.35 ? smoother(s / 0.35) : 1 - smoother((s - 0.75) / 0.5); };

/** Points on the face, in metres in the head's own frame (up from the neck, forward): they move as the head tips. */
const FACE = { mouth: [0.05, 0.145], chin: [0.005, 0.13], eyes: [0.13, 0.145], brow: [0.165, 0.145] } as const;
export function facePoint(p: Person, at: keyof typeof FACE, out: THREE.Vector3, side = 0): THREE.Vector3 {
  const [up, fwd] = FACE[at];
  return p.bones.Head.localToWorld(out.set(side / p.fit, up / p.fit, fwd / p.fit));
}

/** Where a hand should be and how it should be turned. `arm` false: only the wrist turns, the arm keeps the animated gesture. */
interface Plan { wrist: THREE.Vector3; thumb: THREE.Vector3; fingers: THREE.Vector3; pole: THREE.Vector3; on: boolean; arm: boolean }
const plan = (): Plan => ({ wrist: new THREE.Vector3(), thumb: new THREE.Vector3(), fingers: new THREE.Vector3(), pole: new THREE.Vector3(), on: false, arm: true });
const UP = new THREE.Vector3(0, 1, 0);
const fwd = new THREE.Vector3(), left = new THREE.Vector3(), back = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const palm = new THREE.Vector3(), fing = new THREE.Vector3(), thumb = new THREE.Vector3(), g = new THREE.Vector3(), w = new THREE.Vector3(), w2 = new THREE.Vector3();
const inv = new THREE.Quaternion(), qq = new THREE.Quaternion();

/** Poses in which a glass is simply carried in the left hand; a sip is drawn on top of `drink` and `sip`. Smoking is done with the other hand. */
const CARRY: ReadonlySet<Pose> = new Set<Pose>(['idle', 'walk', 'run', 'talk', 'drink', 'sip', 'sad', 'shrug', 'cig', 'puff', 'ash', 'flick', 'bin', 'light', 'cough']);
/** Poses in which a cigarette (or a heater, or a vape) stays in the right hand. */
const SMOKES: ReadonlySet<Pose> = new Set<Pose>(['cig', 'smoke', 'puff', 'ash', 'light', 'sip', 'drink', 'cough']);
/** Gestures that put a hand to the face; done with the left hand when the right one holds a glass. */
const FACEWORK: ReadonlySet<Pose> = new Set<Pose>(['think', 'facepalm', 'salute']);

/** Thumb direction for a hand given where its palm faces and its fingers point (the two need not be square). */
function thumbOf(side: Side, palmDir: THREE.Vector3, fingers: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  // Right hand: palm = thumb × fingers, so thumb = fingers × palm. Left hand: palm = fingers × thumb, so thumb = palm × fingers.
  return side === 'Right' ? out.crossVectors(fingers, palmDir).normalize() : out.crossVectors(palmDir, fingers).normalize();
}
/** Palm direction of a hand from its thumb and fingers. */
function palmOf(side: Side, th: THREE.Vector3, fingers: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  return side === 'Right' ? out.crossVectors(th, fingers).normalize() : out.crossVectors(fingers, th).normalize();
}

export class Hands {
  private want = { Right: plan(), Left: plan() };
  /** Smoothed targets in the body's own frame, so walking and turning carry them along without lag. */
  private now = { Right: plan(), Left: plan() };
  private k = { Right: 0, Left: 0 };
  /** How much of the arm is solved, apart from the wrist: a gesture with a glass keeps its own arm. */
  private ka = { Right: 0, Left: 0 };
  private fresh = true;

  /**
   * Called after the animator has posed the body. `t` is the pose's running clock, `since` the seconds since it began.
   * Arms that have nothing to hold ease back into the animated pose.
   */
  update(p: Person, dt: number, pose: Pose, t: number, since: number, seated: boolean, grip: Grip, held: GlassGrip | null = null): void {
    const R = this.want.Right, L = this.want.Left;
    R.on = false; L.on = false; R.arm = true; L.arm = true;
    p.group.updateMatrixWorld(true);
    bodyDir(p, 0, 0, 1, fwd); bodyDir(p, 1, 0, 0, left); back.copy(fwd).negate();
    const glass = held ?? (grip?.kind === 'glass' ? grip : null), right = grip && grip.kind !== 'glass';

    if (glass && (CARRY.has(pose) || FACEWORK.has(pose))) this.glass(p, L, 'Left', glass, pose, t, since, seated);
    else if (glass) this.upright(p, L, 'Left');
    if (grip?.kind === 'cig' && SMOKES.has(pose)) this.cig(p, R, pose, t, since);
    if (grip?.kind === 'cig' && pose === 'light') this.light(p, L, since, !!glass);
    if (grip?.kind === 'phone' && pose === 'phone') this.phone(p, R, L, t);
    if (FACEWORK.has(pose)) this.face(p, right ? L : R, right ? 'Left' : 'Right', pose, since, right || glass ? null : L);
    if (pose === 'sing') this.sing(p, R, L, t);
    if (pose === 'shrug') this.shrug(p, right ? null : R, glass ? null : L, since);
    if (pose === 'clap') this.clap(p, R, L, since);
    if (pose === 'wave' && !grip) this.wave(p, R);
    this.apply(p, dt);
  }

  /** The glass carried at the chest, lifted to the lips for a sip. */
  private glass(p: Person, R: Plan, side: Side, gl: GlassGrip, pose: Pose, t: number, since: number, seated: boolean): void {
    const s = pose === 'sip' ? since : pose === 'drink' ? sipClock(t) : -1, reach = sipReach(s), tip = sipTilt(s), m = side === 'Right' ? 1 : -1;
    // Resting: low in front of the chest, a little off the middle on its own side, as a glass is held while talking.
    bodyPoint(p, `${side}Arm`, 0.07 * m, seated ? -0.27 : -0.3, 0.27, a);
    if (pose === 'walk' || pose === 'run') a.y += Math.sin(t * (pose === 'run' ? 9 : 6.5)) * 0.006;
    // At the lips: the glass tipped back towards the face by up to `tilt`, its near rim on the lower lip.
    facePoint(p, 'mouth', b);
    const ang = gl.tilt * tip;
    g.copy(UP).multiplyScalar(Math.cos(ang)).addScaledVector(back, Math.sin(ang)).normalize();
    // From the rim back to the glass's centre: down its axis by `top`, away from the face by the radius.
    c.copy(fwd).addScaledVector(g, -fwd.dot(g)).normalize();
    b.addScaledVector(g, -gl.top).addScaledVector(c, gl.r * 0.9).addScaledVector(fwd, 0.012);
    a.lerp(b, reach).addScaledVector(fwd, Math.sin(Math.PI * reach) * 0.05);
    // The palm faces the middle of the body and a little forward at rest, square to the face at the lips.
    palm.copy(left).multiplyScalar(m).addScaledVector(fwd, 0.35 * (1 - reach)).normalize();
    thumb.copy(g);
    if (side === 'Right') fing.crossVectors(palm, thumb).normalize(); else fing.crossVectors(thumb, palm).normalize(); // right hand: fingers = palm × thumb
    this.hold(R, side, 'glass', a, thumb, fing, gl.r);
    // The elbow hangs out and back while carrying, and swings forward and down under the glass as it comes up.
    R.pole.copy(left).multiplyScalar(m * (-0.7 + 0.35 * reach)).addScaledVector(UP, -1).addScaledVector(back, 0.15 - 0.75 * reach).normalize();
    R.on = true;
  }

  /** Any other gesture with a glass in the hand: the arm does the gesture, the wrist keeps the glass upright. */
  private upright(p: Person, R: Plan, side: Side): void {
    const fore = p.bones[`${side}ForeArm`], hand = p.bones[`${side}Hand`];
    fore.getWorldPosition(a); hand.getWorldPosition(b);
    fing.copy(b).sub(a); fing.y = 0;
    if (fing.lengthSq() < 1e-6) fing.copy(fwd);
    fing.normalize();
    R.wrist.copy(b); R.thumb.copy(UP); R.fingers.copy(fing); R.pole.copy(UP).negate(); R.on = true; R.arm = false;
  }

  /** A wave: the arm does the clip's wave, the wrist turns the open palm to the people in front, fingers up. */
  private wave(p: Person, R: Plan): void {
    p.bones.RightHand.getWorldPosition(R.wrist);
    R.fingers.copy(UP).addScaledVector(left, -0.15).normalize();
    thumbOf('Right', palm.copy(fwd), R.fingers, R.thumb);
    R.pole.copy(UP).negate(); R.on = true; R.arm = false;
  }

  /** Fills a plan from where the held thing's grip centre should be. `radius` is how far that centre sits off the palm. */
  private hold(P: Plan, side: Side, what: 'glass' | 'cig' | 'phone', centre: THREE.Vector3, th: THREE.Vector3, fingers: THREE.Vector3, radius = 0): void {
    const h = HELD[what];
    palmOf(side, th, fingers, w);
    P.wrist.copy(centre).addScaledVector(fingers, -h.along).addScaledVector(w, -(h.palm + radius));
    if ('across' in h) P.wrist.addScaledVector(th, -h.across);
    P.thumb.copy(th); P.fingers.copy(fingers);
  }

  /** The cigarette: low by the hip between drags, the filter to the lips for one, a tap of the ash. */
  private cig(p: Person, R: Plan, pose: Pose, t: number, since: number): void {
    const k = pose === 'puff' ? puffAt(since) : pose === 'smoke' ? puffAt(smokeClock(t)) : pose === 'light' ? smoother(since / 0.4) : 0;
    // Resting: the hand loose by the right hip, fingers forward and down, the cigarette pointing out to the side.
    bodyPoint(p, 'RightArm', -0.04, -0.46, 0.16, a);
    palm.copy(left).addScaledVector(back, 0.3).normalize();
    fing.copy(fwd).addScaledVector(UP, -0.6).normalize();
    if (pose === 'ash') { const tap = Math.max(0, Math.sin(since * 22)) * (since < 0.9 ? 1 : 0); a.addScaledVector(fwd, 0.08).addScaledVector(UP, 0.12 - tap * 0.025); fing.addScaledVector(UP, -tap * 0.6).normalize(); }
    // At the lips: the palm turned to the face, the fingers across the mouth, the filter between the lips.
    facePoint(p, 'mouth', b, -0.018);
    b.addScaledVector(fwd, 0.005);
    const palmUp = w.copy(back).addScaledVector(left, 0.25).normalize(), fingUp = w2.copy(UP).multiplyScalar(0.85).addScaledVector(left, 0.5).normalize();
    a.lerp(b, k); palm.lerp(palmUp, k).normalize(); fing.lerp(fingUp, k).normalize();
    thumbOf('Right', palm, fing, thumb);
    this.hold(R, 'Right', 'cig', a, thumb, fing);
    // The elbow stays low: it comes forward under the hand for a drag instead of flaring out.
    R.pole.copy(left).multiplyScalar(-1 + k * 0.4).addScaledVector(UP, -1).addScaledVector(fwd, k * 0.5).normalize();
    R.on = true;
  }

  /**
   * Lighting up: the right hand holds the cigarette at the lips (see `cig`), the left brings the flame up under its tip and cups it.
   * With a glass in the left hand there is no free hand for a lighter: the glass stays down and the lighting is only seen in first person.
   */
  private light(p: Person, L: Plan, since: number, glass: boolean): void {
    if (glass) return;
    const k = smoother(since / 0.45) * (1 - smoother((since - LIGHT_HOLD) / 0.35));
    bodyPoint(p, 'LeftArm', 0.02, -0.4, 0.15, a);
    facePoint(p, 'mouth', b, 0.02); b.addScaledVector(fwd, 0.09).addScaledVector(UP, -0.05);
    a.lerp(b, k);
    fing.copy(UP).multiplyScalar(0.6).addScaledVector(left, -0.5).addScaledVector(fwd, 0.3).normalize(); palm.copy(left).multiplyScalar(-0.6).addScaledVector(back, 0.6).normalize();
    thumbOf('Left', palm, fing, L.thumb); L.fingers.copy(fing);
    L.wrist.copy(a).addScaledVector(fing, -0.07);
    L.pole.copy(left).multiplyScalar(0.6).addScaledVector(UP, -1).addScaledVector(fwd, 0.4 * k).normalize(); L.on = true;
  }

  /** The phone in the right hand at chest height, the screen turned to the eyes; the left hand steadies it and its thumb taps. */
  private phone(p: Person, R: Plan, L: Plan, t: number): void {
    bodyPoint(p, 'Spine2', -0.035, 0.1 + Math.sin(t * 0.7) * 0.004, 0.3, a);
    facePoint(p, 'eyes', b);
    const n = palm.copy(b).sub(a).normalize(); // screen normal, towards the eyes; the palm is behind the screen and faces the same way
    const up = thumb.copy(UP).addScaledVector(fwd, 0.4).addScaledVector(n, -UP.dot(n) - 0.4 * fwd.dot(n)).normalize(); // the phone's top, away from the user
    // The phone stands upright in the hand: the thumb side towards its top, the fingers across it (right hand: fingers = palm × thumb).
    fing.crossVectors(n, up).normalize();
    this.hold(R, 'Right', 'phone', a, up, fing);
    R.pole.copy(left).multiplyScalar(-0.8).addScaledVector(UP, -1).addScaledVector(back, 0.2).normalize();
    R.on = true;
    // The left hand under the phone's lower left corner, palm up against its back, fingers along it; its thumb taps now and then.
    const edge = c.copy(fing).multiplyScalar(fing.dot(left) > 0 ? 1 : -1), tap = Math.pow(Math.max(0, Math.sin(t * 7.3) * Math.sin(t * 2.1)), 3) * 0.01;
    const lp = w.copy(n).multiplyScalar(0.9).addScaledVector(edge, -0.35).normalize(), lf = w2.copy(up).addScaledVector(edge, -0.25).normalize();
    L.wrist.copy(a).addScaledVector(edge, 0.03).addScaledVector(up, -0.095).addScaledVector(n, -0.03 + tap);
    thumbOf('Left', lp, lf, L.thumb); L.fingers.copy(lf);
    L.pole.copy(left).multiplyScalar(0.8).addScaledVector(UP, -1).addScaledVector(back, 0.2).normalize();
    L.on = true;
  }

  /** A hand to the face: a fist under the chin, a palm over the eyes, a salute at the brow. `other` steadies the elbow when thinking. */
  private face(p: Person, P: Plan, side: Side, pose: Pose, since: number, other: Plan | null): void {
    const s = side === 'Right' ? -1 : 1, rise = smoother(since / 0.45);
    if (pose === 'think') {
      facePoint(p, 'chin', a, 0.01 * s); a.addScaledVector(UP, -0.03);
      fing.copy(UP).addScaledVector(back, 0.3).normalize(); palm.copy(back).addScaledVector(left, -0.3 * s).normalize();
      P.wrist.copy(a).addScaledVector(fing, -0.08);
      P.pole.copy(UP).multiplyScalar(-1).addScaledVector(fwd, 0.6).normalize();
    } else if (pose === 'facepalm') {
      facePoint(p, 'eyes', a, 0.01 * s); a.addScaledVector(fwd, 0.035);
      fing.copy(UP).multiplyScalar(0.55).addScaledVector(left, -0.85 * s).normalize(); palm.copy(back);
      P.wrist.copy(a).addScaledVector(fing, -0.06);
      P.pole.copy(UP).multiplyScalar(-1).addScaledVector(left, 0.6 * s).normalize();
    } else {
      facePoint(p, 'brow', a, 0.05 * s); a.addScaledVector(fwd, 0.01);
      fing.copy(left).multiplyScalar(-s * 0.85).addScaledVector(UP, 0.3).addScaledVector(fwd, 0.2).normalize(); palm.copy(UP).multiplyScalar(-0.35).addScaledVector(fwd, -0.2).addScaledVector(left, 0.0).normalize();
      P.wrist.copy(a).addScaledVector(fing, -0.13);
      P.pole.copy(left).multiplyScalar(s).addScaledVector(UP, -0.2).normalize();
    }
    // The hand comes up from the side instead of appearing at the face.
    if (rise < 1) { bodyPoint(p, `${side}Arm`, 0.02 * s, -0.4, 0.15, b); P.wrist.lerpVectors(b, P.wrist, rise); }
    thumbOf(side, palm, fing, P.thumb); P.fingers.copy(fing); P.on = true;
    if (other && pose === 'think') {
      // The other forearm across the body, the hand under the thinking elbow.
      bodyPoint(p, 'Spine1', 0.1 * s, 0.02, 0.2, other.wrist);
      other.fingers.copy(left).multiplyScalar(s); other.thumb.copy(UP);
      other.pole.copy(UP).multiplyScalar(-1).addScaledVector(left, -s * 0.5).normalize(); other.on = true;
    }
  }

  /** A shrug: elbows stay by the sides, forearms open out, palms turn up, and the hands lift a little with the shoulders. */
  private shrug(p: Person, R: Plan | null, L: Plan | null, since: number): void {
    const k = smoother(since / 0.35) * (1 - smoother((since - 1.6) / 0.5));
    for (const [P, side, s] of [[R, 'Right', -1], [L, 'Left', 1]] as const) {
      if (!P) continue;
      bodyPoint(p, `${side}Arm`, s * (0.02 + 0.2 * k), -0.42 + 0.1 * k, 0.12 + 0.12 * k, P.wrist);
      palm.copy(UP).multiplyScalar(k).addScaledVector(left, -s * (1 - k)).normalize(); fing.copy(fwd).addScaledVector(left, s * 0.6 * k).addScaledVector(UP, -0.5 * (1 - k)).normalize();
      thumbOf(side, palm, fing, P.thumb); P.fingers.copy(fing);
      P.pole.copy(UP).multiplyScalar(-1).addScaledVector(back, 0.4).addScaledVector(left, s * 0.3).normalize(); P.on = true;
    }
  }

  /** Singing: the right fist holds a microphone just under the mouth; the other hand opens out with the song. */
  private sing(p: Person, R: Plan, L: Plan, t: number): void {
    const sway = Math.sin(t * 1.6);
    bodyPoint(p, 'LeftArm', 0.08 + 0.06 * sway, -0.26 + 0.08 * Math.sin(t * 1.1), 0.3, L.wrist);
    palm.copy(UP).multiplyScalar(0.7).addScaledVector(left, -0.3).normalize(); fing.copy(fwd).addScaledVector(left, 0.5).normalize();
    thumbOf('Left', palm, fing, L.thumb); L.fingers.copy(fing);
    L.pole.copy(UP).multiplyScalar(-1).addScaledVector(left, 0.5).normalize(); L.on = true;
    facePoint(p, 'mouth', a); a.addScaledVector(fwd, 0.06).addScaledVector(UP, -0.12 + Math.sin(t * 1.3) * 0.008);
    fing.copy(left).addScaledVector(fwd, 0.25).normalize(); palm.copy(back).addScaledVector(left, 0.2).normalize();
    thumbOf('Right', palm, fing, R.thumb); R.fingers.copy(fing);
    R.wrist.copy(a).addScaledVector(fing, -0.07);
    R.pole.copy(UP).multiplyScalar(-1).addScaledVector(left, -0.5).normalize(); R.on = true;
  }

  /** Clapping: the palms meet in front of the chest, sharply, and part again. */
  private clap(p: Person, R: Plan, L: Plan, since: number): void {
    const beat = since * 2.4 * Math.PI, gap = 0.012 + 0.11 * Math.pow(Math.abs(Math.sin(beat)), 0.6), rise = smoother(since / 0.3);
    bodyPoint(p, 'Spine2', 0, 0.02, 0.3 * rise + 0.12 * (1 - rise), a);
    for (const [P, side, s] of [[R, 'Right', -1], [L, 'Left', 1]] as const) {
      palm.copy(left).multiplyScalar(-s); fing.copy(fwd).addScaledVector(UP, 0.6).normalize();
      P.wrist.copy(a).addScaledVector(left, s * (gap / 2 + 0.025)).addScaledVector(fing, -0.08);
      thumbOf(side, palm, fing, P.thumb); P.fingers.copy(fing);
      P.pole.copy(left).multiplyScalar(s).addScaledVector(UP, -1).normalize(); P.on = true;
    }
  }

  /** Eases every arm towards its plan (or back to the animated pose) and solves it. */
  private apply(p: Person, dt: number): void {
    p.group.getWorldQuaternion(inv).invert();
    const ease = this.fresh ? 1 : 1 - Math.exp(-dt * 16), fade = this.fresh ? 1 : 1 - Math.exp(-dt * 9);
    for (const side of ['Right', 'Left'] as const) {
      const want = this.want[side], now = this.now[side];
      if (want.on) {
        // Into the body's own frame, smoothed there.
        p.group.worldToLocal(c.copy(want.wrist));
        const first = this.k[side] < 0.01 || this.fresh;
        if (first) now.wrist.copy(c); else now.wrist.lerp(c, ease);
        for (const key of ['thumb', 'fingers', 'pole'] as const) { c.copy(want[key]).applyQuaternion(inv); if (first) now[key].copy(c); else now[key].lerp(c, ease); }
      }
      this.k[side] += ((want.on ? 1 : 0) - this.k[side]) * fade;
      this.ka[side] += ((want.on && want.arm ? 1 : 0) - this.ka[side]) * fade;
      const k = this.k[side], ka = Math.min(k, this.ka[side]);
      if (k < 0.005) continue;
      p.group.getWorldQuaternion(qq);
      p.group.localToWorld(a.copy(now.wrist));
      b.copy(now.thumb).applyQuaternion(qq); c.copy(now.fingers).applyQuaternion(qq);
      if (ka > 0.005) solveArm(p, side, a, w.copy(now.pole).applyQuaternion(qq), ka);
      orientHand(p, side, b, c, k);
    }
    this.fresh = false;
  }
}
