import * as THREE from 'three';
import type { Cocktail } from '../game/content';
import type { Pose } from '../models/Animator';
import { sipReach, sipTilt } from '../models/gesture';
import type { Appearance } from '../models/look';
import { glassMesh, glassSize, gripMesh, setLevel } from './glass';

/**
 * The drinker's own hand in first person: the glass held round its middle by four fingers and a thumb, the forearm in its sleeve behind it.
 * It follows the body's sip: the glass rises to the lips and tips towards the face while the drink in it sinks, then comes back down.
 * Positions are in the camera's own frame: x to the right, y up, z towards the viewer (forward is -z). The group's origin is the foot of the glass.
 */
type Key = { p: THREE.Vector3; r: THREE.Euler };
const key = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Key => ({ p: new THREE.Vector3(x, y, z), r: new THREE.Euler(rx, ry, rz) });
/** Low on the right, upright, out of the middle of the view. */
const REST = key(0.15, -0.24, -0.42, 0.08, 0, -0.06);
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();

export class DrinkerHand {
  readonly group = new THREE.Group();
  private hand = new THREE.Group();
  private glass: THREE.Group;
  private mouth: Key;
  private bob = 0;
  private level = 1;

  constructor(look: Appearance, c: Cocktail) {
    const { r, h } = glassSize(c), skin = look.skin || '#eab38c';
    this.glass = glassMesh(c);
    // The palm on the right of the glass (+x), the fingers round its far side, the thumb round the near side.
    const grip = gripMesh(c, skin, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.3), new THREE.MeshLambertMaterial({ color: look.outer ? look.outerColor || '#4a4b52' : look.topColor || '#56677a', flatShading: true }));
    // Back from the wrist, down and to the right, towards the elbow.
    sleeve.position.set(r + 0.06, h * 0.35 - 0.06, 0.15); sleeve.rotation.set(0.35, 0.35, 0);
    this.hand.add(this.glass, grip, sleeve);
    this.group.add(this.hand);
    // At the lips: low in the middle of the view, the rim towards the mouth; a taller glass sits lower and tips less far. It stays on screen (the view is only ±0.12 m high this close).
    this.mouth = key(0.03, -0.09 - h * 0.3, -0.24, 0.8 - h * 1.2, 0, 0.1);
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
  }

  /** `left` is the drink in the glass, 0 to 1; `since` the seconds since the pose began. Hidden when `on` is false. */
  update(dt: number, camera: THREE.Camera, on: boolean, pose: Pose, since: number, left: number, walking: boolean): void {
    this.group.visible = on;
    if (!on) return;
    // The same sip the others see: the glass travels up first and tips as it arrives, then tips further while drinking.
    const k = pose === 'sip' ? sipReach(since) : 0, tip = pose === 'sip' ? sipTilt(since) : 0;
    this.bob += dt * (walking ? 9 : 1.6);
    this.hand.position.lerpVectors(REST.p, this.mouth.p, k);
    qa.setFromEuler(REST.r); qb.setFromEuler(this.mouth.r); this.hand.quaternion.slerpQuaternions(qa, qb, Math.min(1, k * 0.35 + tip * 0.65));
    const step = walking ? 0.012 : 0.004;
    this.hand.position.x += Math.sin(this.bob) * step * 0.6; this.hand.position.y += Math.abs(Math.cos(this.bob)) * step;
    // The drink goes down while the glass is at the lips, not all at once.
    this.level += ((tip > 0.6 || pose !== 'sip' ? left : this.level) - this.level) * (1 - Math.exp(-dt * 3));
    setLevel(this.glass, this.level);
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => { const m = o as THREE.Mesh, mat = m.material as THREE.Material | undefined; if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (mat && !mat.userData.shared) mat.dispose(); });
  }
}
