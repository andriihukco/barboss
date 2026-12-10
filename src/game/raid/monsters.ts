/** The things that live in the arena: where they begin, and what one does in a step. Pure: the server calls `stepMonster` five times a second. */
import { cellAt, cellCenter, chance, type Cell } from '../maze';
import type { Point } from '../logic';
import { EXIT, arenaRooms, freePoint, key, raidBlocked, reachable, spawns } from './arena';
import { clear } from './shoot';
import { MONSTERS, type MonsterKind } from './rules';

export interface Monster extends Point { id: string; kind: MonsterKind; hp: number; /** Seconds until it may hit again. */ cool: number }
export interface Bite { id: string; damage: number; from: string }
export interface Body extends Point { id: string; alive: boolean }

/** The rooms of a team's start and their neighbours stay quiet, so nobody is bitten at the door. */
const quiet = (seed: number, c: Cell): boolean => spawns(seed).some((p) => { const s = cellAt(p.x, p.z); return Math.abs(c.i - s.i) <= 1 && Math.abs(c.j - s.j) <= 1; });

/** The monsters a room starts with; the guard of the exit is in the exit room. */
export function monstersIn(seed: number, c: Cell): Monster[] {
  if (!reachable(seed).has(key(c))) return [];
  if (c.i === 0 && c.j === 0) return [{ id: 'boss', kind: 'boss', x: EXIT.x, z: EXIT.z - 2, hp: MONSTERS.boss.hp, cool: 0 }];
  if (quiet(seed, c)) return [];
  const out: Monster[] = [], at = freePoint(seed, c, 0.5), { x, z } = cellCenter(c);
  if (!at) return out;
  const r = chance(seed, c.i, c.j, 100);
  if (r < 0.28) out.push({ id: `m${c.i},${c.j},0`, kind: 'crawler', x: at.x, z: at.z, hp: MONSTERS.crawler.hp, cool: 0 });
  else if (r < 0.4) out.push({ id: `m${c.i},${c.j},0`, kind: 'spitter', x: at.x, z: at.z, hp: MONSTERS.spitter.hp, cool: 0 });
  // A second crawler in some rooms near the middle, across the room from the first.
  const ox = 2 * x - at.x, oz = 2 * z - at.z;
  if (out.length && Math.abs(c.i) + Math.abs(c.j) <= 3 && chance(seed, c.i, c.j, 101) < 0.4 && Math.hypot(ox - at.x, oz - at.z) > 0.8 && !raidBlocked(seed, ox, oz, 0.5)) out.push({ id: `m${c.i},${c.j},1`, kind: 'crawler', x: ox, z: oz, hp: MONSTERS.crawler.hp, cool: 0 });
  return out;
}
export function allMonsters(seed: number): Monster[] { return arenaRooms().flatMap((c) => monstersIn(seed, c)); }

/** A step of `d` metres towards (dx, dz), sliding along a wall when it is in the way. */
function slide(seed: number, m: Monster, dx: number, dz: number): void {
  const r = MONSTERS[m.kind].radius * 0.9;
  if (!raidBlocked(seed, m.x + dx, m.z + dz, r)) { m.x += dx; m.z += dz; }
  else if (!raidBlocked(seed, m.x + dx, m.z, r)) m.x += dx;
  else if (!raidBlocked(seed, m.x, m.z + dz, r)) m.z += dz;
}
/**
 * One step of `dt` seconds. A monster notices the nearest living player it can see, goes for them (a spitter keeps its distance) and hits when it is in reach.
 * Moves the monster; returns the bites to deal.
 */
export function stepMonster(seed: number, m: Monster, players: Body[], dt: number): Bite[] {
  const info = MONSTERS[m.kind];
  m.cool = Math.max(0, m.cool - dt);
  let target: Body | null = null, best = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - m.x, p.z - m.z);
    if (p.alive && d <= info.sight && d < best && clear(seed, m, p)) { target = p; best = d; }
  }
  if (!target) return [];
  const ux = (target.x - m.x) / (best || 1), uz = (target.z - m.z) / (best || 1), step = info.speed * dt, bites: Bite[] = [];
  if (info.keep > 0) {
    if (best > info.keep) slide(seed, m, ux * step, uz * step);
    else if (best < info.keep * 0.7) slide(seed, m, -ux * step, -uz * step);
  } else if (best > info.reach * 0.9) slide(seed, m, ux * step, uz * step);
  const now = Math.hypot(target.x - m.x, target.z - m.z);
  if (now <= info.reach && m.cool === 0) { m.cool = info.every; bites.push({ id: target.id, damage: info.damage, from: m.id }); }
  return bites;
}
