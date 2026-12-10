/** The stair hall behind the corridor's back wall: a big room with the way up winding round a pillar on its west side (warm wood, light) and the way down
 *  winding into a round pit on its east side (cold stone), facing each other across the doorway. Built after the first screen. */
import type { Pack } from '../models/pack';
import { Builder } from './build';
import { FLIGHTS, FLIGHT_WIDTH, FLOOR_HEIGHT, COIL_HALF, coilAxis, flightAt, flightLength, type Flight } from '../game/interior';
import { STAIR_HALL } from '../game/layout';
import { STAIRWELL } from '../game/floor-layout';
import type * as THREE from 'three';

export function groundStairs(pack: Pack, root: THREE.Group): void {
  const b = new Builder(pack), H = STAIR_HALL, ceil = 4.8, wallZ = H.wallZ;
  const up = FLIGHTS.find((f) => f.floor === 'ground' && f.to === 'upper')!, down = FLIGHTS.find((f) => f.floor === 'ground' && f.to === 'basement')!;
  const box = (color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, glow = false) => b.box(color, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, glow);
  /** Treads round a pillar: wedges of plank, a light rim on the outer end; the way's handrail on the outside. */
  const coil = (f: Flight, tread: readonly [string, string], rim: (i: number, n: number) => string, glowRim: boolean, rail: string, bottom: number) => {
    const total = flightLength(f), n = Math.round(total / 0.5), len = total / n, ax = coilAxis(f)!, side = f.coil!.side, R = f.coil!.r, w = R + COIL_HALF - 0.15;
    let prev: [number, number, number] | null = null;
    for (let i = 0; i < n; i++) {
      const m = flightAt(f, (i + 0.5) * len), ux = side * Math.sin(m.angle), uz = Math.cos(m.angle), yaw = Math.atan2(-uz, ux);
      b.plank(tread[i % 2], w, 0.1, len * 0.96, ax.x + ux * (0.15 + w / 2), m.y - 0.05, ax.z + uz * (0.15 + w / 2), yaw);
      // A dark soffit under the tread, so no tread is a bare slab floating in the air.
      b.plank(tread[1], w, 0.2, len * 0.9, ax.x + ux * (0.15 + w / 2), m.y - 0.2, ax.z + uz * (0.15 + w / 2), yaw);
      b.plank(rim(i, n), 0.06, 0.04, len * 0.96, ax.x + ux * (R + COIL_HALF), m.y + 0.005, ax.z + uz * (R + COIL_HALF), yaw, glowRim);
      const e = flightAt(f, ((i + 1) * total) / n), q: [number, number, number] = [ax.x + side * Math.sin(e.angle) * (R + COIL_HALF - 0.05), e.y, ax.z + Math.cos(e.angle) * (R + COIL_HALF - 0.05)];
      // The rail stands on the outer rim, except in front of the first step where somebody walks on.
      if (i > 1) { b.rod(rail, [prev![0], prev![1] + 0.9, prev![2]], [q[0], q[1] + 0.9, q[2]], 0.02); b.rod(rail, q, [q[0], q[1] + 0.9, q[2]], 0.014); }
      prev = q;
    }
    const h = Math.abs(f.rise) + 0.6; b.cyl(tread[1], 0.14, 0.14, h, ax.x, bottom + h / 2, ax.z, 10);
  };
  // ---- the hall: floor with a round pit for the way down, walls, ceiling, light ----
  const dax = coilAxis(down)!, uax = coilAxis(up)!, reach = down.coil!.r + COIL_HALF, deep = -3.7;
  const slab = (color: string, x0: number, x1: number, z0: number, z1: number) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) box(color, x0, x1, -0.06, 0, z0, z1); };
  slab('#c9a36a', H.x0, dax.x - reach, H.z0, wallZ); slab('#3a3640', dax.x + reach, H.x1, H.z0, wallZ); slab('#3a3640', dax.x - reach, dax.x + reach, H.z0, dax.z - reach); slab('#3a3640', dax.x - reach, dax.x + reach, dax.z + reach, wallZ);
  box('#4a3550', -1.4, 1.4, 0, 0.012, H.z0 + 0.4, wallZ - 0.1);
  box('#17151b', dax.x - reach, dax.x + reach, deep - 0.1, deep, dax.z - reach, dax.z + reach);
  for (const x of [-1, 1]) box(x < 0 ? '#2a2733' : '#2a2733', dax.x + x * reach - 0.05, dax.x + x * reach + 0.05, deep, 0, dax.z - reach, dax.z + reach);
  box('#2a2733', dax.x - reach, dax.x + reach, deep, 0, dax.z - reach - 0.1, dax.z - reach); box('#2a2733', dax.x - reach, dax.x + reach, deep, 0, dax.z + reach, dax.z + reach + 0.1);
  box('#d9bf8c', H.x0 - 0.12, H.x0, 0, ceil, H.z0 - 0.12, wallZ); box('#2d2a33', H.x1, H.x1 + 0.12, 0, ceil, H.z0 - 0.12, wallZ); box('#b8a27a', H.x0, H.x1, 0, ceil, H.z0 - 0.12, H.z0);
  box('#5e5964', H.x0, H.x1, ceil, ceil + 0.1, H.z0 - 0.12, wallZ);
  // The hall's south wall above the corridor's lower one: without it the hall is open to the outside over the corridor's wall.
  box('#d9bf8c', H.x0 - 0.12, 0, 2.6, ceil, wallZ - 0.12, wallZ + 0.02); box('#2d2a33', 0, H.x1 + 0.12, 2.6, ceil, wallZ - 0.12, wallZ + 0.02);
  // A dado and a gold rail round the walls, and lamps: warm on the way up, cold on the way down.
  box('#8b6a48', H.x0, H.x0 + 0.05, 0, 1.1, H.z0, wallZ); box('#c79a4e', H.x0, H.x0 + 0.06, 1.1, 1.14, H.z0, wallZ); box('#1f1d24', H.x1 - 0.05, H.x1, 0, 1.1, H.z0, wallZ); box('#57525e', H.x1 - 0.06, H.x1, 1.1, 1.14, H.z0, wallZ);
  box('#8b6a48', H.x0, 0, 0, 1.1, H.z0, H.z0 + 0.05); box('#1f1d24', 0, H.x1, 0, 1.1, H.z0, H.z0 + 0.05);
  for (const z of [-20.5, -17.5]) { box('#ffd9a0', H.x0 + 0.05, H.x0 + 0.11, 2.2, 2.6, z - 0.2, z + 0.2, true); box('#8da0b8', H.x1 - 0.11, H.x1 - 0.05, 2.2, 2.6, z - 0.2, z + 0.2, true); }
  for (const x of [uax.x, dax.x]) box(x < 0 ? '#fff3c4' : '#8da0b8', x - 0.5, x + 0.5, ceil - 0.02, ceil, uax.z - 0.5, uax.z + 0.5, true);
  box('#ffd9a0', -1.2, 1.2, ceil - 0.02, ceil, -20, -18, true);
  // ---- up: warm wood round a pillar, with a lit ring on the top ----
  coil(up, ['#d39a55', '#c0843f'], () => '#ffd98a', false, '#ffd27a', 0);
  // ---- down: cold stone treads winding down the pit, a faint cold edge on each, an iron rail round the pit ----
  coil(down, ['#46414b', '#38343d'], (i, n) => ['#6d7a8a', '#5c6776', '#4c5562', '#3f4651', '#343a43', '#2b3037', '#24282e', '#1e2126'][Math.min(7, Math.floor((i / n) * 8))], true, '#57525e', deep);
  const rx0 = dax.x - reach, rx1 = dax.x + reach, rz0 = dax.z - reach, rz1 = dax.z + reach - 0.9;
  for (const [ax, az, bx, bz] of [[rx0, rz1, rx0, rz0], [rx0, rz0, rx1, rz0], [rx1, rz0, rx1, rz1]]) { b.rod('#57525e', [ax, 0.9, az], [bx, 0.9, bz], 0.022); for (let t = 0; t <= 1.001; t += 0.25) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; b.rod('#47434e', [x, 0, z], [x, 0.9, z], 0.016); } }
  // ---- where each way ends: a landing and a gate, so neither stair stops in mid-air with its steps cut off ----
  const gate = (x: number, y: number, z: number, glow: string, frame: string, wide = 1.5, tall = 1.5) => {
    box(frame, x - wide / 2 - 0.12, x - wide / 2, y, y + tall + 0.12, z, z + 0.16); box(frame, x + wide / 2, x + wide / 2 + 0.12, y, y + tall + 0.12, z, z + 0.16); box(frame, x - wide / 2 - 0.12, x + wide / 2 + 0.12, y + tall, y + tall + 0.12, z, z + 0.16);
    box(glow, x - wide / 2, x + wide / 2, y, y + tall, z + 0.03, z + 0.06, true);
  };
  const ue = flightAt(up, flightLength(up)), de = flightAt(down, flightLength(down));
  // Up: a wooden landing out to the back wall at the top of the winding, and a gate of pale light, the way into Haven.
  box('#d39a55', ue.x - 0.9, ue.x + 0.9, ue.y - 0.22, ue.y, ue.z - 0.3, H.z0); box('#c79a4e', ue.x - 0.95, ue.x + 0.95, ue.y - 0.04, ue.y, ue.z - 0.32, ue.z - 0.28);
  for (const x of [ue.x - 0.88, ue.x + 0.88]) b.rod('#ffd27a', [x, ue.y, ue.z - 0.3], [x, ue.y + 0.9, ue.z - 0.3], 0.02);
  gate(ue.x, ue.y, H.z0, '#e8f4ff', '#c79a4e');
  // Down: a stone ledge at the bottom of the pit and a gate of red glow in its north wall, the way into Hell.
  box('#38343d', de.x - 0.9, de.x + 0.9, de.y - 0.3, de.y, de.z - 0.3, dax.z - reach); box('#6d7a8a', de.x - 0.95, de.x + 0.95, de.y - 0.04, de.y, de.z - 0.32, de.z - 0.28);
  gate(de.x, de.y, dax.z - reach + 0.1, '#ff5a2a', '#3a2a30', 1.5, 1.6);
  box('#ff6a3a', de.x - 0.8, de.x + 0.8, de.y - 0.02, de.y, dax.z - reach + 0.1, de.z - 0.3, true);
  b.build(root, false);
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
