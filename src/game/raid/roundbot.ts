/** A bot's mind for the round mode: shoot what it can see, otherwise go to the place its side needs it and hold the plant or the defuse there.
 * Pure: the server asks it every tick and carries the answer out with the rules a player is under. */
import type { Point } from '../logic';
import { pathTo } from './bots';
import { clear } from './shoot';
import { BOT, WEAPONS, type WeaponId } from './rules';

export interface RoundMind { path: Point[]; goal: string; repathAt: number; seen: string; seenAt: number }
export const newRoundMind = (): RoundMind => ({ path: [], goal: '', repathAt: 0, seen: '', seenAt: 0 });
export interface RoundSelf extends Point { weapon: WeaponId; mag: number; reloading: boolean }
export interface RoundFoe extends Point { id: string }
/** What a bot does on arriving: plant, defuse, or just stand guard. */
export type Intent = 'plant' | 'defuse' | 'guard';
export interface RoundAct { yaw: number | null; walk: Point | null; fire: number | null; reload: boolean; hold: 'plant' | 'defuse' | null }

const bell = (rnd: () => number): number => (rnd() + rnd() + rnd()) / 1.5 - 1;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
/** A bot is "there" when it is this close to its goal (a plant or a defuse is held on a site, whose radius is larger than this). */
const ARRIVED = 1.5;

export function thinkRound(seed: number, mind: RoundMind, me: RoundSelf, foes: RoundFoe[], goal: Point, intent: Intent, t: number, rnd: () => number): RoundAct {
  const act: RoundAct = { yaw: null, walk: null, fire: null, reload: false, hold: null };
  const w = WEAPONS[me.weapon], reach = Math.min(14, w.range);
  let foe: RoundFoe | null = null, best = Infinity;
  for (const f of foes) { const d = dist(f, me); if (d <= reach && d < best && clear(seed, me, f)) { foe = f; best = d; } }
  if (me.mag <= 0 && !me.reloading) act.reload = true;
  if (foe && me.mag > 0) {
    if (mind.seen !== foe.id) { mind.seen = foe.id; mind.seenAt = t; }
    const base = Math.atan2(foe.x - me.x, foe.z - me.z);
    act.yaw = base;
    if (t - mind.seenAt >= BOT.react * 1000 && !me.reloading) act.fire = base + (bell(rnd) * BOT.aim * Math.PI) / 180;
    if (best > 8) act.walk = { x: foe.x, z: foe.z };
    return act;
  }
  mind.seen = '';
  if (dist(me, goal) <= ARRIVED) { act.hold = intent === 'guard' ? null : intent; return act; }
  const key = `${goal.x},${goal.z}`;
  if (mind.goal !== key || t >= mind.repathAt || !mind.path.length) { mind.goal = key; mind.path = pathTo(seed, me, goal) ?? [goal]; mind.repathAt = t + 3000; }
  while (mind.path.length > 1 && dist(me, mind.path[0]) < 0.7) mind.path.shift();
  act.walk = mind.path[0] ?? goal;
  return act;
}
