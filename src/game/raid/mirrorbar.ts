/** «Дзеркальний бар»: the hand-made map of the round mode. A flat list of walls and cover, the same on the browser and the server.
 * The map is a mirror of itself across the line z = 0: the north lane and the south lane are reflections, so neither site is easier.
 * Attackers begin in the west, defenders in the east, and both sites lie in the defenders' half. Fairness between the two sides comes from
 * swapping them half way through a match, not from the map being turned round. */
import type { Point, Rect } from '../logic';
import { CELL, cellCenter, type Cell } from '../maze';

/** The map's half-sizes: it runs from -HALF_X to HALF_X in x and from -HALF_Z to HALF_Z in z, 60 by 40 metres. */
export const HALF_X = 30, HALF_Z = 20;
/** Thickness of the outer wall and of every inner wall. */
const T = 0.4;
/** A body stands on a site, and so can plant or defuse, within this distance of its centre. */
export const SITE_R = 3;

/** The northern half (z <= 0). Walls on z = 0 belong to both halves and are listed once. */
const HALF: Rect[] = [
  // The two bases: a wall across each, with a doorway six metres wide in the middle and open ground on both sides of it.
  { x: -20, z: -6, w: T, d: 6 },
  { x: 20, z: -6, w: T, d: 6 },
  // Site A's wall: closes the site off from the defenders' base, leaving a four-metre way in from the south and the west.
  { x: 23, z: -9, w: 6, d: T },
  // The middle: a block that hides one base's doorway from the other, with two crates beside it.
  { x: 0, z: 0, w: 6, d: 6 },
  { x: -10, z: -4, w: 2, d: 2 },
  { x: 10, z: -4, w: 2, d: 2 },
  // Lane walls: short walls that cut the long north lane into three stretches.
  { x: -12, z: -12, w: 6, d: T },
  { x: -6, z: -9, w: T, d: 6 },
  { x: 6, z: -9, w: T, d: 6 },
  { x: 12, z: -12, w: 6, d: T },
  { x: 0, z: -14, w: 8, d: 2 },
  // Cover: by the attackers' door, and on site A.
  { x: -24, z: -12, w: 2, d: 2 },
  { x: -25, z: -7, w: 2, d: 2 },
  { x: 27, z: -17, w: 2, d: 2 },
  { x: 17, z: -15, w: T, d: 5 },
];

const outer = (): Rect[] => [
  { x: 0, z: -HALF_Z, w: HALF_X * 2 + T, d: T },
  { x: 0, z: HALF_Z, w: HALF_X * 2 + T, d: T },
  { x: -HALF_X, z: 0, w: T, d: HALF_Z * 2 + T },
  { x: HALF_X, z: 0, w: T, d: HALF_Z * 2 + T },
];

let walls: Rect[] | null = null;
/** Every wall and piece of cover of the map, outer wall included. */
export function mirrorBarWalls(): Rect[] {
  if (walls) return walls;
  const out = outer();
  for (const r of HALF) {
    out.push(r);
    if (r.z !== 0) out.push({ ...r, z: -r.z });
  }
  return (walls = out);
}

const byCell = new Map<string, Rect[]>();
/** The walls that touch the maze-grid room `c` (6 by 6 m), as `raidWalls` gives for a generated room; a long wall is listed in every room it crosses. */
export function mirrorBarWallsIn(c: Cell): Rect[] {
  const k = `${c.i},${c.j}`, had = byCell.get(k);
  if (had) return had;
  const { x, z } = cellCenter(c), h = CELL / 2 + T / 2;
  const out = mirrorBarWalls().filter((r) => Math.abs(r.x - x) < h + r.w / 2 && Math.abs(r.z - z) < h + r.d / 2);
  byCell.set(k, out);
  return out;
}

/** Where each side begins (three bodies a side, in a row across its base) and the two sites a device is planted on. */
export function mirrorBarSpawns(): { atk: Point[]; def: Point[]; sites: [Point, Point] } {
  return {
    atk: [{ x: -26, z: -2 }, { x: -26, z: 0 }, { x: -26, z: 2 }],
    def: [{ x: 26, z: -2 }, { x: 26, z: 0 }, { x: 26, z: 2 }],
    sites: [{ x: 24, z: -14 }, { x: 24, z: 14 }],
  };
}

/** Whether a body with `pad` metres of room round it cannot stand at (x, z): in a wall, in cover or outside the map. */
export function mirrorBarBlocked(x: number, z: number, pad = 0.2): boolean {
  if (Math.abs(x) > HALF_X - T / 2 - pad || Math.abs(z) > HALF_Z - T / 2 - pad) return true;
  for (const r of mirrorBarWalls()) if (Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.d / 2 + pad) return true;
  return false;
}

/** Whether a point is on a site: the index of the site, or -1. */
export function siteAt(p: Point): number {
  const { sites } = mirrorBarSpawns();
  return sites.findIndex((s) => Math.hypot(p.x - s.x, p.z - s.z) <= SITE_R);
}
