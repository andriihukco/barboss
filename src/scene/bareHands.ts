import * as THREE from 'three';
import type { Appearance } from '../models/look';
import { ViewHand, place, type Place } from './viewhand';

/**
 * The player's own empty hands in first person: hanging low at the edges of the view and swaying as they stand, swinging against each
 * other as they walk, pumping in fists as they run, resting in the lap when they sit. Shown when no other first-person hand is in use
 * (a cigarette, a glass, a phone, a lighter, a weapon). Positions are in the camera's own frame: x to the right, y up, z towards the
 * viewer (forward is -z); the left hand is the right one mirrored.
 */
export type Stance = 'idle' | 'walk' | 'run' | 'sit';

const mirror = (p: Place): Place => ({ grip: new THREE.Vector3(-p.grip.x, p.grip.y, p.grip.z), fingers: new THREE.Vector3(-p.fingers.x, p.fingers.y, p.fingers.z), palm: new THREE.Vector3(-p.palm.x, p.palm.y, p.palm.z) });
/** Right hand: hanging at the side, fingers forward and a little down, the thumb up, the palm in. */
const IDLE = place(0.19, -0.19, -0.34, [-0.2, -0.1, -1], [-1, -0.2, 0]);
/** Run: the fist up and in, the elbow bent. */
const RUN = place(0.16, -0.13, -0.38, [-0.3, 0.1, -1], [-1, -0.1, 0]);
/** Sitting: both hands resting in the lap, nearer the middle and lower, the palms down (the palm faces where the vector points). */
const SIT = place(0.17, -0.15, -0.3, [-0.1, 0.05, -1], [-0.3, -1, 0]);
export const BARE_VIEW = { IDLE, RUN, SIT };
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const base = { idle: IDLE, walk: IDLE, run: RUN, sit: SIT } as const;
const swing = { idle: 0, walk: 0.045, run: 0.09, sit: 0 } as const;
const O = new THREE.Vector3();
const REACH = 0.55;
/** Where the right hand goes to touch something: ahead and a little right, at chest height of the view. */
const AHEAD = new THREE.Vector3(0.08, -0.1, -0.45);
/** The reaching hand's fingers lift and its palm turns in, so the forearm trails down to the corner rather than at the eye. */
const AHEAD_FINGERS = new THREE.Vector3(-0.3, 0.7, -1).normalize(), AHEAD_PALM = new THREE.Vector3(-1, -0.2, 0.1).normalize();
const F = new THREE.Vector3(), P = new THREE.Vector3();

export class BareHands {
  readonly group = new THREE.Group();
  private hands: [ViewHand, ViewHand];
  private now: [Place, Place] = [mk(IDLE), mk(mirror(IDLE))];
  private want = new THREE.Vector3();
  private phase = 0;
  private time = 0;
  private amount = 0;
  /** Seconds into a reach for something; negative when the hand is not reaching. */
  private reachT = -1;

  constructor(look: Appearance) {
    this.hands = [new ViewHand('Right', look, 'relaxed'), new ViewHand('Left', look, 'relaxed')];
    for (const h of this.hands) this.group.add(h.bone);
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
  }

  /** The right hand stretches out ahead, open, and comes back: pressing, opening or taking something (the interaction key). */
  reach(): void { this.reachT = 0; }

  /** `on` shows them. `stance` is what the body does; `speed` (0 to 1) scales a step's swing. */
  update(dt: number, camera: THREE.Camera, on: boolean, stance: Stance, speed = 1): void {
    this.group.visible = on;
    if (!on) return;
    this.time += dt;
    const moving = stance === 'walk' || stance === 'run';
    this.phase += dt * (stance === 'run' ? 11 : 7.5) * (moving ? 1 : 0);
    this.amount += ((moving ? 1 : 0) - this.amount) * (1 - Math.exp(-dt * 8));
    const k = 1 - Math.exp(-dt * 10), run = stance === 'run';
    // A reach: out and back over REACH seconds, the hand open at its farthest.
    let out = 0;
    if (this.reachT >= 0) { this.reachT += dt; out = Math.sin(Math.min(1, this.reachT / REACH) * Math.PI); if (this.reachT >= REACH) this.reachT = -1; }
    if (reduced) out = out > 0 ? 1 : 0;
    this.hands.forEach((_h, i) => {
      const side = i === 0 ? 1 : -1, tgt = side === 1 ? base[stance] : mirror(base[stance]), cur = this.now[i];
      cur.grip.lerp(tgt.grip, k); cur.fingers.lerp(tgt.fingers, k).normalize(); cur.palm.lerp(tgt.palm, k).normalize();
      // The hands swing against each other, forward and back along the view, and rise a little at the front of the swing.
      const s = reduced ? 0 : Math.sin(this.phase + (side === 1 ? 0 : Math.PI)) * swing[stance] * speed * this.amount;
      // Standing, a slow breath: the hands drift a hair.
      const breath = reduced ? 0 : Math.sin(this.time * 1.6 + i) * 0.003;
      let fing = cur.fingers, palm = cur.palm;
      this.want.copy(cur.grip); this.want.z -= s; this.want.y += Math.max(0, -s) * 0.25 + breath;
      if (side === 1 && out > 0) { this.want.lerp(AHEAD, Math.min(1, out) * 0.9); this.want.y += out * 0.04; fing = F.copy(cur.fingers).lerp(AHEAD_FINGERS, Math.min(1, out)).normalize(); palm = P.copy(cur.palm).lerp(AHEAD_PALM, Math.min(1, out)).normalize(); }
      this.hands[i].shape(side === 1 && out > 0.25 ? 'open' : run ? 'fist' : 'relaxed');
      this.hands[i].put({ grip: this.want, fingers: fing, palm }, O);
      this.hands[i].update(dt);
    });
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const h of this.hands) h.dispose();
  }
}
function mk(p: Place): Place { return { grip: p.grip.clone(), fingers: p.fingers.clone(), palm: p.palm.clone() }; }
