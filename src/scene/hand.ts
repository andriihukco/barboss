import * as THREE from 'three';
import type { Pose } from '../models/Animator';
import { HELD } from '../models/gesture';
import type { Appearance } from '../models/look';
import { CIG, PACK, cigPack, lighterMesh, smokable } from './props';
import { ornament } from './skins';
import { levelOf, type Gear } from '../game/upgrades';
import { lightSeconds, type Lighter, type Smokable } from '../game/smoking';
import type { CigState, Stage } from './cigarette';
import { ViewHand, ease, place, type Place } from './viewhand';

/**
 * The smoker's own hands in first person. The right hand holds the cigarette (or the heater, or the vape) between two fingers and follows
 * the body's poses: low on the right, up to the lips for a drag while the tip glows, a flick for the ash, a throw, down into the urn.
 * While it is being lit the left hand comes up with the flame: a struck match, a lighter's wheel, a petrol lighter's lid flipped open.
 * Positions are in the camera's own frame: x to the right, y up, z towards the viewer (forward is -z).
 */

/** Low on the right, seen from the back: the thumb on the left, fingers up and a little in, the tip pointing out to the right. */
const REST = place(0.1, -0.12, -0.36, [-0.25, 0.9, -0.35], [-0.75, -0.2, -0.6]);
/** The filter at the lips, the tip ahead and a little up, the fingers across the mouth just under the view. */
const MOUTH = place(0, -0.095, -0.09, [-1, 0.15, 0.1], [0, -0.45, 1]);
/** Lighting: the same, the tip raised into view so the flame can be seen catching it. */
const LIGHT = place(0, -0.092, -0.09, [-1, 0.15, 0.1], [0, -0.7, 0.75]);
/** Arm out, the butt leaving the fingers. */
const THROW = place(0.16, -0.04, -0.6, [0, 0.3, -1], [-1, 0, 0]);
/** Down over the urn, below the view. */
const DOWN = place(0.08, -0.55, -0.4, [0, -0.3, -1], [-1, 0, 0]);
/** The left hand with the lighter: out of sight below, and with the flame under the tip (set per lighter). */
const BELOW = place(-0.12, -0.42, -0.3, [0.3, 0, -1], [1, 0, 0.3]);
/** The left hand with the lighter ready, low on the left in sight, before it is struck. */
const READY = place(-0.1, -0.13, -0.34, [0.3, 0, -1], [1, 0, 0.3]);
/** The open pack in the right hand, its front and the filters towards the eyes, its top up. */
const PACKED = place(0.06, -0.11, -0.3, [-1, 0.1, 0], [0.1, 0.6, 0.8]);

/** The places above, for the hand lab (src/dev/handlab.ts) to tune. */
export const VIEW = { REST, MOUTH, LIGHT, THROW, DOWN, BELOW, READY, PACKED };
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const L0 = { grip: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3() } satisfies Place;
const qa = new THREE.Quaternion(), HOT = new THREE.Color('#ffb347'), DULL = new THREE.Color('#b4320c'), UNLIT = new THREE.Color('#e9e4da');
const tmp = { grip: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3() } satisfies Place;
function blend(a: Place, b: Place, k: number): Place {
  tmp.grip.lerpVectors(a.grip, b.grip, k); tmp.fingers.lerpVectors(a.fingers, b.fingers, k).normalize(); tmp.palm.lerpVectors(a.palm, b.palm, k).normalize();
  return tmp;
}

export class SmokerHand {
  /** Placed on the camera every frame; added to the scene once. */
  readonly group = new THREE.Group();
  private right: ViewHand;
  private left: ViewHand | null = null;
  private stick = new THREE.Group();
  private paper: THREE.Mesh | null = null;
  private ash: THREE.Mesh | null = null;
  private ember: THREE.MeshBasicMaterial | null = null;
  private led: THREE.MeshBasicMaterial | null = null;
  private lighter: THREE.Group | null = null;
  private flame: THREE.Object3D | null = null;
  private lid: THREE.Object3D | null = null;
  private grip = new THREE.Vector3(-HELD.cig.along, -HELD.cig.palm, HELD.cig.across);
  /** The pack, in the right hand while a cigarette is taken out of it; where in the hand its middle is. */
  private pack: THREE.Group | null = null;
  private packAt = new THREE.Vector3(-HELD.phone.along, -(HELD.phone.palm + PACK.d / 2), 0);
  private stage: Stage = 'lit';
  private lighterAt = new THREE.Vector3(HELD.glass.along * 0.9, -0.032, 0.005);
  private pose: Pose = 'cig';
  private t = 0;
  private bob = 0;

  constructor(look: Appearance, readonly kind: Smokable = 'cig', readonly fire: Lighter = 'matches', gear: Gear = {}) {
    this.right = new ViewHand('Right', look, 'cig');
    if (kind === 'cig') {
      // The cigarette's own meshes (not the shared ones the others' hands use): its paper burns down and its tip lights up.
      const mat = (c: string) => new THREE.MeshLambertMaterial({ color: c });
      const filter = new THREE.Mesh(new THREE.CylinderGeometry(CIG.r, CIG.r, CIG.filter, 8).rotateX(Math.PI / 2).translate(0, 0, CIG.filter / 2), mat('#c98a48'));
      this.paper = new THREE.Mesh(new THREE.CylinderGeometry(CIG.r, CIG.r, 1, 8).rotateX(Math.PI / 2), mat('#f4efe4'));
      this.ash = new THREE.Mesh(new THREE.CylinderGeometry(CIG.r * 0.96, CIG.r * 0.92, 1, 8).rotateX(Math.PI / 2), mat('#8f8b86'));
      this.ember = new THREE.MeshBasicMaterial({ color: UNLIT });
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(CIG.r * 0.98, CIG.r * 0.85, 0.005, 8).rotateX(Math.PI / 2), this.ember); tip.name = 'tip';
      this.stick.add(filter, this.paper, this.ash, tip);
    } else {
      const level = levelOf(gear, kind === 'stick' ? 'heater' : 'vape'), s = smokable(kind, level);
      // The mark lies on the upper face of the device, towards its far end: seen only close, so only the first-person hand draws it.
      if (level) { const o = ornament(level, 0.007); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.0063, kind === 'stick' ? 0.083 : 0.07); s.add(o); }
      // The device's light is its own: the heater's pulses while the stick heats up, the vape's glows on a drag.
      s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material instanceof THREE.MeshBasicMaterial) { this.led = m.material.clone(); this.led.userData.shared = false; m.material = this.led; } });
      this.stick.add(s);
    }
    // In the hand as on the body (Sim.hold): through the fingers from the palm side, the tip out of the back of the hand.
    this.stick.position.copy(this.grip); this.stick.rotation.set(-Math.PI / 2, 0, 0);
    this.right.bone.add(this.stick);
    this.group.add(this.right.bone);
    // Only what is lit with a flame brings the other hand up.
    if (kind === 'cig') {
      this.left = new ViewHand('Left', look, 'fist');
      this.lighter = lighterMesh(fire, levelOf(gear, fire));
      this.flame = this.lighter.getObjectByName('flame') ?? null; this.lid = this.lighter.getObjectByName('lid') ?? null;
      // Upright in the fist: its top along the thumb (+z of the left hand's frame), the flame at the thumb.
      this.lighter.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));
      this.lighter.position.copy(this.lighterAt);
      if (fire === 'matches') this.left.shape('cup');
      this.left.bone.add(this.lighter);
      this.group.add(this.left.bone);
      // The pack: upright in the palm like a phone, across the hand, its top towards the thumb and its front out of the palm.
      this.pack = cigPack(levelOf(gear, 'cigcase'));
      this.pack.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));
      this.pack.position.copy(this.packAt).add(new THREE.Vector3(0, 0, -PACK.h / 2));
      this.right.bone.add(this.pack);
    }
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
    this.layout(1, 0);
  }

  /** Paper from the filter to the tip shortens as it burns; the ash grows on the tip until it is tapped off. */
  private layout(left: number, ash: number): void {
    if (!this.paper || !this.ash) return;
    const len = 0.012 + left * (CIG.paper - 0.012), tip = this.stick.getObjectByName('tip')!;
    this.paper.scale.z = len; this.paper.position.z = CIG.filter + len / 2;
    const a = Math.min(0.03, ash * 0.06); this.ash.visible = a > 0.002; this.ash.scale.z = Math.max(a, 0.001); this.ash.position.z = CIG.filter + len + a / 2;
    tip.position.z = CIG.filter + len + 0.0025;
  }

  /**
   * The left hand's lighting, `t` seconds in out of `total`: up from below, the flame struck, held under the tip, put out, back down.
   * Returns how lit the tip is, 0 to 1.
   */
  private lightUp(t: number, total: number, tipAt: THREE.Vector3): number {
    const L = this.left!, start = this.stage === 'lighting' ? READY : BELOW, flameAt = new THREE.Vector3(tipAt.x - 0.011, tipAt.y - 0.016, tipAt.z - 0.002);
    // Where the lighter sits so its flame is under the tip: its flame is this far above its own origin.
    const up = this.fire === 'matches' ? 0.046 : this.fire === 'lighter-petrol' ? 0.046 : 0.07;
    const AT = place(flameAt.x, flameAt.y - up, flameAt.z, [0.3, 0, -1], [1, 0, 0.3]);
    const strike = this.fire === 'matches' ? 0.85 : this.fire === 'lighter-petrol' ? 0.8 : 0.6, out = total - (this.fire === 'matches' ? 0.75 : 0.45);
    const k = ease(t / 0.5) * (1 - ease((t - out - 0.1) / 0.4));
    let at = blend(t < out ? start : BELOW, AT, k);
    // A match is struck: a quick sweep sideways along the box just before the flame.
    if (this.fire === 'matches' && t > strike - 0.3 && t < strike) { const s = (t - (strike - 0.3)) / 0.3; at = { ...at, grip: at.grip.clone().add(new THREE.Vector3(-0.05 + s * 0.05, -0.01 * Math.sin(s * Math.PI), 0)) }; }
    // A lighter's wheel: the thumb rolls it down, the hand jerks a little.
    if (this.fire !== 'matches' && t > strike - 0.08 && t < strike + 0.06) at = { ...at, grip: at.grip.clone().add(new THREE.Vector3(0, -0.004, 0)) };
    L.put(at, this.lighterAt);
    // The petrol lighter's lid flips open on its hinge before the strike and snaps shut after.
    if (this.lid) this.lid.rotation.z = -2.3 * ease((t - (strike - 0.45)) / 0.18) * (1 - ease((t - out) / 0.12));
    const burning = t > strike && t < out;
    if (this.flame) {
      this.flame.visible = burning;
      // A match flares when struck, then settles; every flame flickers.
      const flare = this.fire === 'matches' ? 1 + 0.8 * Math.max(0, 1 - (t - strike) / 0.25) : 1;
      this.flame.scale.set(flare, flare * (0.85 + Math.random() * 0.3), flare);
    }
    // After the flame is out, a match is shaken out before the hand goes down.
    if (this.fire === 'matches' && t > out && t < out + 0.35) L.bone.rotateZ(Math.sin((t - out) * 40) * 0.15);
    return ease((t - strike - 0.25) / Math.max(0.3, out - strike - 0.4));
  }

  /** `pose` is what the body does now; `walking` adds a step's bob. Hidden whenever `on` is false (third person, nothing lit, a ride). */
  update(dt: number, camera: THREE.Camera, on: boolean, pose: Pose, cig: CigState | null, walking: boolean): void {
    this.group.visible = on;
    if (!on) return;
    const stage = cig?.stage ?? 'lit';
    if (pose !== this.pose) { this.pose = pose; this.t = 0; }
    this.t += dt; this.bob += dt * (walking ? 9 : 1.6);
    // A drag held: the hand stays at the lips, drawing, until the button is let go.
    if (pose === 'puff' && cig?.drawing && this.t > 0.75) this.t -= dt;
    this.stage = stage;
    const t = this.t, glow = pose === 'puff' && t > 0.4 && t < 1.05 ? 1 : 0;
    const home = stage === 'pack' ? PACKED : REST;
    let from = home, to = home, k = 0, gone = false;
    if (pose === 'light') { to = this.kind === 'stick' ? REST : this.kind === 'vape' ? MOUTH : LIGHT; k = ease(t / 0.4); }
    else if (pose === 'puff') { if (t < 0.45) { to = MOUTH; k = ease(t / 0.45); } else if (t < 1.0) { from = to = MOUTH; } else { from = MOUTH; k = ease((t - 1.0) / 0.45); } }
    else if (pose === 'flick') { to = THROW; k = ease(t / 0.3); gone = t > 0.32; if (t > 0.35) { from = THROW; to = DOWN; k = ease((t - 0.35) / 0.4); } }
    else if (pose === 'bin') { to = DOWN; k = ease(t / 0.7); gone = t > 0.6; }
    const at = blend(from, to, k);
    // Walking: a step's bob.
    const step = walking ? 0.012 : 0.004;
    at.grip.x += Math.sin(this.bob) * step * 0.6; at.grip.y += Math.abs(Math.cos(this.bob)) * step;
    // Coughing: the hand jerks with every bark (still, for reduced motion).
    if (pose === 'cough' && !reduced && t < 1.4) { const j = Math.abs(Math.sin(t * 13)); at.grip.y -= j * 0.012; at.grip.z += j * 0.008; }
    this.right.shape(stage === 'pack' ? 'phone' : 'cig');
    this.right.put(at, stage === 'pack' ? this.packAt : this.grip);
    if (this.pack) this.pack.visible = stage === 'pack';
    // A tap of the ash: the wrist dips twice, quickly.
    if (pose === 'ash' && t < 0.5) { qa.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.abs(Math.sin(t * 25)) * 0.35); this.right.bone.quaternion.multiply(qa); }
    this.stick.visible = !gone && stage !== 'pack';
    this.right.update(dt); this.left?.update(dt);
    // Lighting: the flame comes to the tip; the tip catches.
    let lit = cig?.lit ?? 1;
    if (this.left) {
      const lighting = pose === 'light';
      this.left.bone.visible = lighting || stage === 'fire';
      if (stage === 'fire' && !lighting) { L0.grip.copy(READY.grip); L0.fingers.copy(READY.fingers); L0.palm.copy(READY.palm); L0.grip.y += Math.sin(this.bob) * 0.002; this.left.put(L0, this.lighterAt); if (this.flame) this.flame.visible = false; if (this.lid) this.lid.rotation.z = 0; lit = 0; }
      if (lighting) {
        this.right.bone.updateMatrix();
        const tipAt = new THREE.Vector3(0, 0, CIG.filter + CIG.paper).applyMatrix4(new THREE.Matrix4().compose(this.stick.position, this.stick.quaternion, this.stick.scale)).applyMatrix4(this.right.bone.matrix);
        lit = this.lightUp(t, lightSeconds(this.kind, this.fire), tipAt);
      }
    }
    if (this.ember) {
      // Unlit paper first; the tip glows bright while drawing on it, and settles to a dull red between drags.
      const want = glow ? HOT : DULL;
      this.ember.color.lerp(want, 1 - Math.exp(-dt * (glow ? 10 : 4)));
      if (lit < 1) this.ember.color.copy(UNLIT).lerp(HOT, lit);
    }
    // The heater's light pulses while it warms up, then stays on; the vape's lights up on a drag.
    if (this.led) this.led.color.setHSL(0.55, 0.9, lit < 1 ? 0.35 + 0.3 * Math.abs(Math.sin(t * 5)) : this.kind === 'vape' ? (glow || cig?.drawing ? 0.8 : 0.3) : 0.72);
    this.layout(cig?.left ?? 1, cig?.ash ?? 0);
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.right.dispose(); this.left?.dispose();
  }
}
