import * as THREE from 'three';
import { HELD } from '../models/gesture';
import type { Appearance } from '../models/look';
import { PHONE, lighterMesh, phoneMesh } from './props';
import type { Lighter } from '../game/smoking';
import { ViewHand, ease, place, type Place } from './viewhand';

/**
 * The player's own hands in first person with a phone or a lighter. The right hand holds it as on the body (Sim.hold, Sim.holdItem):
 * the phone upright in the palm, its top towards the thumb and its screen to the eyes; the lighter the same, smaller, with a flame.
 * The phone rises from low on the right to the middle of the view while it is open, the left hand coming up under it to steady it
 * while its thumb taps. Positions are in the camera's own frame: x to the right, y up, z towards the viewer (forward is -z).
 */
export type Held = { kind: 'phone' } | { kind: 'lighter'; fire: Lighter; level: number };

/** Low on the right: the phone tilted back, just in view. */
const PHONE_LOW = place(0.13, -0.17, -0.3, [-1, 0.45, 0], [0.2, -0.15, 1]);
/** Up in front of the face, a little right of the middle, the screen square to the eyes. */
const PHONE_UP = place(0.045, -0.035, -0.3, [-1, 0.1, 0], [0.05, -0.05, 1]);
/** The other hand under it, fingers across, thumb free to tap. */
const STEADY_LOW = place(-0.05, -0.34, -0.3, [1, 0.5, -0.2], [0.1, 0.8, 0.4]);
const STEADY_UP = place(-0.07, -0.16, -0.27, [1, 0.5, -0.2], [0.1, 0.8, 0.4]);
/** The lighter in the right hand: low in sight, its flame up; and put away out of view. */
const LIGHTER_ON = place(0.08, -0.07, -0.3, [-1, 0.4, -0.1], [0.1, 0.1, 1]);
const LIGHTER_OFF = place(0.14, -0.4, -0.25, [-1, 0.4, -0.1], [0.1, 0.1, 1]);

export const HELD_VIEW = { PHONE_LOW, PHONE_UP, STEADY_LOW, STEADY_UP, LIGHTER_ON, LIGHTER_OFF };
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const tmp: Place = { grip: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3() };
function blend(a: Place, b: Place, k: number): Place {
  tmp.grip.lerpVectors(a.grip, b.grip, k); tmp.fingers.lerpVectors(a.fingers, b.fingers, k).normalize(); tmp.palm.lerpVectors(a.palm, b.palm, k).normalize();
  return tmp;
}
const UPRIGHT = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0));
const LIGHTER_Q = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));

export class HeldHand {
  readonly group = new THREE.Group();
  /** The lighter's flame, for the light that follows it; null for a phone. */
  readonly flame: THREE.Object3D | null = null;
  private right: ViewHand;
  private left: ViewHand | null = null;
  private lid: THREE.Object3D | null = null;
  private grip: THREE.Vector3;
  private raise = 0;
  private bob = 0;
  private t = 0;

  constructor(look: Appearance, readonly held: Held) {
    this.right = new ViewHand('Right', look, 'phone');
    if (held.kind === 'phone') {
      const p = phoneMesh();
      this.grip = new THREE.Vector3(-HELD.phone.along, -(HELD.phone.palm + PHONE.thick / 2), 0);
      p.position.copy(this.grip); p.quaternion.setFromRotationMatrix(UPRIGHT);
      this.right.bone.add(p);
      this.left = new ViewHand('Left', look, 'cup');
      this.group.add(this.left.bone);
    } else {
      const g = lighterMesh(held.fire, held.level);
      this.flame = g.getObjectByName('flame') ?? null; this.lid = g.getObjectByName('lid') ?? null;
      if (this.flame) this.flame.visible = false;
      // As on the body (Sim.holdItem): upright in the palm, the fingers curled round it.
      g.scale.setScalar(1.15); this.grip = new THREE.Vector3(-0.07, -0.034, 0.03);
      g.position.copy(this.grip); g.quaternion.setFromRotationMatrix(LIGHTER_Q);
      this.right.bone.add(g);
    }
    this.group.add(this.right.bone);
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
  }

  /** `up` is the phone open (or the lighter lit); `walking` adds a step's bob. Hidden whenever `on` is false. */
  update(dt: number, camera: THREE.Camera, on: boolean, up: boolean, walking: boolean): void {
    this.group.visible = on;
    if (!on) return;
    this.t += dt; this.bob += dt * (walking ? 9 : 1.6);
    const goal = up ? 1 : 0;
    this.raise += (goal - this.raise) * (1 - Math.exp(-dt * (reduced ? 40 : 9)));
    const k = ease(this.raise), step = walking ? 0.01 : 0.003;
    const phone = this.held.kind === 'phone';
    const at = blend(phone ? PHONE_LOW : LIGHTER_OFF, phone ? PHONE_UP : LIGHTER_ON, k);
    at.grip.x += Math.sin(this.bob) * step * 0.6; at.grip.y += Math.abs(Math.cos(this.bob)) * step;
    this.right.put(at, this.grip);
    this.right.update(dt);
    if (this.left) {
      const l = blend(STEADY_LOW, STEADY_UP, k);
      // The thumb taps: the steadying hand dips a little, twice a second or so, while the phone is up.
      if (!reduced) l.grip.y -= Math.max(0, Math.sin(this.t * 7)) * 0.004 * k;
      l.grip.x += Math.sin(this.bob) * step * 0.6; l.grip.y += Math.abs(Math.cos(this.bob)) * step;
      this.left.put(l, new THREE.Vector3(0, 0, 0));
      this.left.bone.visible = k > 0.05;
      this.left.update(dt);
    }
    if (this.flame) {
      // The flame catches as it comes up, flickering; the lid on a petrol lighter swings open first.
      const grow = ease((this.raise - 0.5) / 0.5), flick = reduced ? 1 : 1 + Math.sin(this.t * 19) * 0.15;
      this.flame.visible = grow > 0.02; this.flame.scale.set(1.2 * grow, 1.2 * grow * flick, 1.2 * grow);
      if (this.lid) this.lid.rotation.z = -2.1 * ease(this.raise / 0.5);
    }
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.right.dispose(); this.left?.dispose();
  }
}
