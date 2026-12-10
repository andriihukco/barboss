import * as THREE from 'three';
import type { WeaponId } from '../game/raid/rules';
import type { Appearance } from '../models/look';
import { model } from './raidmodels';
import { ViewHand, ease, place } from './viewhand';

/**
 * The raid weapon in the player's own hands in first person: the pistol in the right hand, steadied by the left; the shotgun in both, the
 * left under its fore-end. A shot kicks it back and up and the hands take the recoil; a reload drops it, works the magazine or the pump and
 * brings it back; an empty trigger clicks. The model is the raid's own (raidmodels.ts), loaded when the weapon is first shown.
 * Positions are in the camera's own frame: x to the right, y up, z towards the viewer (forward is -z).
 */
interface Spec { size: number; at: [number, number, number]; right: [number, number, number]; left: [number, number, number]; shell: boolean; /** The barrel's turn towards the middle of the view. */ yaw: number }
const SPEC: Record<WeaponId, Spec> = {
  // Where the weapon's middle rests, and where each hand holds it, relative to that middle.
  pistol: { size: 0.2, at: [0.12, -0.12, -0.4], right: [0.025, -0.04, 0.07], left: [-0.005, -0.075, 0.06], shell: false, yaw: 0.05 },
  shotgun: { size: 0.7, at: [0.17, -0.2, -0.6], right: [0.01, -0.05, 0.1], left: [-0.01, -0.05, -0.16], shell: true, yaw: 0.09 },
};
export const WEAPON_VIEW = SPEC;
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const v = new THREE.Vector3();
/** The weapon's state for the hands, from the server and the controls. */
export interface WeaponState { reloading: boolean; empty: boolean; walking: boolean; running?: boolean }

export class WeaponHand {
  readonly group = new THREE.Group();
  private gun = new THREE.Group();
  private right: ViewHand;
  private left: ViewHand;
  private kick = 0;
  private click = 0;
  private reload = 0;
  private bob = 0;
  private bone = new THREE.Vector3();

  constructor(look: Appearance, readonly weapon: WeaponId) {
    this.right = new ViewHand('Right', look, 'fist');
    this.left = new ViewHand('Left', look, weapon === 'shotgun' ? 'cup' : 'fist');
    this.group.add(this.gun, this.right.bone, this.left.bone);
    void model(weapon, SPEC[weapon].size).then((m) => {
      if (!m) { this.gun.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, SPEC[weapon].size), new THREE.MeshLambertMaterial({ color: '#333' }))); return; }
      // The model stands on y = 0 with its middle on x = z = 0: lift it so its middle is the weapon's middle, barrel along -z (the model's muzzle faces +z, so it is turned half a turn).
      m.root.rotation.y = Math.PI; this.gun.add(m.root); this.gun.updateMatrixWorld(true); m.root.position.y -= new THREE.Box3().setFromObject(m.root).getCenter(v).y;
      this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
    });
    this.group.visible = false;
    this.group.traverse((o) => { o.renderOrder = 20; o.frustumCulled = false; });
  }

  /** A shot: the weapon kicks back and up. */
  fire(): void { this.kick = 1; }
  /** The trigger pulled on an empty magazine. */
  dryFire(): void { this.click = 1; }

  update(dt: number, camera: THREE.Camera, on: boolean, st: WeaponState): void {
    this.group.visible = on;
    if (!on) return;
    const sp = SPEC[this.weapon], shell = sp.shell;
    this.kick = Math.max(0, this.kick - dt * (shell ? 3.2 : 6)); this.click = Math.max(0, this.click - dt * 9);
    this.reload += ((st.reloading ? 1 : 0) - this.reload) * (1 - Math.exp(-dt * 7));
    this.bob += dt * (st.walking ? (st.running ? 12 : 9) : 1.6);
    const kick = reduced ? 0 : this.kick * this.kick, rl = ease(this.reload), step = st.walking ? 0.008 : 0.002;
    // The weapon: back and up by the recoil, down and tipped by the reload (the pump or the magazine is worked), a bob as they walk.
    const pump = shell && this.reload > 0.2 ? Math.sin(performance.now() / 160) * 0.05 * rl : 0;
    this.gun.position.set(sp.at[0] + Math.sin(this.bob) * step * 0.6, sp.at[1] + Math.abs(Math.cos(this.bob)) * step - rl * 0.1 + kick * 0.02 - this.click * 0.004, sp.at[2] + kick * (shell ? 0.11 : 0.06));
    this.gun.rotation.set(kick * (shell ? 0.3 : 0.22) - rl * 0.5, rl * 0.35 + sp.yaw, 0, 'YXZ');
    // The hands follow the weapon's own turn.
    const q = this.gun.quaternion, at = this.gun.position;
    this.bone.set(...sp.right).applyQuaternion(q).add(at);
    this.right.put(place(this.bone.x, this.bone.y, this.bone.z, [-0.3, 0.15, -1], [-1, -0.15, 0]), v.set(0, 0, 0));
    this.right.update(dt);
    this.bone.set(sp.left[0], sp.left[1], sp.left[2] - pump).applyQuaternion(q).add(at);
    if (shell) this.left.put(place(this.bone.x, this.bone.y, this.bone.z, [0.5, 0.7, -1], [0.3, 1, 0]), v.set(0, 0, 0));
    else this.left.put(place(this.bone.x, this.bone.y, this.bone.z, [0.3, 0.1, -1], [1, -0.15, 0]), v.set(0, 0, 0));
    this.left.update(dt);
    this.group.position.copy(camera.position); this.group.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.right.dispose(); this.left.dispose();
    this.gun.traverse((c) => { const m = c as THREE.Mesh, mat = m.material as THREE.Material | undefined; if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (mat) mat.dispose(); });
  }
}
