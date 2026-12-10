import * as THREE from 'three';
import { HELD } from '../models/gesture';
import type { Appearance } from '../models/look';
import { model } from './raidmodels';
import { SNOW } from './props';
import { ViewHand, ease, place, type Place } from './viewhand';

/**
 * The raid bomb in the player's own hands in first person, one throw: the right hand brings it up from below, the left hand pulls the pin,
 * the arm winds back, swings and lets go, and the bomb flies away ahead (the server's bomb takes over at the place it lands; raid.ts draws it).
 * Played once by `throwIt()`; it hides itself when it ends. Positions are in the camera's own frame (x right, y up, z towards the viewer).
 */
/** The whole throw, in seconds, and the moments in it. */
export const THROW = { total: 0.95, pin: 0.32, back: 0.5, release: 0.68 };
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW = place(0.14, -0.2, -0.32, [-0.3, 0.5, -1], [-1, 0.1, 0]);
const READY = place(0.08, -0.1, -0.36, [-0.3, 0.55, -1], [-1, 0.1, 0]);
const BACK = place(0.18, -0.1, -0.26, [-0.2, 0.9, -0.5], [-1, 0.2, 0.2]);
const OUT = place(0.08, -0.06, -0.6, [-0.2, 0.2, -1], [-1, -0.2, 0]);
const LEFT_LOW = place(-0.12, -0.3, -0.3, [0.3, 0.4, -1], [1, 0.1, 0]);
const LEFT_PIN = place(-0.02, -0.1, -0.34, [0.5, 0.3, -1], [1, 0, 0.2]);
const tmp: Place = { grip: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3() };
function blend(a: Place, b: Place, k: number): Place {
  tmp.grip.lerpVectors(a.grip, b.grip, k); tmp.fingers.lerpVectors(a.fingers, b.fingers, k).normalize(); tmp.palm.lerpVectors(a.palm, b.palm, k).normalize();
  return tmp;
}
const GRIP = new THREE.Vector3(-HELD.snow.along, -(HELD.snow.palm + SNOW.r), 0), ZERO = new THREE.Vector3();

export class BombHand {
  readonly group = new THREE.Group();
  private right: ViewHand;
  private left: ViewHand;
  private bomb = new THREE.Group();
  private flying = new THREE.Group();
  private t = -1;
  private pin: THREE.Mesh;

  constructor(look: Appearance) {
    this.right = new ViewHand('Right', look, 'ball');
    this.left = new ViewHand('Left', look, 'point');
    void model('bomb', 0.1).then((m) => {
      if (!m) { this.bomb.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshLambertMaterial({ color: '#2a2d33' }))); return; }
      this.bomb.add(m.root);
    });
    this.bomb.position.copy(GRIP);
    this.pin = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.002, 6, 12), new THREE.MeshLambertMaterial({ color: '#c0c4cc' }));
    this.pin.position.set(0, 0.05, 0); this.pin.visible = false; this.bomb.add(this.pin);
    this.right.bone.add(this.bomb);
    // After the release the bomb flies on in the camera's frame, away and down, and shrinks into the distance.
    this.flying.visible = false;
    this.group.add(this.right.bone, this.left.bone, this.flying);
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
  }

  /** Whether a throw is being played now. */
  get busy(): boolean { return this.t >= 0; }
  /** Starts a throw. */
  throwIt(): void { this.t = 0; }

  update(dt: number, camera: THREE.Camera): void {
    if (this.t < 0) { this.group.visible = false; return; }
    this.t = Math.min(THROW.total, this.t + dt);
    const t = this.t, { pin, back, release, total } = THROW;
    this.group.visible = true;
    // Up from below, wound back, swung forward, then the empty hand drops away.
    let at: Place;
    if (t < pin) at = blend(LOW, READY, ease(t / pin));
    else if (t < back) at = blend(READY, BACK, ease((t - pin) / (back - pin)));
    else if (t < release) at = blend(BACK, OUT, ease((t - back) / (release - back)));
    else at = blend(OUT, LOW, ease((t - release) / (total - release)));
    this.right.put(at, GRIP);
    const held = t < release;
    this.bomb.visible = held;
    this.right.shape(held ? 'ball' : 'open'); this.right.update(dt);
    // The left hand comes up to pull the pin, then goes down.
    const lk = t < pin ? ease(t / (pin * 0.8)) : 1 - ease((t - pin) / 0.18);
    this.left.put(blend(LEFT_LOW, LEFT_PIN, lk), ZERO); this.left.bone.visible = lk > 0.02; this.left.update(dt);
    this.pin.visible = t > pin * 0.7 && t < pin + 0.1;
    // Flight: from where it left the hand, ahead and down, smaller as it goes (still in the hand for reduced motion's single frame).
    if (t >= release && !reduced) {
      const f = (t - release) / (total - release);
      if (!this.flying.children.length) { const c = this.bomb.clone(); c.visible = true; c.position.set(0, 0, 0); this.flying.add(c); }
      this.flying.visible = f < 0.9;
      this.flying.position.set(OUT.grip.x * (1 - f * 0.6), OUT.grip.y - f * f * 0.25, OUT.grip.z - f * 1.2);
      this.flying.rotation.x = f * 9; this.flying.scale.setScalar(1 - f * 0.5);
    } else this.flying.visible = false;
    if (t >= total) { this.t = -1; this.group.visible = false; this.flying.visible = false; }
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.right.dispose(); this.left.dispose();
    this.group.traverse((c) => { const m = c as THREE.Mesh, mat = m.material as THREE.Material | undefined; if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (mat && !mat.userData.shared) mat.dispose(); });
  }
}
