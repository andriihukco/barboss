import * as THREE from 'three';
import { GLASSES } from '../game/content';
import { BACKROOMS, HALF_D, LOOP, LOUNGE_PROPS, SECURITY_DOOR, SINKS, STAFF_DOOR, STAIR_BAY, STAIR_HALL, TV, WC, XMAS_TREES, type Backroom } from '../game/layout';
import { THEME } from '../game/theme';
import { christmasTree, lightString } from './christmas';
import type { Pack } from '../models/pack';
import { pianoBench } from './bench';
import { Builder, solidMaterial } from './build';
import { gamesRoom } from './gamesroom';
import { staffDoor } from './office';
import { securityDoor } from './security';
import { sign } from './sign';
import { tvSet, type TvSet } from './tvset';
import { BrokenCrane, darkMaterial } from './brokencrane';

const WALL = HALF_D + 0.2, LOW = 2.7;

export function shell(b: Builder, r: Backroom, wall: string, low: string, floor: string, ceil: string, H = LOW, cut?: [number, number], backCut?: [number, number]): void {
  const w = r.x1 - r.x0, c = (r.x0 + r.x1) / 2, d = -WALL - r.z, m = (r.z - WALL) / 2, [a, e] = r.door;
  b.box(floor, w, 0.04, d + 0.3, c, -0.02, m + 0.15); b.box(ceil, w, 0.08, d, c, H + 0.04, m);
  for (const [x, k] of [[r.x0, -1], [r.x1, 1]]) {
    // A doorway cut into the east wall: two pieces, and a lintel over it.
    const parts: [number, number][] = cut && k > 0 ? [[r.z, cut[0]], [cut[1], -WALL]] : [[r.z, -WALL]];
    for (const [z0, z1] of parts) { b.box(wall, 0.1, H, z1 - z0, x + k * 0.05, H / 2, (z0 + z1) / 2); b.box(low, 0.02, 1.2, z1 - z0, x - k * 0.01, 0.6, (z0 + z1) / 2); }
    if (cut && k > 0) b.box(wall, 0.1, H - 2.15, cut[1] - cut[0], x + 0.05, (H + 2.15) / 2, (cut[0] + cut[1]) / 2);
  }
  // The back wall; a doorway cut into it opens the room to the corridor behind.
  const rear: [number, number][] = backCut ? [[r.x0, backCut[0]], [backCut[1], r.x1]] : [[r.x0, r.x1]];
  for (const [x0, x1] of rear) { b.box(wall, x1 - x0, H, 0.1, (x0 + x1) / 2, H / 2, r.z - 0.05); b.box(low, x1 - x0, 1.2, 0.02, (x0 + x1) / 2, 0.6, r.z + 0.01); }
  if (backCut) b.box(wall, backCut[1] - backCut[0], H - 2.2, 0.1, (backCut[0] + backCut[1]) / 2, (H + 2.2) / 2, r.z - 0.05);
  // The hall's wall seen from this side, with the doorway cut out.
  for (const [p, q] of [[r.x0, a], [e, r.x1]]) if (q - p > 0.02) b.box(wall, q - p, H, 0.03, (p + q) / 2, H / 2, -WALL - 0.015);
  b.box(wall, e - a, H - r.h, 0.03, (a + e) / 2, (H + r.h) / 2, -WALL - 0.015);
}

/** The scullery behind the bar, the dark passage and the WC at its end. */
const BRASS = '#c79a4e', WALNUT = '#5f3d29', GLOW = '#ffdca0';

/** Wallpaper stripes: thin bars every 0.3 m along a wall, in two tones. A wall along z faces ±x (`n`); a wall along x faces ±z. */
function stripes(b: Builder, axis: 'x' | 'z', at: number, n: 1 | -1, from: number, to: number, y0: number, y1: number, c1: string, c2: string, skip?: [number, number]): void {
  for (let t = from + 0.15, i = 0; t < to; t += 0.3, i++) {
    if (skip && t > skip[0] - 0.08 && t < skip[1] + 0.08) continue;
    const c = i % 2 ? c2 : c1, h = y1 - y0, y = (y0 + y1) / 2;
    if (axis === 'z') b.box(c, 0.02, h, 0.15, at + n * 0.01, y, t); else b.box(c, 0.15, h, 0.02, t, y, at + n * 0.01);
  }
}
/** A wall lamp: a brass bracket and a glowing shade, `n` points into the room. An unlit one has a dull grey shade. */
function sconce(b: Builder, axis: 'x' | 'z', x: number, y: number, z: number, n: 1 | -1, lit = true): void {
  const [dx, dz] = axis === 'z' ? [n, 0] : [0, n];
  b.box(BRASS, axis === 'z' ? 0.06 : 0.1, 0.22, axis === 'z' ? 0.1 : 0.06, x + dx * 0.03, y, z + dz * 0.03);
  b.box(lit ? GLOW : '#4e4640', axis === 'z' ? 0.12 : 0.16, 0.24, axis === 'z' ? 0.16 : 0.12, x + dx * 0.11, y + 0.06, z + dz * 0.11, lit);
  b.box(BRASS, axis === 'z' ? 0.14 : 0.18, 0.03, axis === 'z' ? 0.18 : 0.14, x + dx * 0.11, y + 0.2, z + dz * 0.11);
}

export class Backrooms {
  readonly root = new THREE.Group();
  private dirty: THREE.InstancedMesh; private clean: THREE.InstancedMesh; private onBar: THREE.InstancedMesh; private crane!: BrokenCrane; private tv!: TvSet;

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
    if (THEME.christmas) {
      const g = room('games'), x = new Builder(pack, solidMaterial);
      for (const t of XMAS_TREES) if (t.z < -HALF_D && t.stage === 0) christmasTree(x, t.x, t.z, 2.3);
      lightString(x, [g.x0 + 0.3, 2.75, g.z + 0.15], [g.x1 - 0.3, 2.75, g.z + 0.15], 3.5, 0.2);
      x.build(this.root, false);
    }

    // The passage to the WC: the lights are out. Burgundy striped paper over a walnut dado, brass rails and a red runner, all in the dark;
    // dead wall lamps, and the only light is the broken crane's bulb. The WC's sign is lit, so its door can still be found.
    const d = new Builder(pack, darkMaterial), [paper, paper2, rail] = ['#7a3445', '#8f4356', BRASS];
    shell(d, passage, paper, WALNUT, '#3d2a2e', '#3a2a30', LOW, LOOP.passageSide, WC.door);
    stripes(d, 'z', passage.x0, 1, passage.z, -WALL, 1.22, LOW - 0.1, paper, paper2); stripes(d, 'z', passage.x1, -1, passage.z, -WALL, 1.22, LOW - 0.1, paper, paper2, LOOP.passageSide);
    stripes(d, 'x', passage.z, 1, passage.x0, passage.x1, 1.22, LOW - 0.1, paper, paper2, WC.door);
    // The low rail stops at the pass-through to the lounge on the east wall; the crown runs above it.
    const [s0, s1] = LOOP.passageSide;
    for (const [x, n] of [[passage.x0, 1], [passage.x1, -1]] as const) {
      for (const [a, e] of n > 0 ? [[passage.z, -WALL]] : [[passage.z, s0], [s1, -WALL]]) d.box(rail, 0.04, 0.04, e - a, x + n * 0.02, 1.22, (a + e) / 2);
      d.box(rail, 0.05, 0.05, -WALL - passage.z, x + n * 0.025, LOW - 0.08, (passage.z - WALL) / 2);
    }
    d.box('#8a2c3c', 1.0, 0.012, -WALL - passage.z - 0.4, (passage.x0 + passage.x1) / 2, 0.006, (passage.z - WALL) / 2 - 0.1); for (const k of [-0.46, 0.46]) d.box(rail, 0.03, 0.014, -WALL - passage.z - 0.4, (passage.x0 + passage.x1) / 2 + k, 0.007, (passage.z - WALL) / 2 - 0.1);
    for (const z of [-6.1, -8.0]) sconce(d, 'z', passage.x0, 1.95, z, 1, false);
    for (const z of [-5.6, -9.0]) sconce(d, 'z', passage.x1, 1.95, z, -1, false);
    // The ceiling strip is dead too.
    d.box('#3a3436', 0.14, 0.03, -WALL - passage.z - 0.6, (passage.x0 + passage.x1) / 2, LOW - 0.03, (passage.z - WALL) / 2);
    d.model('framed-art', passage.x0 + 0.04, 1.78, -7.0, Math.PI / 2);
    // Crates.
    d.box('#6b4a30', 0.5, 0.36, 0.42, 4.9, 0.18, -9.05); d.box('#7a5638', 0.44, 0.34, 0.4, 4.88, 0.53, -9.06);
    d.build(this.root, false);
    // The old crane machine, broken, with the one bulb that still catches.
    this.crane = new BrokenCrane(pack, 6.08, -6.35, -Math.PI / 2); this.root.add(this.crane.root);
    this.rear(pack);
    this.washroom(pack);
    const plate = sign('WC', 0.56, 0.26); plate.position.set((WC.door[0] + WC.door[1]) / 2, WC.h + 0.25, WC.z1 + 0.04); this.root.add(plate);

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
  /** The crane's bulb flickers, and the television's snow moves. */
  update(dt: number): void { this.crane.update(dt); this.tv.update(dt); }
  /** A small tiled WC: a toilet in a corner, a basin with a mirror over it, a lamp that works. */
  private washroom(pack: Pack): void {
    const b = new Builder(pack, solidMaterial), w = WC.x1 - WC.x0, d = WC.z1 - WC.z0, cx = (WC.x0 + WC.x1) / 2, cz = (WC.z0 + WC.z1) / 2, tile = '#cfe3dd', dado = '#5f9a90';
    b.box('#7d8b8c', w, 0.04, d, cx, -0.02, cz); b.box('#eef2ef', w, 0.08, d, cx, LOW + 0.04, cz);
    // Side walls and the back wall; the front is the passage's own back wall, seen from this side.
    for (const [x, n] of [[WC.x0, 1], [WC.x1, -1]] as const) { b.box(tile, 0.05, LOW, d, x + n * 0.025, LOW / 2, cz); b.box(dado, 0.02, 1.2, d, x + n * 0.06, 0.6, cz); }
    b.box(tile, w, LOW, 0.05, cx, LOW / 2, WC.z0 + 0.025); b.box(dado, w, 1.2, 0.02, cx, 0.6, WC.z0 + 0.06);
    for (const [a, e] of [[WC.x0, WC.door[0]], [WC.door[1], WC.x1]]) b.box(tile, e - a, LOW, 0.03, (a + e) / 2, LOW / 2, WC.z1 - 0.08);
    b.box(tile, WC.door[1] - WC.door[0], LOW - WC.h, 0.03, (WC.door[0] + WC.door[1]) / 2, (LOW + WC.h) / 2, WC.z1 - 0.08);
    // The toilet: bowl, seat, tank and the paper beside it.
    b.box('#f4f6f5', 0.32, 0.36, 0.4, 5.2, 0.18, -12.05); b.box('#ffffff', 0.4, 0.05, 0.48, 5.2, 0.39, -12.04); b.box('#a9dbe8', 0.22, 0.01, 0.26, 5.2, 0.42, -12.02);
    b.box('#f4f6f5', 0.44, 0.42, 0.18, 5.2, 0.62, -12.42); b.box('#c9a43a', 0.08, 0.03, 0.04, 5.2, 0.85, -12.36); b.rod('#ffffff', [4.72, 0.7, -12.1], [4.72, 0.7, -11.96], 0.06);
    // The basin on its leg, the tap, soap, and the mirror in a brass frame.
    b.box('#f4f6f5', 0.12, 0.78, 0.12, 4.8, 0.39, -10.6); b.box('#ffffff', 0.42, 0.12, 0.62, 4.89, 0.84, -10.6); b.box('#a9dbe8', 0.3, 0.02, 0.46, 4.92, 0.9, -10.6);
    b.rod('#dfe4e7', [4.72, 0.9, -10.6], [4.72, 1.08, -10.6], 0.018); b.rod('#dfe4e7', [4.72, 1.08, -10.6], [4.86, 1.05, -10.6], 0.016); b.box('#e98aa0', 0.07, 0.04, 0.1, 4.76, 0.92, -10.36);
    b.box(BRASS, 0.03, 0.8, 0.62, 4.69, 1.55, -10.6); b.box('#bfe6ee', 0.02, 0.72, 0.54, 4.71, 1.55, -10.6, true);
    b.box('#fff6dd', 0.8, 0.04, 0.3, cx, LOW - 0.03, cz, true);
    b.build(this.root, false);
  }
  show(dirty: number): void { this.dirty.count = dirty; this.clean.count = GLASSES - dirty; this.onBar.count = Math.max(0, dirty - GLASSES / 2); }

  /** The service corridor behind every room, and the lounge at its east end. */
  private rear(pack: Pack): void {
    const { corridor: c, lounge: l, wallZ } = LOOP, H = 2.7, b = new Builder(pack, solidMaterial), L = c.x1 - c.x0, cx = (c.x0 + c.x1) / 2, cd = c.z1 - c.z0, cz = (c.z0 + c.z1) / 2;
    // Floor and ceiling of the corridor, dark cloth walls, a warm strip of light every few metres.
    b.box('#82777f', L, 0.04, cd, cx, -0.02, cz);
    // Ceiling is now closed — the flights enter through openings in the north wall, not through the ceiling.
    b.box('#5e5964', L, 0.08, cd, cx, H + 0.04, cz);
    // North wall of the corridor: solid except for the wide doorway into the stair hall, with a lintel and a gold frame.
    const nz = c.z0 - 0.05, [d0x, d1x] = STAIR_HALL.door, openH = 2.5;
    const nWall = (a: number, e: number, h = H, y0 = 0) => { if (e - a > 0.01) { b.box('#9488a0', e - a, h, 0.1, (a + e) / 2, y0 + h / 2, nz); b.box('#675d72', e - a, Math.min(1.1, h), 0.02, (a + e) / 2, y0 + Math.min(1.1, h) / 2, nz + 0.06); } };
    nWall(c.x0, d0x); nWall(d1x, c.x1); nWall(d0x, d1x, H - openH, openH);
    for (const x of [d0x, d1x]) b.box('#c79a4e', 0.1, openH, 0.16, x, openH / 2, nz);
    b.box('#c79a4e', d1x - d0x + 0.1, 0.1, 0.16, (d0x + d1x) / 2, openH, nz);
    for (const x of [c.x0, c.x1]) b.box('#9488a0', 0.1, H, cd, x + (x === c.x0 ? -0.05 : 0.05), H / 2, cz);
    for (let x = c.x0 + 1.4; x < c.x1; x += 2.8) b.box('#ffd9a0', 0.9, 0.04, 0.12, x, H - 0.03, cz, true);
    // Wall to the rooms, with doorways into the games room and the lounge, and a plaque above each.
    const wallPiece = (a: number, e: number, h = H, y = 0) => { if (e - a > 0.02) b.box('#8f8399', e - a, h, 0.1, (a + e) / 2, y + h / 2, wallZ - 0.05); };
    const [d0, d1] = LOOP.loungeBack;
    // (the games room builds its own back wall, with its doorway)
    const gx1 = BACKROOMS[0].x1;
    wallPiece(gx1, STAIR_BAY.x0); wallPiece(STAIR_BAY.x1, d0); wallPiece(d1, c.x1);
    // The stair bay: the wall steps back round the foot of the stairs. Same floor, paper and dado as the corridor, a rug where people
    // stand to choose up or down, a warm strip over it; the signs and the glowing pad are the stairs' own.
    { const { x0, x1, z1 } = STAIR_BAY, z0 = wallZ, bw = x1 - x0, bd = z1 - z0, bx = (x0 + x1) / 2, bz = (z0 + z1) / 2;
      b.box('#82777f', bw, 0.04, bd + 0.05, bx, -0.02, bz - 0.025); b.box('#5e5964', bw + 0.2, 0.08, bd, bx, H + 0.04, bz);
      for (const x of [x0 - 0.05, x1 + 0.05]) { b.box('#8f8399', 0.1, H, bd, x, H / 2, bz); b.box('#675d72', 0.02, 1.1, bd, x + (x < bx ? 0.06 : -0.06), 0.55, bz); }
      b.box('#8f8399', bw + 0.2, H, 0.1, bx, H / 2, z1 + 0.05); b.box('#675d72', bw, 1.1, 0.02, bx, 0.55, z1 - 0.01);
      for (const x of [x0 + 0.06, x1 - 0.06]) b.box(BRASS, 0.03, 0.04, bd, x, 1.12, bz);
      b.box(BRASS, bw, 0.04, 0.03, bx, 1.12, z1 - 0.03);
      b.box('#4a3550', bw - 0.6, 0.012, bd - 0.35, bx, 0.006, bz + 0.12);
      b.box('#ffd9a0', 1.6, 0.04, 0.14, bx, H - 0.03, bz, true); }
    for (const [a, e] of [[d0, d1]]) { b.box('#8f8399', e - a, H - 2.2, 0.1, (a + e) / 2, (H + 2.2) / 2, wallZ - 0.05); for (const x of [a, e]) b.box('#8b6a48', 0.07, 2.2, 0.14, x, 1.1, wallZ - 0.05); }
    // Crates and a cable drum along the south wall, so the corridor is not an empty tube.
    for (const [x, w] of [[-10.2, 0.7], [-3.5, 0.9], [2.6, 0.6], [7.8, 0.8]] as const) { b.box('#6b4a30', w, 0.5, 0.5, x, 0.25, c.z0 + 0.35); b.box('#7a5638', w - 0.1, 0.4, 0.44, x + 0.03, 0.7, c.z0 + 0.36); }
    // The corridor dressed like the passage: a runner, brass rails over the dado, cornices, wall lamps and small frames, so it reads as a hallway and not a tube.
    b.box('#4a3550', L - 2, 0.012, 1.0, cx, 0.006, cz); b.box('#c9a05a', L - 2, 0.014, 0.04, cx, 0.007, cz - 0.52); b.box('#c9a05a', L - 2, 0.014, 0.04, cx, 0.007, cz + 0.52);
    for (const [a, e] of [[c.x0, d0x - 0.1], [d1x + 0.1, c.x1]]) { b.box(BRASS, e - a, 0.04, 0.03, (a + e) / 2, 1.12, c.z0 + 0.04); b.box('#4a4452', e - a, 0.07, 0.04, (a + e) / 2, 0.035, c.z0 + 0.04); }
    b.box('#5e5964', L, 0.09, 0.09, cx, H - 0.045, c.z0 + 0.05); b.box('#5e5964', L, 0.09, 0.09, cx, H - 0.045, c.z1 - 0.05);
    for (const x of [-11, -8, -5, 5, 8, 11]) sconce(b, 'x', x, 1.75, c.z0 + 0.02, 1);
    for (const x of [-11.5, -8.5, -5.5, 4.5, 7.5, 10.5]) { b.box(BRASS, 0.5, 0.4, 0.04, x, 1.55, c.z1 - 0.05); b.box('#d8c9a8', 0.42, 0.32, 0.02, x, 1.55, c.z1 - 0.08); b.box('#6f8f76', 0.34, 0.1, 0.02, x, 1.46, c.z1 - 0.085); b.box('#9fb7c9', 0.34, 0.16, 0.02, x, 1.62, c.z1 - 0.085); }
    // The lounge: carpet, panelled walls, a strip light, and a pass-through in the wall to the passage.
    const w = l.x1 - l.x0, d = l.z1 - l.z0, mx = (l.x0 + l.x1) / 2, mz = (l.z0 + l.z1) / 2, [p0, p1] = LOOP.passageSide;
    b.box('#5b3a56', w, 0.04, d, mx, -0.02, mz); b.box('#3a2639', w - 0.8, 0.012, d - 0.8, mx, 0.005, mz); b.box('#2a2030', w, 0.08, d, mx, l.h + 0.04, mz);
    b.box('#6a4a66', 0.1, l.h, d, l.x1 - 0.05, l.h / 2, mz); b.box('#6a4a66', w, l.h, 0.1, mx, l.h / 2, l.z1 - 0.05 + 0.1);
    // West wall of the lounge: north of z = -9.4 it is the passage's east wall (built by its shell, with the pass-through); the rest is ours.
    b.box('#6a4a66', 0.1, l.h, -9.4 - l.z0, l.x0 + 0.05, l.h / 2, (l.z0 - 9.4) / 2);
    for (const z of [p0, p1]) b.box('#8b6a48', 0.14, 2.15, 0.07, l.x0 + 0.05, 1.075, z);
    for (const [a, e] of [[l.x0, d0], [d1, l.x1]]) b.box('#6a4a66', e - a, l.h, 0.1, (a + e) / 2, l.h / 2, l.z0 - 0.05 + 0.0);
    for (const x of [8.4, 9.6, 10.8]) b.box('#ffd9a0', 0.7, 0.04, 0.7, x, l.h - 0.03, -8.4, true);
    for (const z of [-11.8, -9.6, -7.2]) b.box('#c9a05a', 0.03, 0.03, 1.2, l.x1 - 0.12, 1.5, z, true);
    // Dressed like the passage: striped paper over a walnut dado, brass rails, cove light, wall lamps and a gold-edged rug.
    const top = l.h - 0.1, [g0, g1] = LOOP.loungeBack;
    stripes(b, 'z', l.x1 - 0.1, -1, l.z0, l.z1, 1.22, top, '#6a4a66', '#7d5a78'); stripes(b, 'x', l.z0, 1, l.x0 + 0.1, l.x1 - 0.1, 1.22, top, '#6a4a66', '#7d5a78', [g0, g1]); stripes(b, 'x', l.z1, -1, l.x0 + 0.1, l.x1 - 0.1, 1.22, top, '#6a4a66', '#7d5a78');
    b.box(WALNUT, 0.04, 1.1, l.z1 - l.z0, l.x1 - 0.12, 0.55, mz); b.box(BRASS, 0.05, 0.04, l.z1 - l.z0, l.x1 - 0.12, 1.12, mz); b.box(BRASS, 0.05, 0.05, l.z1 - l.z0, l.x1 - 0.12, l.h - 0.08, mz);
    for (const [a, e] of [[l.x0 + 0.1, g0], [g1, l.x1 - 0.1]]) { b.box(WALNUT, e - a, 1.1, 0.04, (a + e) / 2, 0.55, l.z0 + 0.02); b.box(BRASS, e - a, 0.04, 0.05, (a + e) / 2, 1.12, l.z0 + 0.025); }
    b.box(WALNUT, w - 0.2, 1.1, 0.04, mx, 0.55, l.z1 - 0.02); b.box(BRASS, w - 0.2, 0.04, 0.05, mx, 1.12, l.z1 - 0.025);
    for (const k of [-1, 1]) b.box(GLOW, w - 0.6, 0.03, 0.1, mx, l.h - 0.04, mz + k * (d / 2 - 0.25), true);
    for (const z of [-11.3, -9.3, -6.4]) sconce(b, 'z', l.x1 - 0.1, 2.0, z, -1);
    for (const x of [7.9, 11.3]) sconce(b, 'x', x, 2.0, l.z0, 1);
    b.model('framed-art', l.x1 - 0.14, 1.85, -8.4, -Math.PI / 2); b.model('framed-art', 7.5, 1.85, l.z1 - 0.06, Math.PI); b.model('framed-art', 11.7, 1.85, l.z1 - 0.06, Math.PI);
    for (const [x, z, w2, d2] of [[mx, -9.0 - 1.7, w - 1.4, 0.05], [mx, -9.0 + 1.7, w - 1.4, 0.05]] as const) b.box(BRASS, w2, 0.008, d2, x, 0.012, z);
    for (const p of LOUNGE_PROPS) { b.model(p.model, p.x, p.y ?? 0, p.z, p.yaw, p.tint); if (p.model === 'grand-piano') pianoBench(b, p); }
    // The security room's door beside the staff door, past the lounge.
    b.build(this.root, false);
    const staff = staffDoor(pack, solidMaterial); staff.position.set(c.x1 - 0.06, 0, STAFF_DOOR.z); staff.rotation.y = -Math.PI / 2; this.root.add(staff);
    const guard = securityDoor(pack); guard.position.set(SECURITY_DOOR.x, 0, c.z0 + 0.06); this.root.add(guard);
    this.tv = tvSet(pack); this.tv.root.position.set(TV.x, 0, TV.z); this.root.add(this.tv.root);
  }
}
