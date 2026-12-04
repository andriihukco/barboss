import * as THREE from 'three';
import { GLASSES } from '../game/content';
import { BACKROOMS, HALF_D, SINKS, STAFF_DOOR, type Backroom } from '../game/layout';
import type { Pack } from '../models/pack';
import { Builder, solidMaterial } from './build';
import { gamesRoom } from './gamesroom';
import { staffDoor } from './office';

/** The passage has no lamp of its own: the same colours, only much darker. */
const darkMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#6b6778' });
const WALL = HALF_D + 0.2, LOW = 2.7;

export function shell(b: Builder, r: Backroom, wall: string, low: string, floor: string, ceil: string, H = LOW): void {
  const w = r.x1 - r.x0, c = (r.x0 + r.x1) / 2, d = -WALL - r.z, m = (r.z - WALL) / 2, [a, e] = r.door;
  b.box(floor, w, 0.04, d + 0.3, c, -0.02, m + 0.15); b.box(ceil, w, 0.08, d, c, H + 0.04, m);
  for (const [x, k] of [[r.x0, -1], [r.x1, 1]]) { b.box(wall, 0.1, H, d, x + k * 0.05, H / 2, m); b.box(low, 0.02, 1.2, d, x - k * 0.01, 0.6, m); }
  b.box(wall, w, H, 0.1, c, H / 2, r.z - 0.05); b.box(low, w, 1.2, 0.02, c, 0.6, r.z + 0.01);
  // The hall's wall seen from this side, with the doorway cut out.
  for (const [p, q] of [[r.x0, a], [e, r.x1]]) if (q - p > 0.02) b.box(wall, q - p, H, 0.03, (p + q) / 2, H / 2, -WALL - 0.015);
  b.box(wall, e - a, H - r.h, 0.03, (a + e) / 2, (H + r.h) / 2, -WALL - 0.015);
}

/** The scullery behind the bar and the dark passage to the staff door. */
export class Backrooms {
  readonly root = new THREE.Group();
  private dirty: THREE.InstancedMesh; private clean: THREE.InstancedMesh; private onBar: THREE.InstancedMesh;

  constructor(pack: Pack) {
    const room = (id: string) => BACKROOMS.find((r) => r.id === id)!, scullery = room('scullery'), passage = room('passage'), b = new Builder(pack, solidMaterial);
    shell(b, scullery, '#dfe8e4', '#7fb0a8', '#8c9a9b', '#eef2ef');
    // Tiled joints, the sinks with their taps, and a rack for clean glasses above.
    for (let x = scullery.x0 + 0.3; x < scullery.x1; x += 0.3) b.box('#6b9b93', 0.012, 1.2, 0.01, x, 0.6, scullery.z + 0.024);
    b.box('#9aa3a8', 3.3, 0.84, 0.66, 1.45, 0.42, scullery.z + 0.36); b.box('#c9d0d4', 3.36, 0.05, 0.7, 1.45, 0.87, scullery.z + 0.37);
    for (const s of SINKS) {
      b.box('#5d676d', 0.78, 0.03, 0.46, s.x, 0.895, scullery.z + 0.4); b.box('#a9dbe8', 0.7, 0.02, 0.38, s.x, 0.912, scullery.z + 0.4); b.box('#ffffff', 0.4, 0.03, 0.2, s.x + 0.08, 0.925, scullery.z + 0.42);
      b.rod('#dfe4e7', [s.x, 0.9, scullery.z + 0.1], [s.x, 1.28, scullery.z + 0.1], 0.018); b.rod('#dfe4e7', [s.x, 1.28, scullery.z + 0.1], [s.x, 1.24, scullery.z + 0.34], 0.016);
    }
    for (const y of [1.62, 1.98]) b.box('#8b6a48', 3.2, 0.04, 0.26, 1.45, y, scullery.z + 0.15);
    // Where dirty glasses wait.
    b.box('#c9d0d4', 0.56, 0.05, 1.9, -1.28, 0.86, -6.9); for (const z of [-7.75, -6.05]) b.box('#8f989d', 0.46, 0.84, 0.06, -1.28, 0.42, z);
    b.box('#3f6f9c', 0.46, 0.3, 0.6, -1.28, 0.2, -6.9);
    b.box('#d6b36a', 0.5, 0.03, 0.9, 0.5, 0.015, -5.75);
    for (const x of [-0.2, 2]) b.box('#fff6dd', 1.2, 0.04, 0.12, x, LOW - 0.03, -6.8, true);
    b.build(this.root, false);

    gamesRoom(pack, room('games'), this.root);

    const d = new Builder(pack, darkMaterial);
    shell(d, passage, '#4c4146', '#37262a', '#3a302d', '#2a2628');
    // An old crane machine nobody plugs in any more, and crates.
    d.model('claw-crane', 6.08, 0, -6.35, -Math.PI / 2); d.box('#6b4a30', 0.5, 0.36, 0.42, 4.9, 0.18, -9.05); d.box('#7a5638', 0.44, 0.34, 0.4, 4.88, 0.53, -9.06);
    d.build(this.root, false);
    const door = staffDoor(pack, darkMaterial); door.position.set(STAFF_DOOR.x, 0, passage.z + 0.06); this.root.add(door);

    const glass = new THREE.CylinderGeometry(0.036, 0.029, 0.12, 8).translate(0, 0.06, 0), set = (color: string, n: number, at: (i: number) => [number, number, number]) => {
      const m = new THREE.InstancedMesh(glass, new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.72 }), n), t = new THREE.Matrix4();
      for (let i = 0; i < n; i++) m.setMatrixAt(i, t.makeTranslation(...at(i)));
      m.computeBoundingSphere(); this.root.add(m); return m;
    };
    this.dirty = set('#b98a4a', GLASSES, (i) => [-1.43 + (i % 3) * 0.14, 0.885, -7.65 + Math.floor(i / 3) * 0.2]);
    this.clean = set('#e3f4fa', GLASSES, (i) => [0.1 + (i % 12) * 0.245, i < 12 ? 1.64 : 2, scullery.z + 0.15]);
    // When the scullery cannot keep up, the bar itself fills with used glasses.
    this.onBar = set('#b98a4a', GLASSES / 2, (i) => [-0.9 + i * 0.28, 1.07, -3.08 + (i % 2) * 0.1]);
    this.show(0);
  }
  show(dirty: number): void { this.dirty.count = dirty; this.clean.count = GLASSES - dirty; this.onBar.count = Math.max(0, dirty - GLASSES / 2); }
}
