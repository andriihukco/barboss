/** The two ways up and down on the ground floor: a straight run through the corridor's back wall, then a coil round a lit shaft (up) or a dark well (down).
 *  Built after the first screen, with the stairs' other decoration. */
import type { Pack } from '../models/pack';
import { Builder } from './build';
import { FLIGHTS, FLIGHT_WIDTH, FLOOR_HEIGHT, coilAxis, flightAt, flightLength, type Flight } from '../game/interior';
import { LOOP } from '../game/layout';
import { STAIRWELL } from '../game/floor-layout';
import type * as THREE from 'three';

export function groundStairs(pack: Pack, root: THREE.Group): void {
  const footB = new Builder(pack), c = LOOP.corridor, half = FLIGHT_WIDTH / 2, side = half + 0.1;
  const up = FLIGHTS.find((f) => f.floor === 'ground' && f.to === 'upper')!, down = FLIGHTS.find((f) => f.floor === 'ground' && f.to === 'basement')!;
  /** A box from its corners: easier to keep faces apart than centres and sizes. */
  const block = (b: Builder, color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, glow = false) => b.box(color, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, glow);
    // ---- the two ways on the ground floor wind round a shaft behind the wall: a straight run through the opening, then a coil ----
    const wallTop = c.z0 - 0.35, face = c.z0 + 0.05, behind = c.z0 - 0.1, RW = 1.62;
    /** The way's steps: solid blocks for the run, treads round a column for the coil; `rim` colours the outer end of each tread. */
    const coilSteps = (b: Builder, f: Flight, bottom: number, tread: readonly [string, string], rim: (i: number, n: number) => string, glowRim: boolean) => {
      const total = flightLength(f), n = Math.round(total / 0.5), len = total / n, ax = coilAxis(f)!, side = f.coil!.side, R = f.coil!.r;
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) * len, m = flightAt(f, s);
        if (s < f.run) { const z1 = f.foot - i * len; block(b, tread[i % 2], f.x - half, f.x + half, bottom, m.y, z1 - len, z1); continue; }
        const ux = -side * Math.cos(m.angle), uz = -Math.sin(m.angle), yaw = Math.atan2(-uz, ux), mid = 0.785;
        b.plank(tread[i % 2], 1.27, 0.1, len * 0.96, ax.x + ux * mid, m.y - 0.05, ax.z + uz * mid, yaw);
        b.plank(rim(i, n), 0.06, 0.04, len * 0.96, ax.x + ux * (R + 0.4), m.y + 0.005, ax.z + uz * (R + 0.4), yaw, glowRim);
      }
      const h = Math.abs(f.rise) + 0.6; b.cyl(tread[1], 0.06, 0.06, h, ax.x, bottom + h / 2, ax.z, 8);
    };
    /** A rail round the outside of the coil and along the run, with a post at every step. */
    const coilRails = (b: Builder, f: Flight, color: string) => {
      const total = flightLength(f), n = Math.round(total / 0.5), side = f.coil!.side, R = f.coil!.r + 0.38, ax = coilAxis(f)!;
      const at = (s: number): [number, number, number] => { const m = flightAt(f, s); if (s <= f.run) return [m.x + half - 0.02, m.y, m.z]; const ux = -side * Math.cos(m.angle), uz = -Math.sin(m.angle); return [ax.x + ux * R, m.y, ax.z + uz * R]; };
      let prev = at(0);
      for (let i = 1; i <= n; i++) {
        const q = at((i * total) / n);
        b.rod(color, [prev[0], prev[1] + 0.9, prev[2]], [q[0], q[1] + 0.9, q[2]], 0.02); b.rod(color, [q[0], q[1], q[2]], [q[0], q[1] + 0.9, q[2]], 0.014); prev = q;
      }
      // The run has a second rail on the other side.
      for (const k of [0, 1]) { const m0 = flightAt(f, k * f.run); b.rod(color, [f.x - half + 0.02, m0.y, m0.z], [f.x - half + 0.02, m0.y + 0.9, m0.z], 0.014); }
      const e = flightAt(f, f.run); b.rod(color, [f.x - half + 0.02, 0.9 + FLOOR_HEIGHT[f.floor], f.foot], [f.x - half + 0.02, e.y + 0.9, e.z], 0.02);
    };
    /** The round wall of a shaft: planks standing in a ring, open where the run comes in. */
    const shaft = (b: Builder, f: Flight, color: string, y0: number, y1: number, lamp: string | null) => {
      const ax = coilAxis(f)!, N = 14, w = 2 * RW * Math.tan(Math.PI / N) + 0.02;
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), x = ax.x + ux * RW, z = ax.z + uz * RW;
        if (uz > 0.6 && Math.abs(x - f.x) < 0.7) continue;
        b.plank(color, w, y1 - y0, 0.1, x, (y0 + y1) / 2, z, Math.atan2(ux, uz));
        if (lamp && i % 2 === 0) for (const y of [y0 + 1.2, (y0 + y1) / 2, y1 - 1]) b.plank(lamp, 0.14, 0.22, 0.03, ax.x + ux * (RW - 0.07), y, ax.z + uz * (RW - 0.07), Math.atan2(ux, uz), true);
      }
      b.box(color, 2 * RW, 0.1, 2 * RW, ax.x, y0 - 0.05, ax.z); b.box(color, 2 * RW, 0.1, 2 * RW, ax.x, y1 + 0.05, ax.z);
    };

    // ---- ground floor, up: warm wood, a cream shaft and a lit well round a column ----
    coilSteps(footB, up, -0.05, ['#d39a55', '#c0843f'], () => '#ffd98a', false);
    coilRails(footB, up, '#ffd27a');
    for (const x of [-1, 1]) block(footB, '#f2d9a6', up.x + x * side - 0.05, up.x + x * side + 0.05, 0, 2.7, wallTop, behind);
    shaft(footB, up, '#f2d9a6', 0, 4.4, '#fff3c4');
    // Round the opening: sunny paint, a gold frame with bulbs, a potted plant on each side.
    for (const x of [-1, 1]) {
      const near = up.x + x * (half + 0.05), far = up.x + x * (half + 0.42);
      block(footB, '#e8ad45', Math.min(near, far), Math.max(near, far), 0, 2.7, c.z0 + 0.04, face);
      block(footB, '#ffd27a', near - 0.035, near + 0.035, 0, 2.3, face, face + 0.04);
      for (let y = 0.25; y < 2.3; y += 0.3) block(footB, y % 0.6 < 0.3 ? '#fff6d8' : '#ffb65c', near - 0.03, near + 0.03, y, y + 0.06, face + 0.04, face + 0.09, true);
      const px = up.x + x * (half + 0.24);
      footB.cyl('#b5603c', 0.1, 0.075, 0.2, px, 0.1, c.z0 + 0.19, 8);
      for (const [dy, r, color] of [[0.3, 0.13, '#4f9a45'], [0.44, 0.1, '#6cbb52'], [0.55, 0.06, '#8fd36a']] as const) footB.cyl(color, 0, r, 0.18, px, dy, c.z0 + 0.19, 7);
      for (const [dx, dy] of [[-0.06, 0.4], [0.07, 0.34], [0.01, 0.52]]) block(footB, '#ffe066', px + dx - 0.02, px + dx + 0.02, dy, dy + 0.04, c.z0 + 0.27, c.z0 + 0.3, true);
    }
    block(footB, '#ffd27a', up.x - half - 0.08, up.x + half + 0.08, 2.3, 2.36, face, face + 0.04);

    // ---- ground floor, down: cold dark treads winding into a stone well, a faint cold edge on each, and a hanging lamp at the mouth ----
    const deep = -3.7, rim = -0.045, dnAx = coilAxis(down)!;
    coilSteps(footB, down, deep, ['#46414b', '#38343d'], (i, n) => ['#6d7a8a', '#5c6776', '#4c5562', '#3f4651', '#343a43', '#2b3037', '#24282e', '#1e2126'][Math.min(7, Math.floor((i / n) * 8))], true);
    coilRails(footB, down, '#57525e');
    for (const x of [-1, 1]) {
      block(footB, '#1f1d24', down.x + x * side - 0.05, down.x + x * side + 0.05, deep, rim, wallTop, down.foot);
      block(footB, '#19171d', down.x + x * side - 0.05, down.x + x * side + 0.05, rim, 2.35, wallTop, behind);
    }
    block(footB, '#1f1d24', down.x - side, down.x + side, deep, rim, down.foot, down.foot + 0.1);
    shaft(footB, down, '#2a2733', deep, 2.4, '#8da0b8');
    block(footB, '#6f9a72', dnAx.x - 0.05, dnAx.x + 0.05, deep + 0.2, deep + 0.32, dnAx.z - 0.4, dnAx.z - 0.35, true);
    for (const x of [-1, 1]) {
      const near = down.x + x * (half + 0.05), far = down.x + x * (half + 0.42), post = down.x + x * (half + 0.07);
      block(footB, '#221d29', Math.min(near, far), Math.max(near, far), 0, 2.7, c.z0 + 0.04, face);
      // Old stone blocks round the opening, and an iron rail round the hole.
      for (let y = 0, i = 0; y < 2.3; y += 0.33, i++) block(footB, i % 2 ? '#3a3640' : '#2d2a33', near - 0.05, near + 0.05, y, y + 0.31, face, face + 0.04);
      footB.rod('#57525e', [post, 0.9, c.z0 + 0.12], [post, 0.9, down.foot - 0.04], 0.022);
      for (let z = c.z0 + 0.14; z < down.foot; z += 0.39) footB.rod('#47434e', [post, 0, z], [post, 0.9, z], 0.016);
    }
    block(footB, '#3a3640', down.x - half - 0.1, down.x + half + 0.1, 2.3, 2.37, face, face + 0.04);
    // The mouth of the way down is lit: a lamp on an arm over the hole, a lit lintel and a pad of warm light on the floor.
    footB.rod('#57525e', [down.x, 2.7, c.z0 + 0.04], [down.x, 2.35, c.z0 + 0.5], 0.018);
    footB.cyl('#2a2630', 0.13, 0.07, 0.16, down.x, 2.27, c.z0 + 0.5, 8); footB.cyl('#ffd9a0', 0.07, 0.07, 0.05, down.x, 2.17, c.z0 + 0.5, 8);
    block(footB, '#ffd9a0', down.x - half - 0.08, down.x + half + 0.08, 2.24, 2.28, face + 0.04, face + 0.07, true);
    for (const x of [-1, 1]) for (const y of [0.4, 1.0, 1.6]) block(footB, '#ffcf85', down.x + x * (half + 0.1) - 0.02, down.x + x * (half + 0.1) + 0.02, y, y + 0.08, face + 0.04, face + 0.08, true);
    block(footB, '#6a5a3a', down.x - half, down.x + half, 0.002, 0.012, down.foot + 0.12, down.foot + 0.9, true);
  footB.build(root, false);
}

/** The flight down upstairs (in a pit under the hole in the floor) and the one up in the cellar (into a black doorway). */
export function otherStairs(pack: Pack, lower: THREE.Group, upperRoot: THREE.Group): void {
    const lowerB = new Builder(pack), upperB = new Builder(pack);
    const half = FLIGHT_WIDTH / 2, side = half + 0.1;
    const flight = (floor: string, to: string) => FLIGHTS.find((f) => f.floor === floor && f.to === to)!;
  const upper = flight('upper', 'ground'), cellar = flight('basement', 'ground');
    /** A box from its corners: easier to keep faces apart than centres and sizes. */
    const block = (b: Builder, color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, glow = false) => b.box(color, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, glow);
    /** Solid steps standing on `bottom`; a step's top is at the height the hero walks over its middle. */
    const steps = (b: Builder, f: Flight, bottom: number, tread: readonly [string, string], nosing: string) => {
      const n = 10, deep = f.run / n, y = FLOOR_HEIGHT[f.floor];
      for (let i = 0; i < n; i++) {
        const top = y + (f.rise * (i + 0.5)) / n, z1 = f.foot - i * deep;
        block(b, tread[i % 2], f.x - half, f.x + half, bottom, top, z1 - deep, z1);
        block(b, nosing, f.x - half - 0.005, f.x + half + 0.005, top - 0.025, top + 0.012, z1 - 0.045, z1 + 0.008);
      }
    };
    /** Handrails with posts on both sides of a flight that goes up. */
    const rails = (b: Builder, f: Flight, color: string) => {
      const y = FLOOR_HEIGHT[f.floor], end = f.foot - f.run;
      for (const x of [f.x - half + 0.02, f.x + half - 0.02]) {
        b.rod(color, [x, y + 0.9, f.foot], [x, y + f.rise + 0.9, end], 0.022);
        for (const k of [0.02, 0.5, 0.98]) b.rod(color, [x, y + f.rise * k - 0.05, f.foot - f.run * k], [x, y + f.rise * k + 0.9, f.foot - f.run * k], 0.016);
      }
    };

    // ---- upstairs: the flight down in a pit under the hole in the floor ----
    const y2 = FLOOR_HEIGHT.upper, pit = y2 - 1.8, lip = y2 - 0.045, top = upper.foot - upper.run - 0.1;
    steps(upperB, upper, pit, ['#e2c79a', '#d3b583'], '#fff0c8');
    for (const x of [-1, 1]) block(upperB, '#8d7358', upper.x + x * side - 0.05, upper.x + x * side + 0.05, pit, lip, top, upper.foot);
    block(upperB, '#8d7358', upper.x - side, upper.x + side, pit, lip, top - 0.1, top);
    block(upperB, '#8d7358', upper.x - side, upper.x + side, pit, lip, upper.foot, upper.foot + 0.1);
    block(upperB, '#6f5943', upper.x - side, upper.x + side, pit - 0.1, pit, top, upper.foot);
    block(upperB, '#ffd9a0', upper.x - 0.14, upper.x + 0.14, y2 - 0.5, y2 - 0.38, top, top + 0.03, true);

    // ---- cellar: the flight up into a black doorway in the stairwell's end wall ----
    const y0 = FLOOR_HEIGHT.basement, wall = cellar.foot - cellar.run;
    steps(lowerB, cellar, y0 - 0.05, ['#4a4038', '#3d352e'], '#6b5a45');
    rails(lowerB, cellar, '#57525e');
    block(lowerB, '#050407', cellar.x - half - 0.05, cellar.x + half + 0.05, y0, y0 + 2.75, wall - 0.04, wall - 0.02);
    block(lowerB, '#8a6a3a', cellar.x - 0.07, cellar.x + 0.07, y0 + 2.28, y0 + 2.38, wall - 0.02, wall + 0.02, true);
    lowerB.cyl('#6f7d82', 0.04, 0.04, 2.8, STAIRWELL.x1 - 0.18, y0 + 1.4, STAIRWELL.z0 + 0.18, 6);

  lowerB.build(lower, false); upperB.build(upperRoot, false);
}
