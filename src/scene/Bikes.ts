import * as THREE from 'three';
import { BIKES, type BikeState } from '../game/layout';
import type { Pack } from '../models/pack';
import { streetMaterial } from './build';
import type { Sim } from './Sim';
import { VEHICLES, kindOf, type Vehicle } from './vehicles';

export interface Bike extends BikeState { root: THREE.Mesh; pick: THREE.Mesh; v: Vehicle }

/** Vehicles everybody shares. A free one stands where it was left; a taken one moves with its rider. */
export class Bikes {
  readonly list: Bike[];
  /** The shapes have arrived: they load after the first screen. */
  ready = false;
  constructor(private scene: THREE.Scene, pack: Pack) {
    const empty = new THREE.BufferGeometry(), clear = new THREE.MeshBasicMaterial({ visible: false });
    empty.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    this.list = BIKES.map((at, id) => {
      const v = VEHICLES[kindOf(id)], [w, h, l] = v.hit, root = new THREE.Mesh(empty, streetMaterial), pick = new THREE.Mesh(new THREE.BoxGeometry(w, h, l).translate(0, h / 2, 0), clear);
      pick.userData.bike = id; root.add(pick); scene.add(root);
      return { ...at, id, by: null, root, pick, v };
    });
    void import('./vehicleShapes').then(({ vehicleShape, stopsShape }) => {
      for (const b of this.list) b.root.geometry = vehicleShape(pack, kindOf(b.id));
      const stops = new THREE.Mesh(stopsShape(pack), streetMaterial); stops.matrixAutoUpdate = false; scene.add(stops);
      empty.dispose(); this.ready = true;
    }).catch(() => undefined);
  }
  set(s: BikeState): void { const b = this.list[s.id]; if (b) Object.assign(b, { x: s.x, z: s.z, yaw: s.yaw, by: s.by }); }
  of(id: string): Bike | undefined { return this.list.find((b) => b.by === id); }

  /** Puts every vehicle under its rider or on its place. */
  update(everyone: Sim[]): void {
    for (const s of everyone) { const b = this.of(s.id); s.ride(b?.root ?? null, b?.v); }
    for (const b of this.list) {
      const rider = b.by === null ? undefined : everyone.find((s) => s.id === b.by), under = rider?.holder ?? this.scene;
      if (b.root.parent !== under) under.add(b.root);
      if (rider) { b.root.position.set(0, 0, 0.02); b.root.rotation.set(0, 0, 0); } else { b.root.position.set(b.x, 0, b.z); b.root.rotation.set(0, b.yaw, 0); }
      b.root.visible = b.by === null || !!rider;
    }
  }
}
