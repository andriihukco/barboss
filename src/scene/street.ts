import { signalAt, type Signal } from '../game/lights';
import { serverNow } from '../net/clock';
import { Crossing } from './crossing';
import * as THREE from 'three';
import { BUS_BOARDS, ATM_X, START_OUT, TREES_NEAR, CAT_HOLE_POS, DOOR_X, HALF_D, MAX_STAGE, PARK_LAMPS, PARK_PATCH, FAR, PARK_TREES, PARK_WEST, ROAD, PHARMACY_X, PILLAR, PROPS, RIGHT, WALL_H, ZOO, leftEdge, windowsOf } from '../game/layout';
import type { Pack } from '../models/pack';
import { Builder, streetMaterial } from './build';
import { THEME } from '../game/theme';
import { Snowfall, drifts, lightString, snowman, wreath } from './christmas';
import { Door } from './door';
import { lowPolyProp } from './street-props';
import type { Sim } from './Sim';
import { neonSign, sign } from './textures';
import { Traffic } from './traffic';
import { StopBoards } from './busstop';

/** Middle of the big sign. */
const SIGN_X = 1.9;
const GREEN = '#2f5d50', BRICK = '#97573a', STONE = '#d9cbb0', FRONT = HALF_D + 0.2;
/** Houses stand on both sides and close the street at its ends, so there is always something to see. */
export class Street {
  readonly root = new THREE.Group();
  private doors: Door[];
  readonly traffic: Traffic;
  readonly crossing: Crossing;
  /** The colours of the lights right now. */
  signal: Signal = signalAt(0);
  private snow: Snowfall | null = null;
  private boards: StopBoards;

  constructor(pack: Pack) {
    const b = new Builder(pack, streetMaterial), L = leftEdge(MAX_STAGE);
    // Ground. Under snow in winter: white pavements and park, a grey packed road.
    const X = THEME.christmas, pick = (plain: string, snow: string) => (X ? snow : plain);
    b.box(pick('#a49c90', '#e9eef2'), 150, 0.2, 3.2, 0, -0.1, 6.7); b.box(pick('#c4bcae', '#f8fafc'), 150, 0.24, 0.2, 0, -0.1, 8.35); b.box(pick('#55565a', '#8b9099'), 150, 0.2, 6.2 + FAR, 0, -0.2, ROAD.mid);
    b.box(pick('#c4bcae', '#f8fafc'), 150, 0.24, 0.2, 0, -0.1, 14.65 + FAR); b.box(pick('#a49c90', '#e9eef2'), 150, 0.2, 10, 0, -0.1, 19.7 + FAR); b.box(pick('#8d867b', '#dfe5ea'), 150, 0.2, 14, 0, -0.11, -2.1);
    for (let x = -60; x < 60; x += 3) b.box(pick('#d8d2c2', '#c9ced6'), 1.4, 0.02, 0.12, x, -0.095, ROAD.mid);
    for (let x = -32; x < 30; x += 1) b.box(pick('#958d81', '#d3dbe2'), 0.03, 0.01, 3, x, 0.003, 6.7);
    // The park across the road: a patch of grass (or snow), and the cat's hole in it.
    b.box(pick('#5f8f4c', '#f6f9fb'), PARK_PATCH.w, 0.04, PARK_PATCH.d, PARK_PATCH.x, 0.02, PARK_PATCH.z);
    b.box(pick('#cfc6b2', '#e1e7ed'), 1.3, 0.05, PARK_PATCH.d, PARK_PATCH.x, 0.025, PARK_PATCH.z); b.box(pick('#cfc6b2', '#e1e7ed'), PARK_PATCH.w, 0.05, 1.1, PARK_PATCH.x, 0.025, 19.5 + FAR);
    // The lawn runs on to the far bus stop; a path leads from the stop into the park.
    b.box(pick('#5f8f4c', '#f6f9fb'), PARK_WEST.w, 0.04, PARK_WEST.d, PARK_WEST.x, 0.02, PARK_WEST.z);
    b.box(pick('#cfc6b2', '#e1e7ed'), 1.3, 0.05, PARK_WEST.d, 1.2, 0.025, PARK_WEST.z); b.box(pick('#cfc6b2', '#e1e7ed'), PARK_WEST.w, 0.05, 1.1, PARK_WEST.x, 0.025, 19.5 + FAR);
    // The near stop is the shelter itself (it has its own sign), so only the far side gets a post with a name plate, above its timetable board.
    for (const [x, z, yaw] of [[BUS_BOARDS[1].x - 0.95, BUS_BOARDS[1].z, Math.PI]] as const) {
      b.box('#3a3d42', 0.08, 2.6, 0.08, x, 1.3, z); b.box('#1d5fa8', 1.6, 0.36, 0.04, x, 2.55, z);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5 * 0.1875), new THREE.MeshBasicMaterial({ map: sign('Автобус', '#ffffff'), transparent: true }));
      plate.position.set(x, 2.55, z + (yaw ? -0.03 : 0.03)); plate.rotation.y = yaw; this.root.add(plate);
    }
    // The cat's burrow: a low faceted mound of earth (snow in winter) with a dark opening towards the road, where the cat comes and goes.
    { const { x, z } = CAT_HOLE_POS;
      b.add(new THREE.DodecahedronGeometry(0.4, 0).scale(1.25, 0.55, 1.05).translate(x, 0.08, z + 0.2), pick('#6b4f36', '#eef2f6'));
      b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 7, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 0.02, z - 0.16), '#1c1a18');
      for (const [dx, dz, r] of [[-0.42, -0.05, 0.07], [0.4, 0.1, 0.06], [0.3, -0.22, 0.045]] as const) b.add(new THREE.DodecahedronGeometry(r, 0).translate(x + dx, r * 0.5, z + dz), '#8d8a84'); }
    if (X) {
      snowman(b, 6.4, 24.1 + FAR); snowman(b, 11.1, 24.1 + FAR);
      // Drifts: along both kerbs and the foot of the bar's wall far from the door, plus big ones in the park's corners and at the street's ends.
      // The kerb in front of the door stays clear: the hero is dressed standing there and a drift would cover the shoes.
      drifts(b, [8.0, 15.0 + FAR], -58, 58, [[4.7, 24.0 + FAR], [12.9, 24.0 + FAR], [3.4, 17.0 + FAR], [14.1, 17.0 + FAR]], [START_OUT.x - 5, START_OUT.x + 5, START_OUT.z - 1, START_OUT.z + 1.6]);
      drifts(b, [5.45], -58, -30, []); drifts(b, [5.45], 14, 58, []);
    }
    // The bar's front: stone base, windows, red door.
    const wins = Array.from({ length: MAX_STAGE + 1 }, (_, s) => windowsOf(s)).flat().sort((p, q) => p[0] - q[0]), T = 0.2, z = HALF_D + 0.1;
    const span = (a: number, e: number, y0: number, y1: number, c = GREEN, d = T) => b.box(c, e - a, y1 - y0, d, (a + e) / 2, (y0 + y1) / 2, z);
    span(L, DOOR_X - 0.6, 0, 0.95); span(DOOR_X + 0.6, RIGHT + 0.2, 0, WALL_H); span(L, DOOR_X + 0.6, 2.85, WALL_H); span(DOOR_X - 0.6, DOOR_X + 0.6, 2.35, 2.85);
    let from = L;
    for (const [a, e] of [...wins, [DOOR_X - 0.6, 0] as [number, number]]) { span(from, a, 0.95, 2.85); from = e; }
    const glass = new THREE.MeshBasicMaterial({ color: '#a9c4cc', transparent: true, opacity: 0.13, depthWrite: false });
    for (const [a, e] of wins) {
      const w = e - a, c = (a + e) / 2;
      b.box(STONE, w + 0.2, 0.08, 0.36, c, 0.93, z + 0.04); b.box('#5a3a26', w, 0.06, 0.1, c, 0.98, z); b.box('#5a3a26', w, 0.06, 0.1, c, 2.82, z); b.box('#5a3a26', w, 0.05, 0.08, c, 2.3, z);
      for (let i = 0; i <= 3; i++) b.box('#5a3a26', 0.06, 1.9, 0.1, a + (w * i) / 3, 1.9, z);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.9), glass); g.position.set(c, 1.9, z + 0.03); this.root.add(g);
      // Striped awning.
      for (let i = 0, n = Math.round(w / 0.4); i < n; i++) b.add(new THREE.BoxGeometry(w / n, 0.03, 1.05).rotateX(0.5).translate(a + ((i + 0.5) * w) / n, 3.02, FRONT + 0.45), i % 2 ? '#f0e6d2' : '#a03448');
      if (X) b.add(new THREE.BoxGeometry(w, 0.07, 1.0).rotateX(0.5).translate(c, 3.075, FRONT + 0.44), '#f8fafc');
    }
    for (const e of [DOOR_X]) { b.box(GREEN, 0.14, 2.4, 0.3, e - 0.67, 1.2, z); b.box(GREEN, 0.14, 2.4, 0.3, e + 0.67, 1.2, z); }
    // A stone step in each doorway, and a brass sill.
    for (const e of [DOOR_X]) { b.box(STONE, 1.5, 0.05, 0.5, e, 0.025, FRONT + 0.15); b.box('#c79a4e', 1.2, 0.02, 0.1, e, 0.06, z); }
    // Upper floors of the bar's own house.
    const W = RIGHT + 0.2 - L, C = (L + RIGHT + 0.2) / 2;
    if (X) {
      b.box('#f8fafc', W + 0.3, 0.14, 10.6, C, WALL_H + 6.85, 0.1);
      lightString(b, [L + 0.3, 3.45, FRONT + 0.2], [RIGHT, 3.45, FRONT + 0.2], 3.2, 0.18); lightString(b, [L + 0.3, WALL_H + 0.5, FRONT + 0.2], [RIGHT, WALL_H + 0.5, FRONT + 0.2], 2.4, 0.15);
      wreath(b, DOOR_X, 2.9, z + 0.2);
    }
    b.box('#244a40', W, 0.12, 0.3, C, WALL_H + 0.02, FRONT); b.box(BRICK, W, 6.4, 10.2, C, WALL_H + 3.32, 0.1); b.box(STONE, W + 0.3, 0.35, 10.6, C, WALL_H + 6.6, 0.1);
    for (let f = 0; f < 2; f++) for (let x = L + 1.4; x < RIGHT; x += 2.2) {
      if (!f && Math.abs(x - SIGN_X) < 3.9) continue; // the big sign hangs here
      const lit = Math.abs(Math.sin(x * 3.7 + f * 9)) < 0.45, y = WALL_H + 1.75 + f * 3.1;
      b.box(STONE, 1.2, 1.9, 0.08, x, y, FRONT + 0.02); b.box(lit ? '#ffcf85' : '#33445a', 0.96, 1.66, 0.04, x, y, FRONT + 0.06, true); b.box(STONE, 0.06, 1.66, 0.05, x, y, FRONT + 0.07); b.box(STONE, 1.36, 0.1, 0.26, x, y - 0.98, FRONT + 0.1);
    }
    for (const p of PROPS) if (p.z > HALF_D && !lowPolyProp(b, p.model, p.x, p.z, p.yaw)) b.model(p.model, p.x, 0, p.z, p.yaw);
    // Pharmacy next door: a green cross towards the street and one towards people walking by.
    const GLOW = '#35d873', cross = (x: number, y: number, z: number, w: number, d: number) => { b.box(GLOW, w * 3 || d, 0.2, w ? d : 0.6, x, y, z, true); b.box(GLOW, w || d, 0.6, w ? d : 0.2, x, y, z, true); };
    b.box('#1c5238', 4.4, 0.72, 0.08, PHARMACY_X, 3.48, FRONT + 0.02); cross(PHARMACY_X - 1.6, 3.48, FRONT + 0.08, 0.2, 0.06); cross(PHARMACY_X - 2.8, 3.48, FRONT + 0.4, 0, 0.08);
    // The pharmacy is a real shop behind its window: floor, walls, shelves, a counter and lamps. The door stays shut, nobody goes in.
    {
      const X0 = RIGHT + 0.25, X1 = X0 + 6.02, wx0 = PHARMACY_X - 1.86, wx1 = PHARMACY_X + 1.54, wc = (wx0 + wx1) / 2, ww = wx1 - wx0, trim = '#39734f', zf = HALF_D + 0.1;
      const seg = (c: string, a: number, e: number, y0: number, y1: number) => b.box(c, e - a, y1 - y0, T, (a + e) / 2, (y0 + y1) / 2, zf);
      const doorX = X1 - 0.72, doorW = 1.2, doorL = doorX - doorW / 2, doorR = doorX + doorW / 2;
      const facade = '#d7e5d7';
      seg(facade, X0, wx0, 0, WALL_H); seg(facade, wx1, doorL, 0, WALL_H); seg(facade, doorL, doorR, 2.4, WALL_H); seg(facade, doorR, X1, 0, WALL_H);
      seg(facade, wx0, wx1, 0, 0.95); seg(facade, wx0, wx1, 2.85, WALL_H);
      b.box(STONE, ww + 0.2, 0.08, 0.36, wc, 0.93, zf + 0.04); b.box(trim, ww, 0.06, 0.1, wc, 0.98, zf); b.box(trim, ww, 0.06, 0.1, wc, 2.82, zf);
      for (let i = 0; i <= 2; i++) b.box(trim, 0.06, 1.9, 0.1, wx0 + (ww * i) / 2, 1.9, zf);
      // The closed entrance is decorative; the street navigation wall keeps people outside.
      for (const x of [doorL, doorR]) b.box(STONE, 0.12, 2.5, 0.18, x, 1.25, zf + 0.1);
      b.box(STONE, doorW + 0.12, 0.12, 0.18, doorX, 2.42, zf + 0.1);
      // A steel-framed glass door in the right bay. It stays shut.
      const glassDoor = new Door(pack, doorX, 'glass'); this.root.add(glassDoor.root);
      b.box(STONE, 1.35, 0.08, 0.48, doorX, 0.04, zf + 0.28);
      for (let i = 0, n = Math.round(ww / 0.4); i < n; i++) b.add(new THREE.BoxGeometry(ww / n, 0.03, 1.05).rotateX(0.5).translate(wx0 + ((i + 0.5) * ww) / n, 3.02, FRONT + 0.45), i % 2 ? '#ecf5e9' : '#49a66b');
      // The rooms behind the glass.
      const rz0 = 0.9, rd = HALF_D - rz0, rc = (HALF_D + rz0) / 2;
      b.box('#d9c9a5', X1 - X0, 0.1, rd, (X0 + X1) / 2, 0.02, rc); b.box('#f3ead6', X1 - X0, WALL_H, 0.1, (X0 + X1) / 2, WALL_H / 2, rz0);
      b.box('#e7dcc4', 0.1, WALL_H, rd, X0, WALL_H / 2, rc); b.box('#e7dcc4', 0.1, WALL_H, rd, X1, WALL_H / 2, rc); b.box('#fbf6e9', X1 - X0, 0.1, rd, (X0 + X1) / 2, WALL_H - 0.05, rc);
      b.box('#ffe9a8', 2.6, 0.05, 0.5, wc - 0.2, WALL_H - 0.12, 3.1, true); b.box('#ffe9a8', 2.6, 0.05, 0.5, wc - 0.2, WALL_H - 0.12, 4.4, true);
      b.box('#d7efe0', X1 - X0 - 0.3, 0.5, 0.04, (X0 + X1) / 2, 2.55, rz0 + 0.07, true);
      b.box('#2f9a5a', 0.12, 0.5, 0.04, wc + 0.6, 2.55, rz0 + 0.1, true); b.box('#2f9a5a', 0.5, 0.12, 0.04, wc + 0.6, 2.55, rz0 + 0.1, true);
      b.model('pharmacy-counter', wc - 0.2, 0, 2.3, 0);
      for (const [k, x, z] of [['medicine-cabinet', 9.45, 2.9], ['shelf-unit', 9.45, 4.0], ['medicine-cabinet', 11.75, 2.9], ['shelf-unit', 11.75, 4.0]] as const) b.model(k, x, 0, z);
      // Boxed medicines stand behind the glass, clearly visible from the street.
      for (const x of [9.45, 11.75]) {
        for (const y of [1.25, 2.0]) {
          b.box('#dce8d8', 0.94, 0.045, 0.38, x, y - 0.1, 4.45);
          for (let i = 0; i < 4; i++) {
            const px = x - 0.34 + i * 0.22, color = ['#f5f0dc', '#e7f2ef', '#f4e3d3', '#e4ebd6'][i];
            b.box(color, 0.17, 0.27, 0.15, px, y + 0.06, 4.35);
            b.box(i % 2 ? '#42a66a' : '#4a91b8', 0.14, 0.045, 0.015, px, y + 0.12, 4.27);
          }
        }
      }
      b.model('weighing-scale', 8.6, 0, 4.5, 0.6);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.9), glass); pane.position.set(wc, 1.9, zf + 0.03); this.root.add(pane);
      // The floors above, like the bar's house.
      b.box('#244a40', X1 - X0, 0.12, 0.3, (X0 + X1) / 2, WALL_H + 0.02, FRONT); b.box(BRICK, X1 - X0, 6.4, 10.2, (X0 + X1) / 2, WALL_H + 3.32, 0.1); b.box(STONE, X1 - X0 + 0.3, 0.35, 10.6, (X0 + X1) / 2, WALL_H + 6.6, 0.1);
      for (let f = 0; f < 2; f++) for (let x = X0 + 1.1; x < X1; x += 2.2) {
        const y = WALL_H + 1.75 + f * 3.1;
        b.box(STONE, 1.2, 1.9, 0.08, x, y, FRONT + 0.02); b.box(f ? '#ffcf85' : '#33445a', 0.96, 1.66, 0.04, x, y, FRONT + 0.06, true); b.box(STONE, 0.06, 1.66, 0.05, x, y, FRONT + 0.07); b.box(STONE, 1.36, 0.1, 0.26, x, y - 0.98, FRONT + 0.1);
      }
    }
    // The zoo shop behind the park, in the pharmacy's style but turned the other way: its front looks at the park, the street is at lower z.
    {
      const C = ZOO.x, X0 = C - ZOO.w / 2, X1 = C + ZOO.w / 2, ZF = ZOO.z, zw = ZF + T / 2, wall = '#3b6f86', board = '#e8903a', wood = '#6b4a30';
      const wins: [number, number][] = [[X0 + 0.5, C - 1.3], [C + 1.3, X1 - 0.5]], door: [number, number] = [C - 0.6, C + 0.6];
      const seg = (c: string, a: number, e: number, y0: number, y1: number) => b.box(c, e - a, y1 - y0, T, (a + e) / 2, (y0 + y1) / 2, zw);
      const edges = [X0, ...wins.flat(), ...door, X1].sort((p, q) => p - q);
      for (let i = 0; i < edges.length - 1; i++) {
        const a = edges[i], e = edges[i + 1], m = (a + e) / 2, win = wins.some(([w0, w1]) => m > w0 && m < w1), gate = m > door[0] && m < door[1];
        if (win) { seg(wall, a, e, 0, 0.95); seg(wall, a, e, 2.85, WALL_H); } else if (gate) seg(wall, a, e, 2.35, WALL_H); else seg(wall, a, e, 0, WALL_H);
      }
      for (const [a, e] of wins) {
        const w = e - a, c = (a + e) / 2;
        b.box(STONE, w + 0.2, 0.08, 0.36, c, 0.93, ZF - 0.04); b.box(wood, w, 0.06, 0.1, c, 0.98, zw); b.box(wood, w, 0.06, 0.1, c, 2.82, zw);
        for (let i = 0; i <= 2; i++) b.box(wood, 0.06, 1.9, 0.1, a + (w * i) / 2, 1.9, zw);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.9), glass); pane.position.set(c, 1.9, ZF + 0.07); pane.rotation.y = Math.PI; this.root.add(pane);
      }
      // The door: frame, leaf with a glass panel, a handle and a step.
      b.box(wood, 0.1, 2.4, 0.2, door[0] - 0.05, 1.2, zw); b.box(wood, 0.1, 2.4, 0.2, door[1] + 0.05, 1.2, zw); b.box(wood, 1.3, 0.1, 0.2, C, 2.4, zw);
      b.box('#8a5a34', 1.1, 2.3, 0.06, C, 1.15, zw + 0.05); b.box('#bfe0e6', 0.7, 0.9, 0.02, C, 1.6, zw - 0.0, true); b.box('#d9b45a', 0.05, 0.2, 0.05, C + 0.4, 1.05, zw - 0.04); b.box(STONE, 1.5, 0.08, 0.5, C, 0.04, ZF - 0.25);
      // Awning over the pavement, and the sign above it.
      for (const [a, e] of [[X0 + 0.2, X1 - 0.2]] as const) for (let i = 0, n = Math.round((e - a) / 0.4); i < n; i++) b.add(new THREE.BoxGeometry((e - a) / n, 0.03, 1.05).rotateX(-0.5).translate(a + ((i + 0.5) * (e - a)) / n, 3.02, ZF - 0.45), i % 2 ? '#f0e6d2' : '#e8903a');
      b.box(board, 4.4, 0.72, 0.08, C, 3.48, ZF - 0.02);
      // The rooms behind the glass: floor, walls, lamps, a counter, shelves and a fish tank.
      const rz1 = ZF + 4.6, rd = rz1 - ZF, rc = (ZF + rz1) / 2;
      b.box('#c9b58c', X1 - X0, 0.1, rd, C, 0.02, rc); b.box('#f3ead6', X1 - X0, WALL_H, 0.1, C, WALL_H / 2, rz1);
      b.box('#e7dcc4', 0.1, WALL_H, rd, X0, WALL_H / 2, rc); b.box('#e7dcc4', 0.1, WALL_H, rd, X1, WALL_H / 2, rc); b.box('#fbf6e9', X1 - X0, 0.1, rd, C, WALL_H - 0.05, rc);
      b.box('#ffe9a8', 2.6, 0.05, 0.5, C, WALL_H - 0.12, ZF + 1.5, true); b.box('#ffe9a8', 2.6, 0.05, 0.5, C, WALL_H - 0.12, ZF + 3.1, true);
      b.box('#cfe6ee', X1 - X0 - 0.3, 0.5, 0.04, C, 2.55, rz1 - 0.07, true);
      b.model('pharmacy-counter', C, 0, ZF + 3.2, Math.PI);
      for (const [k, x, z, yaw] of [['shelf-unit', X0 + 0.35, ZF + 1.4, Math.PI / 2], ['shelf-unit', X0 + 0.35, ZF + 2.5, Math.PI / 2], ['back-shelf', X1 - 0.35, ZF + 1.6, -Math.PI / 2], ['back-shelf', X1 - 0.35, ZF + 3.0, -Math.PI / 2], ['office-aquarium', C - 2.1, ZF + 4.2, Math.PI], ['floor-planter', X1 - 0.8, ZF + 4.1, Math.PI]] as const) b.model(k, x, 0, z, yaw);
      // The floors above, like the pharmacy's.
      b.box('#244a40', X1 - X0, 0.12, 0.3, C, WALL_H + 0.02, ZF); b.box(BRICK, X1 - X0, 6.4, 10.2, C, WALL_H + 3.32, ZF + 5.1); b.box(STONE, X1 - X0 + 0.3, 0.35, 10.6, C, WALL_H + 6.6, ZF + 5.1);
      for (let f = 0; f < 2; f++) for (let x = X0 + 1.1; x < X1; x += 2.2) {
        const y = WALL_H + 1.75 + f * 3.1;
        b.box(STONE, 1.2, 1.9, 0.08, x, y, ZF - 0.02); b.box(f ? '#ffcf85' : '#33445a', 0.96, 1.66, 0.04, x, y, ZF - 0.06, true); b.box(STONE, 0.06, 1.66, 0.05, x, y, ZF - 0.07); b.box(STONE, 1.36, 0.1, 0.26, x, y - 0.98, ZF - 0.1);
      }
    }
    // Cash machine.
    b.box('#17803f', 0.8, 1.75, 0.45, ATM_X, 0.875, FRONT + 0.25); b.box('#0c5a2b', 0.8, 0.26, 0.47, ATM_X, 1.62, FRONT + 0.25); b.box('#f6c431', 0.8, 0.03, 0.47, ATM_X, 1.485, FRONT + 0.25); b.box('#e4f1e8', 0.66, 0.75, 0.04, ATM_X, 1.1, FRONT + 0.48); b.box('#a6f0bd', 0.46, 0.3, 0.03, ATM_X, 1.28, FRONT + 0.5, true);
    b.box('#3a3d42', 0.42, 0.04, 0.16, ATM_X, 1.02, FRONT + 0.54); b.box('#1d1c20', 0.3, 0.03, 0.02, ATM_X, 0.85, FRONT + 0.505);
    b.build(this.root);

    // Neighbours and the houses across the road. The pharmacy stands level with the bar, its awning over the pavement.
    const n = new Builder(pack, streetMaterial), a = pack.head.assets, front = (k: string) => a[k].min[2] + a[k].size[2];
    const tints: Record<string, string>[] = [{}, { wall1: '#c9a227', wall2: '#bd9624' }, { wall1: '#b8a58a', wall2: '#ad9a80' }, { wall1: '#7f8f86', wall2: '#76867d' }];
    const row = (from: number, to: number, zf: number, yaw: number, skip = (_: number) => false) => { let i = 0; for (let x = from; x < to; x += 6.02) { if (skip(x + 3)) { i++; continue; } if (from > 0 && !i) { i++; continue; } const k = i % 3 === (from > 0 ? 0 : 1) ? 'shopfront-building' : 'apartment-building'; n.model(k, x + 3, 0, zf - Math.cos(yaw) * front(k) + (from > 0 && !i ? 1.5 : 0), yaw, tints[(i * 3 + (yaw ? 1 : 0)) % 4], true); i++; } };
    row(RIGHT + 0.25, 43, FRONT, 0); row(L - 36.2, L - 0.5, FRONT, 0); row(-64, 43, 17.8 + FAR, Math.PI, (cx) => cx > -6 && cx < 14); row(-6.3, 18, 24.8 + FAR, Math.PI, (cx) => Math.abs(cx - ZOO.x) < 1);
    const leaves: Record<string, string> = X ? { leafA: '#f1f6fa', leafB: '#d8e3ec' } : {};
    for (const [x, z] of PARK_TREES) n.model('street-tree', x, 0, z, x * 3 + z, leaves);
    for (const [x, z] of PARK_LAMPS) n.model('street-lamp', x, 0, z);
    for (const [x, yaw] of [[44, -Math.PI / 2], [-65, Math.PI / 2]] as const) for (const dz of [6, 12, 18, 24]) n.model('apartment-building', x + Math.sin(yaw) * -front('apartment-building'), 0, dz, yaw, {}, true);
    for (const x of TREES_NEAR) n.model('street-tree', x, 0, 7.75, x, leaves); for (const x of [-14, -1, 13]) n.model('street-tree', x, 0, 15.5 + FAR, x * 2, leaves);
    for (const x of [-17, -4.4, 8, 19]) n.model('street-lamp', x, 0, 8.1);
    // Keep the street open across from the bar; the cafe seating remains.
    n.model('info-pillar', PILLAR[0], 0, PILLAR[1]);
    for (const x of [-11.8, 13.2]) { n.model('cafe-parasol', x, 0, 15.9 + FAR); n.model('bistro-table', x + 0.7, 0, 15.9 + FAR); for (const d of [-1, 1]) n.model('bistro-chair', x + 0.7, 0, 15.9 + FAR + d * 0.65, d > 0 ? Math.PI : 0); }
    n.build(this.root, false);

    const name = neonSign('name', 6.4); name.position.set(SIGN_X, WALL_H + 1.15, FRONT + 0.12); this.root.add(name);
    // The small "BB" hangs on a bracket from the wall beside the door, side-on to the street like the pharmacy's cross, and reads from both directions.
    {
      const bx = DOOR_X + 1.6, by = 3.3, bz = FRONT + 0.55, brass = '#c79a4e', k = new Builder(pack, streetMaterial);
      k.box(brass, 0.07, 0.07, 0.95, bx, by + 0.42, FRONT + 0.5); k.box(brass, 0.04, 0.04, 0.5, bx, by + 0.4, bz - 0.2);
      k.box('#1d2a26', 0.09, 0.62, 0.9, bx, by, bz); k.box(brass, 0.11, 0.05, 0.96, bx, by + 0.33, bz); k.box(brass, 0.11, 0.05, 0.96, bx, by - 0.33, bz);
      for (const dz of [-0.36, 0.36]) k.rod(brass, [bx, by + 0.36, bz + dz], [bx, by + 0.42, bz + dz], 0.012);
      k.build(this.root, false);
      for (const side of [1, -1]) { const m = neonSign('mono', 0.78); m.position.set(bx + side * 0.052, by, bz); m.rotation.y = (side * Math.PI) / 2; this.root.add(m); }
    }
    // The name in the window, in the bar's own lettering: the logo, large, on the glass of the window left of the door.
    const left = wins.filter(([, e]) => e < DOOR_X - 0.6).at(-1);
    if (left) { const w = Math.min(2.2, left[1] - left[0] - 0.3), title = neonSign('name', w); title.position.set((left[0] + left[1]) / 2, 1.95, z + 0.07); this.root.add(title); }
    for (const [text, x, y, z, w] of [['Аптека', PHARMACY_X + 0.35, 3.48, FRONT + 0.07, 3.2], ['ПублічнийБанк', ATM_X, 1.62, FRONT + 0.49, 0.74]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.1875), new THREE.MeshBasicMaterial({ map: sign(text, '#ffffff'), transparent: true }));
      m.position.set(x, y, z); m.renderOrder = 2; this.root.add(m);
    }
    // The zoo's sign faces the park.
    const zoo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6 * 0.1875), new THREE.MeshBasicMaterial({ map: sign('Зоомагазин', '#ffffff'), transparent: true }));
    zoo.position.set(ZOO.x, 3.48, ZOO.z - 0.08); zoo.rotation.y = Math.PI; this.root.add(zoo);
    this.doors = [new Door(pack, DOOR_X, 'wood')]; for (const d of this.doors) this.root.add(d.root);
    this.traffic = new Traffic(pack, this.root);
    this.boards = new StopBoards(); this.root.add(this.boards.root);
    this.crossing = new Crossing(pack); this.root.add(this.crossing.root);
    if (X) { this.snow = new Snowfall(); this.root.add(this.snow.points); }
  }

  /** @returns true on the frame the door starts to open. */
  update(dt: number, people: Sim[], cam: THREE.Vector3): boolean {
    const now = serverNow();
    this.signal = signalAt(now);
    this.traffic.update(dt, cam, people[0].pos, this.signal, now);
    this.boards.update(now);
    this.crossing.update(dt, this.signal, people[0].pos, cam);
    this.snow?.update(dt, cam);
    for (const p of people) p.held = false;
    return this.doors.map((d) => d.update(dt, people)).some(Boolean);
  }
}
