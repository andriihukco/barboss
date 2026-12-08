import * as THREE from 'three';
import { BAR_GATE } from '../game/layout';
import type { Pack } from '../models/pack';
import { Builder } from './build';

const WALNUT = '#5f3d29', OAK = '#9a6a3f', BRASS = '#c79a4e';

/** The half-door at the open end of the first bar: it swings in behind the counter for whoever walks through (the barman, or a player taking his place). */
export class BarGate {
  readonly root = new THREE.Group();
  private open = 0;
  private idle = 0;

  constructor(pack: Pack) {
    const { x, z0, z1 } = BAR_GATE, w = z1 - z0, b = new Builder(pack);
    // Built from the hinge (by the counter) towards the shelves: a frame, an oak panel and a brass rail on top.
    b.box(OAK, 0.035, 0.62, w - 0.16, 0, 0.55, -w / 2);
    for (const d of [-0.04, -w + 0.04]) b.box(WALNUT, 0.06, 0.78, 0.08, 0, 0.55, d);
    for (const y of [0.2, 0.9]) b.box(WALNUT, 0.06, 0.08, w, 0, y, -w / 2);
    b.box(BRASS, 0.075, 0.03, w, 0, 0.955, -w / 2);
    b.build(this.root);
    this.root.position.set(x, 0, z1);
  }

  /** @returns true on the frame it starts to open or shuts. */
  update(dt: number, people: readonly { pos: THREE.Vector3 }[], calm: boolean): boolean {
    const near = people.some(({ pos }) => Math.abs(pos.x - BAR_GATE.x) < 0.9 && pos.z > BAR_GATE.z0 - 0.2 && pos.z < BAR_GATE.z1 + 0.2);
    this.idle = near ? 0 : this.idle + dt;
    const to = near ? 1 : this.idle > 0.5 ? 0 : this.open, before = this.open;
    if (to === before) return false;
    this.open = calm ? to : to > before ? Math.min(1, before + dt * 3.3) : Math.max(0, before - dt * 2);
    // Turned towards -x: into the staff side, so it never sweeps through the jukebox.
    this.root.rotation.y = (this.open * this.open * (3 - 2 * this.open) * Math.PI) / 2;
    return before === 0 || this.open === 0;
  }
}
