import * as THREE from 'three';
import { HALF_D } from '../game/layout';
import type { Pack } from '../models/pack';
import { Builder, streetMaterial } from './build';
import type { Sim } from './Sim';
import { doorSign } from './textures';

const Z = HALF_D + 0.1;
const WALNUT = '#5f3d29', WALNUT_LIGHT = '#7a4c33', BRASS = '#d8b25a', STEEL = '#aab0b6';
/** `wood`: walnut with a lettered glass light, for the main entrance. `glass`: a frame of steel and a walnut kick rail around one big pane, for the side entrance. */
export type DoorStyle = 'wood' | 'glass';

/** One street door. It stays shut until somebody takes the handle, and swings away from them. */
export class Door {
  readonly root = new THREE.Group();
  private open = 0;
  private swing = 1;
  private opener: Sim | null = null;
  private held = 0;
  private handle = new THREE.Vector3();

  /** `cx` is the middle of the opening on the street wall. */
  constructor(pack: Pack, readonly cx: number, style: DoorStyle = 'wood') {
    const b = new Builder(pack, streetMaterial), W = 1.16;
    // The leaf hangs on its left edge (x = 0) and reaches W to the right.
    if (style === 'wood') {
      for (const x of [0.07, 1.09]) b.box(WALNUT, 0.14, 2.3, 0.07, x, 1.16, 0);
      b.box(WALNUT, 1.1, 0.14, 0.07, 0.58, 2.24, 0); b.box(WALNUT, 1.1, 0.1, 0.07, 0.58, 0.84, 0);
      // Lower panel: two raised walnut facets over a brass kick plate.
      b.box(WALNUT_LIGHT, 0.74, 0.58, 0.09, 0.58, 0.46, 0); b.box(WALNUT, 0.5, 0.34, 0.1, 0.58, 0.46, 0); b.box(BRASS, 0.9, 0.1, 0.08, 0.58, 0.07, 0);
      // A thin brass edge around the glass.
      for (const y of [0.9, 2.18]) b.box(BRASS, 0.9, 0.025, 0.08, 0.58, y, 0);
      for (const x of [0.13, 1.03]) b.box(BRASS, 0.025, 1.3, 0.08, x, 1.54, 0);
      for (const z of [-0.07, 0.07]) b.rod(BRASS, [1.08, 0.95, z], [1.08, 1.3, z], 0.018);
    } else {
      for (const x of [0.05, W - 0.05]) b.box(STEEL, 0.1, 2.3, 0.06, x, 1.16, 0);
      b.box(STEEL, W, 0.1, 0.06, W / 2, 2.25, 0);
      b.box(WALNUT, W, 0.34, 0.08, W / 2, 0.17, 0); b.box(BRASS, W - 0.1, 0.03, 0.09, W / 2, 0.35, 0);
      b.box(STEEL, W - 0.1, 0.05, 0.06, W / 2, 1.16, 0);
      for (const z of [-0.06, 0.06]) { b.rod(BRASS, [W - 0.16, 0.8, z], [W - 0.16, 1.5, z], 0.022); b.box(BRASS, 0.06, 0.05, 0.05, W - 0.16, 0.8, z * 0.7); b.box(BRASS, 0.06, 0.05, 0.05, W - 0.16, 1.5, z * 0.7); }
    }
    b.build(this.root, false);
    if (style === 'wood') {
      const pane = new THREE.PlaneGeometry(0.88, 1.28), glass = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: '#16302b', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
      glass.position.set(0.58, 1.54, 0); this.root.add(glass);
      // Readable from both sides.
      const letters = new THREE.MeshBasicMaterial({ map: doorSign(), transparent: true, depthWrite: false });
      for (const s of [1, -1]) { const m = new THREE.Mesh(pane, letters); m.position.set(0.58, 1.54, s * 0.012); m.rotation.y = s > 0 ? 0 : Math.PI; m.renderOrder = 1; this.root.add(m); }
    } else {
      const clear = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, 1.84), new THREE.MeshBasicMaterial({ color: '#9fd0dd', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
      clear.position.set(W / 2, 1.27, 0); this.root.add(clear);
      // A frosted band at chest height, so nobody walks through it.
      const band = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, 0.22), new THREE.MeshBasicMaterial({ color: '#e8f4f6', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      band.position.set(W / 2, 1.16, 0.004); this.root.add(band);
    }
    this.root.position.set(cx - 0.58, 0, Z);
  }

  /** Marks the people who hold this door's handle (`held`) and swings the leaf. @returns true on the frame the door starts to open. */
  update(dt: number, people: Sim[]): boolean {
    let next: Sim | null = null, busy = false;
    for (const s of people) {
      const side = Math.abs(s.pos.x - this.cx), dz = Math.abs(s.pos.z - Z);
      const holds = this.open < 0.6 && side < 0.75 && dz < 0.5 && dz > 0.12 && s.headsAcross(Z);
      if (holds) s.held = true;
      if (holds && (!next || s === this.opener)) next = s;
      if (side < 0.7 && dz < 0.6 && this.open > 0.3) busy = true;
    }
    if (next !== this.opener) { this.opener = next; this.held = 0; }
    if (next) {
      this.held += dt;
      const out = next.pos.z > Z;
      if (this.open < 0.02) this.swing = out ? 1 : -1;
      next.yaw = out ? Math.PI : 0;
      next.pos.x += (this.cx + 0.12 - next.pos.x) * (1 - Math.exp(-dt * 6));
      next.reach(this.root.localToWorld(this.handle.set(1.08, 1.13, out ? 0.08 : -0.08)), 0.12);
    }
    const before = this.open;
    this.open = this.held > 0.32 || busy ? Math.min(1, this.open + dt * 2.2) : Math.max(0, this.open - dt * 1.1);
    this.root.rotation.y = this.swing * this.open * this.open * (3 - 2 * this.open) * 1.7;
    return before === 0 && this.open > 0;
  }
}
