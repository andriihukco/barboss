import * as THREE from 'three';
import type { Beverage } from '../game/content';
import type { Pose } from '../models/Animator';
import { HELD, sipReach, sipTilt } from '../models/gesture';
import type { HandShape } from '../models/hands';
import type { Appearance } from '../models/look';
import { glassMesh, glassSize, gripAt, offSaucer, setLevel, vesselShape } from './glass';
import { ViewHand, place } from './viewhand';

/**
 * The drinker's own left hand in first person: the glass held round its middle by four fingers and a thumb, the forearm in its sleeve behind it.
 * The right hand stays free for a cigarette. It follows the body's sip: the glass rises to the lips and tips towards the face while the
 * drink in it sinks, then comes back down. While a cigarette is being lit the glass goes down out of the way.
 * Positions are in the camera's own frame: x to the right, y up, z towards the viewer (forward is -z).
 */
const s = new THREE.Vector3(), f = new THREE.Vector3(), p = new THREE.Vector3(1, 0, 0);

export class DrinkerHand {
  readonly group = new THREE.Group();
  private hand: ViewHand;
  private glass: THREE.Group;
  private grip: THREE.Vector3;
  private mouth: THREE.Vector3;
  private tilt: number;
  private bob = 0;
  private level = 1;
  private down = 0;

  constructor(look: Appearance, c: Beverage) {
    const { h } = glassSize(c), { at, wall } = gripAt(c);
    this.hand = new ViewHand('Left', look, vesselShape(c.glass) as HandShape);
    this.glass = offSaucer(glassMesh(c));
    // As on the body (Sim.holdGlass): upright along the thumb, against the palm, the fingers round it.
    this.glass.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
    this.glass.position.set(HELD.glass.along, -(HELD.glass.palm + wall), -at);
    this.grip = new THREE.Vector3(HELD.glass.along, -(HELD.glass.palm + wall), 0);
    this.hand.bone.add(this.glass);
    this.group.add(this.hand.bone);
    // At the lips: low in the middle of the view, the rim towards the mouth; a taller glass sits lower and tips less far.
    this.mouth = new THREE.Vector3(-0.02, -0.075 - h * 0.35, -0.2);
    this.tilt = 1.15 - h * 1.6;
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
  }

  /** `left` is the drink in the glass, 0 to 1; `since` the seconds since the pose began; `away` lowers it while the other hand is busy lighting. */
  update(dt: number, camera: THREE.Camera, on: boolean, pose: Pose, since: number, left: number, walking: boolean, away = false): void {
    this.group.visible = on;
    if (!on) return;
    // The same sip the others see: the glass travels up first and tips as it arrives, then tips further while drinking.
    const k = pose === 'sip' ? sipReach(since) : 0, tip = pose === 'sip' ? sipTilt(since) : 0;
    this.bob += dt * (walking ? 9 : 1.6);
    this.down += ((away ? 1 : 0) - this.down) * (1 - Math.exp(-dt * 6));
    // Low on the left, upright; up at the lips and tipped back towards the face (the thumb, along the glass, leans towards the viewer).
    const a = this.tilt * Math.min(1, k * 0.35 + tip * 0.65);
    const grip = s.set(-0.12, -0.14 - this.down * 0.3, -0.38).lerp(this.mouth, k);
    const step = walking ? 0.012 : 0.004;
    grip.x += Math.sin(this.bob) * step * 0.6; grip.y += Math.abs(Math.cos(this.bob)) * step;
    // Left hand: thumb = palm × fingers. With the palm to the right and the thumb up and back by `a`, the fingers point forward and up by `a`.
    f.set(-0.25 * (1 - k), Math.sin(a), -Math.cos(a)).normalize();
    this.hand.put(place(grip.x, grip.y, grip.z, [f.x, f.y, f.z], [p.x, p.y + 0, p.z - 0.25 * (1 - k)]), this.grip);
    this.hand.update(dt);
    // The drink goes down while the glass is at the lips, not all at once.
    this.level += ((tip > 0.6 || pose !== 'sip' ? left : this.level) - this.level) * (1 - Math.exp(-dt * 3));
    setLevel(this.glass, this.level);
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.hand.dispose();
  }
}
