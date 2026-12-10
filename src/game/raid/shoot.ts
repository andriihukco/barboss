/** Shots and blasts: what a ray stops at, who it hits and for how much. Pure, so the server decides and the browser draws the same. */
import { CELL, cellAt, type Cell } from '../maze';
import type { Point, Rect } from '../logic';
import { key, raidWalls } from './arena';
import { BOMB, type Weapon } from './rules';

export interface Target extends Point { id: string; r: number }
export interface Hit { id: string; dist: number; at: Point }
export interface Shot { /** What a ray reached: the nearest target before any wall, if there is one; `wall` is how far the first wall is (range if none). */ hit: Hit | null; wall: number }

/** Where a ray from `from` along `dir` (unit) first enters the box `r`, or null (a start inside the box counts as 0). */
export function rayRect(from: Point, dir: Point, r: Rect): number | null {
  let lo = 0, hi = Infinity;
  for (const [o, d, c, half] of [[from.x, dir.x, r.x, r.w / 2], [from.z, dir.z, r.z, r.d / 2]] as const) {
    const a = c - half, b = c + half;
    if (Math.abs(d) < 1e-9) { if (o < a || o > b) return null; continue; }
    let t0 = (a - o) / d, t1 = (b - o) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    lo = Math.max(lo, t0); hi = Math.min(hi, t1);
    if (lo > hi) return null;
  }
  return lo;
}
/** Where a ray enters a circle, or null. */
export function rayCircle(from: Point, dir: Point, c: Point, r: number): number | null {
  const fx = c.x - from.x, fz = c.z - from.z, t = fx * dir.x + fz * dir.z;
  if (t < 0) return Math.hypot(fx, fz) <= r ? 0 : null;
  const d2 = fx * fx + fz * fz - t * t;
  if (d2 > r * r) return null;
  return Math.max(0, t - Math.sqrt(r * r - d2));
}

/** The walls near a ray: every room within one of the ray's samples, with its neighbours (a wall on a rim belongs to both). */
function wallsAlong(seed: number, from: Point, dir: Point, range: number): Rect[] {
  const seen = new Set<string>(), out: Rect[] = [];
  for (let t = 0; t <= range + 1; t += CELL / 3) {
    const c = cellAt(from.x + dir.x * t, from.z + dir.z * t);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const n: Cell = { i: c.i + di, j: c.j + dj }, k = key(n);
      if (!seen.has(k)) { seen.add(k); out.push(...raidWalls(seed, n)); }
    }
  }
  return out;
}
/** Fires one ray. Targets behind the first wall, or beyond `range`, are not hit. */
export function ray(seed: number, from: Point, yaw: number, range: number, targets: Target[]): Shot {
  const dir = { x: Math.sin(yaw), z: Math.cos(yaw) };
  let wall = range;
  for (const r of wallsAlong(seed, from, dir, range)) { const t = rayRect(from, dir, r); if (t !== null && t < wall) wall = t; }
  let hit: Hit | null = null;
  for (const t of targets) {
    const d = rayCircle(from, dir, t, t.r);
    if (d !== null && d < wall && (!hit || d < hit.dist)) hit = { id: t.id, dist: d, at: { x: from.x + dir.x * d, z: from.z + dir.z * d } };
  }
  return { hit, wall };
}
/** Whether nothing solid stands between two points. */
export function clear(seed: number, a: Point, b: Point): boolean {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  if (d < 1e-6) return true;
  return ray(seed, a, Math.atan2(b.x - a.x, b.z - a.z), d, []).wall >= d;
}

/** One pellet's damage at `dist`: full up to the weapon's `near`, then falling to a third at its range, nothing past it. */
export function damageAt(w: Weapon, dist: number): number {
  if (dist > w.range) return 0;
  if (dist <= w.near) return w.damage;
  return Math.round(w.damage * (1 - (2 / 3) * ((dist - w.near) / (w.range - w.near))));
}
/** A random number in -1..1, bell-shaped enough that most pellets land near the middle. */
const bell = (rnd: () => number): number => (rnd() + rnd() + rnd()) / 1.5 - 1;
/** One trigger pull: every pellet's ray, and the damage each target takes in all. */
export function fire(seed: number, w: Weapon, from: Point, yaw: number, targets: Target[], rnd: () => number = Math.random): { damage: Map<string, number>; ends: Point[] } {
  const damage = new Map<string, number>(), ends: Point[] = [];
  for (let p = 0; p < w.pellets; p++) {
    const a = yaw + (bell(rnd) * w.spread * Math.PI) / 180, s = ray(seed, from, a, w.range, targets);
    const d = s.hit ? s.hit.dist : s.wall;
    ends.push({ x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d });
    if (s.hit) damage.set(s.hit.id, (damage.get(s.hit.id) ?? 0) + damageAt(w, s.hit.dist));
  }
  return { damage, ends };
}

/** A bomb at `at`: the damage each target takes, falling to nothing at the radius and halved when a wall is between. */
export function blast(seed: number, at: Point, targets: Target[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of targets) {
    const d = Math.max(0, Math.hypot(t.x - at.x, t.z - at.z) - t.r);
    if (d >= BOMB.radius) continue;
    const dmg = Math.round(BOMB.damage * (1 - d / BOMB.radius) * (clear(seed, at, t) ? 1 : BOMB.wall));
    if (dmg > 0) out.set(t.id, dmg);
  }
  return out;
}
