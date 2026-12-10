/** A bot's mind: what a body without a player does in a step. Pure; the server asks it five times a second and carries out the answer with the same rules as for a player. */
import type { Point } from '../logic';
import { EXIT, onExit, raidBlocked } from './arena';
import { clear } from './shoot';
import { BOT, WEAPONS, type WeaponId } from './rules';

/** The grid a bot plans its walk on: half a metre, with a body 0.4 m wide kept off the walls. */
const STEP = 0.5, PAD = 0.4, AT = 0.5;
const idx = (i: number, j: number): number => (i + 2048) * 4096 + (j + 2048);

/** A way on foot from `from` to `to`: a few waypoints a couple of metres apart, or null when there is none (the furniture may close a room). */
export function pathTo(seed: number, from: Point, to: Point, limit = 24000): Point[] | null {
  const free = (i: number, j: number): boolean => !raidBlocked(seed, i * STEP, j * STEP, PAD);
  const nearest = (p: Point): [number, number] | null => {
    const ci = Math.round(p.x / STEP), cj = Math.round(p.z / STEP);
    for (let r = 0; r <= 3; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && free(ci + i, cj + j)) return [ci + i, cj + j];
    return null;
  };
  const a = nearest(from), b = nearest(to);
  if (!a || !b) return null;
  const prev = new Map<number, number>([[idx(a[0], a[1]), -1]]), todo: [number, number][] = [a];
  let found = false, n = 0;
  for (let head = 0; head < todo.length && n < limit; head++, n++) {
    const [i, j] = todo[head];
    if (i === b[0] && j === b[1]) { found = true; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, k = idx(ni, nj);
      if (!prev.has(k) && free(ni, nj)) { prev.set(k, idx(i, j)); todo.push([ni, nj]); }
    }
  }
  if (!found) return null;
  const cells: Point[] = [];
  for (let k = idx(b[0], b[1]); k !== -1; k = prev.get(k)!) cells.push({ x: (Math.floor(k / 4096) - 2048) * STEP, z: ((k % 4096) - 2048) * STEP });
  cells.reverse();
  const out = cells.filter((_, i) => i % 4 === 3 && i < cells.length - 1);
  out.push(to);
  return out;
}

export interface BotMind { path: Point[]; goal: string; seen: string; seenAt: number; repath: number; stuck: number; at: Point; skip: Set<string>; /** How often each piece of loot was reached for: one that stays after a few tries (a full pack) is left alone. */ tries: Map<string, number> }
export const newMind = (at: Point): BotMind => ({ path: [], goal: '', seen: '', seenAt: 0, repath: 0, stuck: 0, at: { ...at }, skip: new Set(), tries: new Map() });
export interface BotSelf extends Point { hp: number; mag: number; reserve: number; medkits: number; bombs: number; weapon: WeaponId; reloading: boolean; healing: boolean }
export interface Foe extends Point { id: string }
export interface Spot extends Point { id: string }
/** What a bot does this step: which way it faces, where it walks next, whether it fires (a direction) and what else it uses. */
export interface Act { yaw: number | null; walk: Point | null; fire: number | null; reload: boolean; heal: boolean; bomb: { yaw: number; d: number } | null; grab: string | null }

const bell = (rnd: () => number): number => (rnd() + rnd() + rnd()) / 1.5 - 1;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * One step. `foes` are the bodies of other teams and the monsters near; `loot` what still lies about; `t` is ms into the raid.
 * A bot sees what a player could: a foe behind a wall does not count. It waits `BOT.react` seconds before the first shot and aims with an error.
 */
export function think(seed: number, mind: BotMind, me: BotSelf, foes: Foe[], loot: Spot[], t: number, dt: number, rnd: () => number, plan: { n: number } = { n: Infinity }): Act {
  const act: Act = { yaw: null, walk: null, fire: null, reload: false, heal: false, bomb: null, grab: null };
  const w = WEAPONS[me.weapon], reach = Math.min(14, w.range);
  let foe: Foe | null = null, best = Infinity;
  for (const f of foes) { const d = dist(f, me); if (d <= reach && d < best && clear(seed, me, f)) { foe = f; best = d; } }
  if (me.mag <= 0 && me.reserve > 0 && !me.reloading) act.reload = true;
  // With nothing to shoot, a foe is only something to get past: the bot goes on with its errand.
  if (foe && (me.mag > 0 || me.reserve > 0)) {
    if (mind.seen !== foe.id) { mind.seen = foe.id; mind.seenAt = t; }
    const base = Math.atan2(foe.x - me.x, foe.z - me.z);
    act.yaw = base;
    if (t - mind.seenAt >= BOT.react * 1000 && !me.reloading && me.mag > 0) act.fire = base + (bell(rnd) * BOT.aim * Math.PI) / 180;
    if (me.bombs > 0 && best > 3.5 && best < 7 && rnd() < 0.08) act.bomb = { yaw: base, d: best };
    if (best > 8) act.walk = { x: foe.x, z: foe.z };
    return act;
  }
  mind.seen = '';
  if (me.healing) return act;
  if (me.hp < BOT.hurt && me.medkits > 0) { act.heal = true; return act; }
  const here = loot.find((l) => !mind.skip.has(l.id) && dist(l, me) < 1);
  if (here) {
    const n = (mind.tries.get(here.id) ?? 0) + 1;
    mind.tries.set(here.id, n);
    if (n > 4) mind.skip.add(here.id); else act.grab = here.id;
  }
  // Where to: the nearest loot it can walk to, until it is time to leave; then the exit. Loot with no way to it is not tried again.
  for (let k = 0; k < 3; k++) {
    let goal: Point = EXIT, gid = 'exit';
    if (t < BOT.leave) {
      let d = 30;
      for (const l of loot) if (!mind.skip.has(l.id) && dist(l, me) < d) { d = dist(l, me); goal = l; gid = l.id; }
    }
    if (gid === 'exit' && onExit(me)) return act;
    if (gid === mind.goal && (mind.path.length || t < mind.repath)) break;
    // Planning a walk costs time: only so many bots do it in one step, the others a step later.
    if (plan.n <= 0) break;
    plan.n--;
    mind.goal = gid; mind.repath = t + 2000;
    const p = pathTo(seed, me, goal);
    if (p) { mind.path = p; break; }
    mind.path = [];
    if (gid === 'exit') break;
    mind.skip.add(gid);
  }
  while (mind.path.length && dist(mind.path[0], me) < AT) mind.path.shift();
  act.walk = mind.path[0] ?? null;
  if (act.walk) act.yaw = Math.atan2(act.walk.x - me.x, act.walk.z - me.z);
  // Not getting anywhere for a while: think again.
  mind.stuck = act.walk && dist(mind.at, me) < 0.02 ? mind.stuck + dt : 0;
  mind.at = { x: me.x, z: me.z };
  if (mind.stuck > 1.5) {
    mind.stuck = 0; mind.path = []; mind.repath = 0;
    // Stuck twice on the way to the same thing: it cannot be reached from here.
    const k = `stuck:${mind.goal}`, n = (mind.tries.get(k) ?? 0) + 1;
    mind.tries.set(k, n);
    if (n >= 2 && mind.goal !== 'exit') mind.skip.add(mind.goal);
  }
  return act;
}
