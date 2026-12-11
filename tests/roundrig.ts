import assert from 'node:assert/strict';
import { RaidRound, type MatchResult, type RoundPlayer } from '../server/raidround';
import { MIRROR_SEED } from '../src/game/raid/arena';
import { pathTo } from '../src/game/raid/bots';
import { ROUND, type Team } from '../src/game/raid/round';
import type { Point } from '../src/game/logic';

/** A repeatable stream of numbers in [0, 1). */
export const lcg = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
export const DT = 100;

export interface Rig { r: RaidRound; now: number; inbox: Map<string, object[]>; over: MatchResult[] }
export function rig(humans: [string, Team][], fill = false): Rig {
  const over: MatchResult[] = [], inbox = new Map<string, object[]>(), g: Rig = { r: undefined as never, now: 1_000_000, inbox, over };
  g.r = new RaidRound({ rnd: lcg(7), over: (m) => over.push(m) }, g.now);
  for (const [id, team] of humans) {
    inbox.set(id, []);
    const p: RoundPlayer = { id, uid: `u-${id}`, nick: id, look: {}, send: (text) => inbox.get(id)!.push(JSON.parse(text)) };
    assert.ok(g.r.join(p, team));
  }
  g.r.begin(fill);
  return g;
}
/** Lets time pass in 100 ms ticks. */
export function wait(g: Rig, ms: number): void { for (let k = 0; k < ms / DT; k++) { g.now += DT; g.r.tick(g.now, DT / 1000); } }
export const toAction = (g: Rig): void => wait(g, ROUND.prep + DT);
/** Walks a human body along a real path in half-metre steps, a tenth of a second each (five metres a second, inside the speed limit). */
export function walk(g: Rig, id: string, to: Point): void {
  const path = pathTo(MIRROR_SEED, g.r.at(id)!, to, 200_000);
  assert.ok(path, `no way to ${to.x},${to.z}`);
  for (const wp of path) {
    for (let guard = 0; guard < 400; guard++) {
      const p = g.r.at(id)!, d = Math.hypot(wp.x - p.x, wp.z - p.z);
      if (d < 0.05) break;
      const k = Math.min(1, 0.5 / d);
      g.r.move(id, { x: p.x + (wp.x - p.x) * k, z: p.z + (wp.z - p.z) * k }, g.now + DT);
      wait(g, DT);
    }
  }
}
export const msgs = (g: Rig, id: string, t: string): Record<string, unknown>[] => (g.inbox.get(id) ?? []).filter((m) => (m as { t: string }).t === t) as Record<string, unknown>[];
