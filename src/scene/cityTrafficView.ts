/** Draws the cars that drive: the models of the parked ones near the rider, one draw call a paint; farther off a few flat facets, all paints in one call. */
import * as THREE from 'three';
import type { Pack } from '../models/pack';
import type { Car } from '../game/cityTraffic';
import { carShape, paintOf, propMat } from './cityProps';

const CAP = 24;
export class CityTrafficView {
  readonly root = new THREE.Group();
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly m = new THREE.Matrix4(); private readonly c = new THREE.Color();
  constructor(private readonly pack: Pack | null, private readonly reach: number) {}

  private mesh(key: string, near: boolean): THREE.InstancedMesh {
    const van = key === 'delivery-van', k = near ? key : van ? 'far van' : 'far car'; let m = this.meshes.get(k);
    if (!m) { m = new THREE.InstancedMesh(carShape(near ? this.pack : null, near || van ? key : 'passenger-car:plain'), propMat, CAP); m.frustumCulled = false; m.receiveShadow = near; this.meshes.set(k, m); this.root.add(m); }
    return m;
  }
  update(cars: readonly Car[], x: number, z: number): void {
    for (const m of this.meshes.values()) m.count = 0;
    for (const c of cars) {
      const near = !!this.pack && Math.hypot(c.x - x, c.z - z) < this.reach, m = this.mesh(c.key, near); if (m.count >= CAP) continue;
      if (!near && c.key !== 'delivery-van') { m.setColorAt(m.count, this.c.set(paintOf(c.key))); m.instanceColor!.needsUpdate = true; }
      m.setMatrixAt(m.count++, this.m.makeRotationY(c.yaw).setPosition(c.x, 0.02, c.z)); m.instanceMatrix.needsUpdate = true;
    }
    for (const m of this.meshes.values()) m.visible = m.count > 0;
  }
  dispose(): void { for (const m of this.meshes.values()) { m.geometry.dispose(); m.dispose(); } this.meshes.clear(); this.root.clear(); }
}
