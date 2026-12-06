import * as THREE from 'three';
import type { Pose } from '../models/Animator';
import type { Appearance } from '../models/look';

/**
 * The smoker's own hand in first person: forearm, a blocky low-poly hand and the cigarette between two fingers, drawn in front of the eyes.
 * It follows the same poses as the body (cig, puff, ash, flick, bin), so the hand on screen does what the others see the figure do:
 * resting low on the right, up to the lips for a drag while the tip glows, a flick of the wrist for the ash, a throw, or down into the urn.
 * Positions are in the camera's own frame: x to the right, y up, z towards the viewer (forward is -z).
 */

type Key = { p: THREE.Vector3; r: THREE.Euler };
const key = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Key => ({ p: new THREE.Vector3(x, y, z), r: new THREE.Euler(rx, ry, rz) });
/** Low on the right, the cigarette pointing up and to the left, out of the way of the view. */
const REST = key(0.17, -0.18, -0.38, 0.35, 0.45, 0.25);
/** The filter at the lips: hand just below and right of the mouth, fingers across the face. */
const MOUTH = key(0.035, -0.095, -0.2, 0.2, -1.4, 0.1);
/** Arm out, the butt leaving the fingers. */
const THROW = key(0.14, -0.06, -0.62, -0.4, 0.3, 0.1);
/** Down over the urn, below the view. */
const DOWN = key(0.08, -0.55, -0.4, -0.6, 0.4, 0.2);

const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), HOT = new THREE.Color('#ffb347'), DULL = new THREE.Color('#b4320c');

export class SmokerHand {
  /** Placed on the camera every frame; added to the scene once. */
  readonly group = new THREE.Group();
  private hand = new THREE.Group();
  private stick = new THREE.Group();
  private paper: THREE.Mesh;
  private ash: THREE.Mesh;
  private ember: THREE.MeshBasicMaterial;
  private pose: Pose = 'cig';
  private t = 0;
  private bob = 0;

  constructor(look: Appearance) {
    const skin = new THREE.MeshLambertMaterial({ color: look.skin || '#eab38c', flatShading: true });
    const sleeve = new THREE.MeshLambertMaterial({ color: look.outer ? look.outerColor || '#4a4b52' : look.topColor || '#56677a', flatShading: true });
    const block = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; return o; };
    // The hand: palm facing in, two fingers forward holding the cigarette, the others curled, the thumb under it. Origin: where the cigarette is held.
    this.hand.add(
      block(skin, 0.07, 0.03, 0.075, 0.012, -0.012, 0.045), // palm
      block(skin, 0.02, 0.02, 0.06, -0.012, 0, -0.012), block(skin, 0.02, 0.02, 0.055, 0.01, 0, -0.01), // index and middle finger
      block(skin, 0.042, 0.022, 0.026, 0.03, -0.022, 0.0), // the curled ring and little finger
      block(skin, 0.018, 0.018, 0.045, -0.03, -0.022, 0.03, 0.5), // thumb
      block(sleeve, 0.078, 0.07, 0.3, 0.012, -0.022, 0.23), // forearm in its sleeve, back towards the elbow
    );
    // The cigarette across the fingers: filter towards the palm side, the burning tip away.
    const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.024, 6), new THREE.MeshLambertMaterial({ color: '#d39a54', flatShading: true }));
    this.paper = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 1, 6), new THREE.MeshLambertMaterial({ color: '#f3efe6', flatShading: true }));
    this.ash = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0042, 1, 6), new THREE.MeshLambertMaterial({ color: '#8f8b86', flatShading: true }));
    this.ember = new THREE.MeshBasicMaterial({ color: '#c2410c' });
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.004, 6), this.ember);
    for (const o of [filter, this.paper, this.ash, tip]) { o.rotation.z = Math.PI / 2; this.stick.add(o); }
    filter.position.x = 0.03; tip.name = 'tip';
    this.stick.position.set(-0.004, 0.012, -0.03);
    this.hand.add(this.stick);
    this.group.add(this.hand);
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
    this.layout(1, 0);
  }

  /** Paper from the filter to the tip shortens as it burns; the ash grows on the tip until it is tapped off. */
  private layout(left: number, ash: number): void {
    const len = 0.012 + left * 0.06, tip = this.stick.getObjectByName('tip')!;
    this.paper.scale.y = len; this.paper.position.x = 0.018 - len / 2;
    const a = Math.min(0.03, ash * 0.06); this.ash.visible = a > 0.002; this.ash.scale.y = Math.max(a, 0.001); this.ash.position.x = 0.018 - len - a / 2;
    tip.position.x = 0.018 - len - 0.002;
  }

  /** `pose` is what the body does now; `walking` adds a step's bob. Hidden whenever `on` is false (third person, no cigarette, a ride). */
  update(dt: number, camera: THREE.Camera, on: boolean, pose: Pose, left: number, ash: number, walking: boolean): void {
    this.group.visible = on;
    if (!on) return;
    if (pose !== this.pose) { this.pose = pose; this.t = 0; }
    this.t += dt; this.bob += dt * (walking ? 9 : 1.6);
    const t = this.t, glow = pose === 'puff' && t > 0.4 && t < 1.05 ? 1 : 0;
    let from = REST, to = REST, k = 0, gone = false;
    if (pose === 'puff') { if (t < 0.45) { to = MOUTH; k = ease(t / 0.45); } else if (t < 1.0) { from = to = MOUTH; } else { from = MOUTH; k = ease((t - 1.0) / 0.45); } }
    else if (pose === 'flick') { to = THROW; k = ease(t / 0.3); gone = t > 0.32; if (t > 0.35) { from = THROW; to = DOWN; k = ease((t - 0.35) / 0.4); } }
    else if (pose === 'bin') { to = DOWN; k = ease(t / 0.7); gone = t > 0.6; }
    this.hand.position.lerpVectors(from.p, to.p, k);
    qa.setFromEuler(from.r); qb.setFromEuler(to.r); this.hand.quaternion.slerpQuaternions(qa, qb, k);
    // A tap of the ash: the wrist dips twice, quickly.
    if (pose === 'ash' && t < 0.5) this.hand.rotateX(-Math.abs(Math.sin(t * 25)) * 0.35);
    const step = walking ? 0.012 : 0.004;
    this.hand.position.x += Math.sin(this.bob) * step * 0.6; this.hand.position.y += Math.abs(Math.cos(this.bob)) * step;
    this.stick.visible = !gone;
    // The tip glows bright while drawing on it, and settles to a dull red between drags.
    const want = glow ? 1 : 0.15 + Math.sin(this.bob * 2.3) * 0.05;
    this.ember.color.lerp(want > 0.5 ? HOT : DULL, 1 - Math.exp(-dt * (glow ? 10 : 4)));
    this.layout(left, ash);
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  }
}
