/** What lies in the rooms. Worked out from the raid's seed, so the browser draws it and the server knows what may be picked up; what is already taken is the server's. */
import { cellCenter, chance, depthOf, type Cell } from '../maze';
import { ITEMS, RAID, type ItemKind } from './rules';
import { inArena, isMirror, key, raidBlocked, reachable } from './arena';

export interface Loot { id: string; kind: ItemKind; x: number; z: number; cell: Cell }
/** Spots in a room, off the doorway lines; those the furniture covers are skipped. */
const SPOTS: [number, number][] = [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9], [0, 2.1], [-2.1, 0], [2.1, 0], [0, -2.1]];
/** How common each kind is, in parts of a hundred; the shotgun is a find of the middle of the arena. */
const WEIGHTS: [ItemKind, number][] = [['ammo', 34], ['medkit', 22], ['scrap', 26], ['bomb', 12], ['shotgun', 6], ['crate', 14]];

/** The loot of a room: nothing in the exit room, nothing in an unreachable one, one or two things elsewhere. */
export function lootIn(seed: number, c: Cell): Loot[] {
  if (!inArena(c) || (c.i === 0 && c.j === 0) || !reachable(seed).has(key(c))) return [];
  const { x, z } = cellCenter(c), free = SPOTS.filter(([a, b]) => !raidBlocked(seed, x + a, z + b, 0.4)), out: Loot[] = [];
  const n = chance(seed, c.i, c.j, 71) < 0.7 ? (chance(seed, c.i, c.j, 72) < 0.3 ? 2 : 1) : 0;
  for (let s = 0; s < Math.min(n, free.length); s++) {
    let r = chance(seed, c.i, c.j, 80 + s) * 100, kind: ItemKind = 'ammo';
    // Near the middle the shotgun is twice as likely: the way in is worth the risk.
    const w = WEIGHTS.map(([k, v]): [ItemKind, number] => [k, k === 'shotgun' && depthOf(c) <= 2 ? v * 2 : v]), sum = w.reduce((a, [, v]) => a + v, 0);
    r = (r / 100) * sum;
    for (const [k, v] of w) { if (r < v) { kind = k; break; } r -= v; }
    const spot = free[(Math.floor(chance(seed, c.i, c.j, 90 + s) * 1000) + s) % free.length];
    if (out.some((o) => o.x === x + spot[0] && o.z === z + spot[1])) continue;
    out.push({ id: `${c.i},${c.j},${s}`, kind, x: x + spot[0], z: z + spot[1], cell: c });
  }
  return out;
}
/** A piece of loot by its id, as the server checks a pick-up: it must be one the seed really put there. */
export function lootById(seed: number, id: string): Loot | null {
  const m = /^(-?\d{1,2}),(-?\d{1,2}),(\d)$/.exec(id);
  if (!m) return null;
  return lootIn(seed, { i: Number(m[1]), j: Number(m[2]) }).find((l) => l.id === id) ?? null;
}
/** All the loot of an arena. */
export function allLoot(seed: number): Loot[] {
  const out: Loot[] = [];
  // The mirror bar has nothing to pick up.
  if (isMirror(seed)) return out;
  for (let j = -RAID.radius; j <= RAID.radius; j++) for (let i = -RAID.radius; i <= RAID.radius; i++) out.push(...lootIn(seed, { i, j }));
  return out;
}
export const nameOf = (k: ItemKind): string => ITEMS[k].name;
