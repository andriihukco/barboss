import * as THREE from 'three';
import { DOOR_X, HALF_D } from '../game/layout';
import type { Pack } from '../models/pack';
import { Builder, streetMaterial } from './build';
import type { Sim } from './Sim';
import { doorSign } from './textures';

const Z = HALF_D + 0.1;
/** The front door. It stays shut until somebody takes the handle, and swings away from them. */
export class Door {
  readonly root = new THREE.Group();
  private open = 0;
  private swing = 1;
  private opener: Sim | null = null;
  private held = 0;
  private handle = new THREE.Vector3();

  constructor(pack: Pack) {
    const b = new Builder(pack, streetMaterial);
    for (const x of [0.07, 1.09]) b.box('#a03448', 0.14, 2.3, 0.06, x, 1.16, 0);
    b.box('#a03448', 1.1, 0.88, 0.06, 0.58, 0.45, 0); b.box('#a03448', 1.1, 0.14, 0.06, 0.58, 2.24, 0); b.box('#b94a5c', 0.74, 0.54, 0.09, 0.58, 0.46, 0);
    for (const z of [-0.07, 0.07]) b.rod('#d8b25a', [1.08, 0.95, z], [1.08, 1.3, z], 0.018);
    b.build(this.root, false);
    const pane = new THREE.PlaneGeometry(0.88, 1.28), glass = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: '#16302b', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    glass.position.set(0.58, 1.53, 0); this.root.add(glass);
    // Readable from both sides.
    const letters = new THREE.MeshBasicMaterial({ map: doorSign(), transparent: true, depthWrite: false });
    for (const s of [1, -1]) { const m = new THREE.Mesh(pane, letters); m.position.set(0.58, 1.53, s * 0.012); m.rotation.y = s > 0 ? 0 : Math.PI; m.renderOrder = 1; this.root.add(m); }
    this.root.position.set(DOOR_X - 0.58, 0, Z);
  }

  /** @returns true on the frame the door starts to open. */
  update(dt: number, people: Sim[]): boolean {
    let next: Sim | null = null, busy = false;
    for (const s of people) {
      const side = Math.abs(s.pos.x - DOOR_X), dz = Math.abs(s.pos.z - Z);
      s.held = this.open < 0.6 && side < 0.75 && dz < 0.5 && dz > 0.12 && s.headsAcross(Z);
      if (s.held && (!next || s === this.opener)) next = s;
      if (side < 0.7 && dz < 0.6 && this.open > 0.3) busy = true;
    }
    if (next !== this.opener) { this.opener = next; this.held = 0; }
    if (next) {
      this.held += dt;
      const out = next.pos.z > Z;
      if (this.open < 0.02) this.swing = out ? 1 : -1;
      next.yaw = out ? Math.PI : 0;
      next.pos.x += (DOOR_X + 0.12 - next.pos.x) * (1 - Math.exp(-dt * 6));
      next.reach(this.root.localToWorld(this.handle.set(1.08, 1.13, out ? 0.08 : -0.08)), 0.12);
    }
    const before = this.open;
    this.open = this.held > 0.32 || busy ? Math.min(1, this.open + dt * 2.2) : Math.max(0, this.open - dt * 1.1);
    this.root.rotation.y = this.swing * this.open * this.open * (3 - 2 * this.open) * 1.7;
    return before === 0 && this.open > 0;
  }
}
