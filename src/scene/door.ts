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
  /** The frame round the opening (still) and the leaf inside it (turns). */
  readonly root = new THREE.Group();
  private leaf = new THREE.Group();
  private open = 0;
  private swing = 1;
  private handle = new THREE.Vector3();

  /** `cx` is the middle of the opening on the street wall. */
  constructor(pack: Pack, readonly cx: number, style: DoorStyle = 'wood') {
    const b = new Builder(pack, streetMaterial), W = 1.16;
    // The leaf hangs on its left edge (x = 0) and reaches W to the right.
    if (style === 'wood') {
      for (const x of [0.07, 1.09]) b.box(WALNUT, 0.14, 2.3, 0.07, x, 1.16, 0);
      b.box(WALNUT, 1.1, 0.14, 0.07, 0.58, 2.24, 0); b.box(WALNUT, 1.1, 0.1, 0.07, 0.58, 0.84, 0);
      // A solid board behind the lower panel, so no light shows round its facets.
      b.box(WALNUT, 1.02, 0.84, 0.04, 0.58, 0.42, 0);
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
    b.build(this.leaf, false);
    this.root.add(this.leaf);
    // The frame lines the 1.2 x 2.35 m opening, so the thin gaps round the leaf never show the street through.
    if (style === 'wood') {
      const f = new Builder(pack, streetMaterial), FW = 0.07, FD = 0.34, MID = 0.58;
      for (const x of [MID - 0.6 - FW / 2 + 0.03, MID + 0.6 + FW / 2 - 0.03]) f.box(WALNUT, FW, 2.42, FD, x, 1.21, -0.1);
      f.box(WALNUT, 1.2 + FW * 2, FW, FD, MID, 2.35 + FW / 2 - 0.03, -0.1);
      f.build(this.root, false);
    }
    if (style === 'wood') {
      const pane = new THREE.PlaneGeometry(0.88, 1.28), glass = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: '#16302b', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
      glass.position.set(0.58, 1.54, 0); this.leaf.add(glass);
      // Readable from both sides.
      const letters = new THREE.MeshBasicMaterial({ map: doorSign(), transparent: true, depthWrite: false });
      for (const s of [1, -1]) { const m = new THREE.Mesh(pane, letters); m.position.set(0.58, 1.54, s * 0.012); m.rotation.y = s > 0 ? 0 : Math.PI; m.renderOrder = 1; this.leaf.add(m); }
    } else {
      const clear = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, 1.84), new THREE.MeshBasicMaterial({ color: '#9fd0dd', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
      clear.position.set(W / 2, 1.27, 0); this.leaf.add(clear);
      // A frosted band at chest height, so nobody walks through it.
      const band = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, 0.22), new THREE.MeshBasicMaterial({ color: '#e8f4f6', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      band.position.set(W / 2, 1.16, 0.004); this.leaf.add(band);
    }
    this.root.position.set(cx - 0.58, 0, Z);
  }

  /** Opens for anyone about to cross, without stopping them. @returns true on the frame the door starts to open. */
  update(dt: number, people: Sim[]): boolean {
    let who: Sim | null = null;
    for (const s of people) {
      const side = Math.abs(s.pos.x - this.cx), dz = Math.abs(s.pos.z - Z);
      if (side < 0.9 && dz < 1.6 && (dz < 0.5 || s.headsAcross(Z))) who = s;
    }
    if (who && this.open < 0.02) this.swing = who.pos.z > Z ? 1 : -1;
    if (who && Math.abs(who.pos.z - Z) < 0.8 && this.open < 0.5) who.reach(this.leaf.localToWorld(this.handle.set(1.08, 1.13, who.pos.z > Z ? 0.08 : -0.08)), 0.1);
    const before = this.open;
    this.open = who ? Math.min(1, this.open + dt * 3.6) : Math.max(0, this.open - dt * 1.2);
    this.leaf.rotation.y = this.swing * this.open * this.open * (3 - 2 * this.open) * 1.7;
    return before === 0 && this.open > 0;
  }
}
