import * as THREE from 'three';
import { BIKES, type BikeState } from '../game/layout';
import { THEME } from '../game/theme';
import type { Pack } from '../models/pack';
import { streetMaterial } from './build';
import type { Sim } from './Sim';
import { snowmobileShape, vehicle } from './snowmobile';

export interface Bike extends BikeState { root: THREE.Mesh; pick: THREE.Mesh }

/** The shared ride: a bicycle, a little smaller than life because people here have short arms and legs, or a snowmobile at Christmas. */
export const bikeShape = (pack: Pack): THREE.BufferGeometry => (THEME.christmas ? snowmobileShape(pack) : pack.asset('bicycle').scale(0.88, 0.88, 0.88));

/** Bicycles (snowmobiles at Christmas) everybody shares. A free one stands where it was left; a taken one moves with its rider. */
export class Bikes {
  readonly list: Bike[];
  constructor(private scene: THREE.Scene, pack: Pack) {
    const g = bikeShape(pack), [w, h, l] = vehicle().hit, box = new THREE.BoxGeometry(w, h, l).translate(0, h / 2, 0), clear = new THREE.MeshBasicMaterial({ visible: false });
    this.list = BIKES.map((at, id) => {
      const root = new THREE.Mesh(g, streetMaterial), pick = new THREE.Mesh(box, clear);
      pick.userData.bike = id; root.add(pick); scene.add(root);
      return { ...at, id, by: null, root, pick };
    });
  }
  set(s: BikeState): void { const b = this.list[s.id]; if (b) Object.assign(b, { x: s.x, z: s.z, yaw: s.yaw, by: s.by }); }
  of(id: string): Bike | undefined { return this.list.find((b) => b.by === id); }

  /** Puts every bicycle under its rider or on its place. */
  update(everyone: Sim[]): void {
    for (const s of everyone) s.ride(this.of(s.id)?.root ?? null);
    for (const b of this.list) {
      const rider = b.by === null ? undefined : everyone.find((s) => s.id === b.by), under = rider?.holder ?? this.scene;
      if (b.root.parent !== under) under.add(b.root);
      if (rider) { b.root.position.set(0, 0, 0.02); b.root.rotation.set(0, 0, 0); } else { b.root.position.set(b.x, 0, b.z); b.root.rotation.set(0, b.yaw, 0); }
      b.root.visible = b.by === null || !!rider;
    }
  }
}
