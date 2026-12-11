/** The raid's arena: a square of rooms cut out of the maze's endless plane, with the edge walled off. The same on the browser and the server. */
import { CELL, DOOR, WALL_T, cellAt, cellCenter, doorsOf, hash, wallsOf, type Cell } from '../maze';
import type { Point, Rect } from '../logic';
import { RAID } from './rules';
import { mirrorBarBlocked, mirrorBarSpawns, mirrorBarWallsIn } from './mirrorbar';

/** A reserved seed for the round mode's hand-made map («Дзеркальний бар»). Raid seeds are never negative, so it cannot clash. */
export const MIRROR_SEED = -1;
export const isMirror = (seed: number): boolean => seed === MIRROR_SEED;

const R = RAID.radius;
export const key = (c: Cell): string => `${c.i},${c.j}`;
export const inArena = (c: Cell): boolean => Math.abs(c.i) <= R && Math.abs(c.j) <= R;
/** Rooms of the arena, row by row. */
export function arenaRooms(): Cell[] {
  const out: Cell[] = [];
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) out.push({ i, j });
  return out;
}

/** The fewest rooms a raid may have to walk in; a seed that plugs more of them with furniture is passed over. */
export const MIN_ROOMS = 50;
/** The raid's seed: from a number the server picks for each raid, the first seed from it with enough walkable rooms. */
export function raidSeed(n: number): number {
  let seed = 0;
  for (let k = 0; k < 40; k++) { seed = hash(n, 0x7a1d + k) & 0x7fffffff; if (reachable(seed).size >= MIN_ROOMS) return seed; }
  return seed;
}

const cache = new Map<string, Rect[]>();
/** Walls and furniture of a room, with every doorway on the arena's rim filled in, so nobody leaves it and no shot flies out. */
export function raidWalls(seed: number, c: Cell): Rect[] {
  if (isMirror(seed)) return mirrorBarWallsIn(c);
  const k = `${seed}:${key(c)}`, hit = cache.get(k);
  if (hit) return hit;
  const out = [...wallsOf(seed, c)], o = doorsOf(seed, c), { x, z } = cellCenter(c), h = CELL / 2, gap = DOOR + WALL_T;
  if (c.j === -R && o.n) out.push({ x, z: z - h, w: gap, d: WALL_T });
  if (c.j === R && o.s) out.push({ x, z: z + h, w: gap, d: WALL_T });
  if (c.i === -R && o.w) out.push({ x: x - h, z, w: WALL_T, d: gap });
  if (c.i === R && o.e) out.push({ x: x + h, z, w: WALL_T, d: gap });
  if (cache.size > 4000) cache.clear();
  cache.set(k, out);
  return out;
}
/** The doorways of a room, with those on the arena's rim shut. */
export function raidDoors(seed: number, c: Cell): { n: boolean; s: boolean; w: boolean; e: boolean } {
  const o = doorsOf(seed, c);
  return { n: o.n && c.j > -R, s: o.s && c.j < R, w: o.w && c.i > -R, e: o.e && c.i < R };
}
/** Whether a point is in a wall, in a piece of furniture, or outside the arena; `pad` is kept from all of them. */
export function raidBlocked(seed: number, x: number, z: number, pad = 0.2): boolean {
  if (isMirror(seed)) return mirrorBarBlocked(x, z, pad);
  const c = cellAt(x, z);
  if (!inArena(c)) return true;
  // The walls on a room's edge belong to both rooms, so a point near the edge is checked against the neighbour as well.
  const near = [c];
  if (Math.abs(x - cellCenter(c).x) > CELL / 2 - 0.5 - pad) near.push(cellAt(x + Math.sign(x - cellCenter(c).x) * 0.6, z));
  if (Math.abs(z - cellCenter(c).z) > CELL / 2 - 0.5 - pad) near.push(cellAt(x, z + Math.sign(z - cellCenter(c).z) * 0.6));
  for (const n of near) if (inArena(n)) for (const r of raidWalls(seed, n)) if (Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.d / 2 + pad) return true;
  return false;
}

/** The grid the arena is walked on to tell where a body can really go: a body of radius 0.4 on a half-metre grid. */
const STEP = 0.5, BODY = 0.4;
const floods = new Map<number, Set<string>>();
/** The half-metre cells a body can reach from the exit, through doors that are really open: furniture can plug a doorway the maze's door list calls open. */
function flood(seed: number): Set<string> {
  const had = floods.get(seed);
  if (had) return had;
  const seen = new Set<string>(), todo: [number, number][] = [];
  const free = (i: number, j: number): boolean => !raidBlocked(seed, i * STEP, j * STEP, BODY);
  const reach = Math.ceil(CELL / 2 / STEP);
  let start: [number, number] | null = null;
  // The hand-made map has furniture in its middle: a body is walked out from the attackers' base instead.
  if (isMirror(seed)) { const p = mirrorBarSpawns().atk[1]; start = [Math.round(p.x / STEP), Math.round(p.z / STEP)]; }
  for (let r = 0; r <= reach && !start; r++) for (let i = -r; i <= r && !start; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && free(i, j)) { start = [i, j]; break; }
  if (start) { seen.add(`${start[0]},${start[1]}`); todo.push(start); }
  while (todo.length) {
    const [i, j] = todo.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, k = `${ni},${nj}`;
      if (!seen.has(k) && free(ni, nj)) { seen.add(k); todo.push([ni, nj]); }
    }
  }
  if (floods.size > 50) floods.clear();
  floods.set(seed, seen);
  return seen;
}
/** Whether a body can walk from the exit to this point (the nearest half-metre cell is one it can reach). */
export function connected(seed: number, x: number, z: number): boolean {
  return flood(seed).has(`${Math.round(x / STEP)},${Math.round(z / STEP)}`);
}

const reachCache = new Map<number, Set<string>>();
/** The rooms with ground a body can walk to from the exit room. Everything a raid puts down lies in these. */
export function reachable(seed: number): Set<string> {
  const had = reachCache.get(seed);
  if (had) return had;
  const out = new Set<string>();
  for (const c of arenaRooms()) if (freePoint(seed, c, BODY)) out.add(key(c));
  if (reachCache.size > 50) reachCache.clear();
  reachCache.set(seed, out);
  return out;
}

const SPOTS: [number, number][] = [[0, 0], [-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9], [0, 2.1], [-2.1, 0], [2.1, 0], [0, -2.1]];
/** A point in a room where a body of radius `pad` fits and can walk to from the exit, nearest the middle; null if the furniture leaves none. */
export function freePoint(seed: number, c: Cell, pad = 0.4): Point | null {
  const { x, z } = cellCenter(c);
  for (const [a, b] of SPOTS) if (!raidBlocked(seed, x + a, z + b, pad) && connected(seed, x + a, z + b)) return { x: x + a, z: z + b };
  return null;
}

/** Where the exit is: the middle of the entrance room. Everything walks towards it as the storm closes. */
export const EXIT: Point = { x: 0, z: 0 };
export const EXIT_R = 1.2;
export const onExit = (p: Point): boolean => Math.hypot(p.x - EXIT.x, p.z - EXIT.z) <= EXIT_R;

/** Where each team begins: the reachable room nearest to each corner of the arena, one team a corner. */
const spawnCache = new Map<number, Point[]>();
export function spawns(seed: number): Point[] {
  // On the hand-made map there are two sides, not four corners: the middle of the attackers' row, then of the defenders'.
  if (isMirror(seed)) { const m = mirrorBarSpawns(); return [m.atk[1], m.def[1]]; }
  const had = spawnCache.get(seed);
  if (had) return had;
  const ok = reachable(seed), rooms = arenaRooms().filter((c) => ok.has(key(c)));
  const out: Point[] = [];
  for (const [ci, cj] of [[-R, -R], [R, R], [R, -R], [-R, R]]) {
    const best = rooms.filter((c) => freePoint(seed, c)).sort((a, b) => Math.abs(a.i - ci) + Math.abs(a.j - cj) - Math.abs(b.i - ci) - Math.abs(b.j - cj))[0];
    out.push(freePoint(seed, best)!);
  }
  if (spawnCache.size > 50) spawnCache.clear();
  spawnCache.set(seed, out);
  return out;
}

/** The storm: the radius of the safe circle round the exit at `t` ms into the raid. Square rooms, so the circle starts big enough to cover the corners. */
export function safeRadius(t: number): number {
  const full = Math.hypot(R + 0.5, R + 0.5) * CELL, last = 1.5 * CELL;
  if (t <= RAID.stormFrom) return full;
  if (t >= RAID.stormTo) return last;
  return full + (last - full) * ((t - RAID.stormFrom) / (RAID.stormTo - RAID.stormFrom));
}
/** Hit points of storm damage over `dt` seconds for a body at `p`, `t` ms into the raid. */
export const stormHit = (p: Point, t: number, dt: number): number => (Math.hypot(p.x - EXIT.x, p.z - EXIT.z) > safeRadius(t) ? RAID.stormDamage * dt : 0);
