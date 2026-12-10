/** What the server lets a body do in a raid. The browser says where it is; this says whether that is possible. */
import type { Point } from '../logic';
import { PLAYER } from './rules';
import { raidBlocked } from './arena';

export interface Last extends Point { at: number }
export type Move = { ok: true } | { ok: false; why: 'fast' | 'wall' | 'far' };

/** Longest gap that counts: after a quiet spell a body cannot have covered more than this long a walk. */
const GAP = 2;
/** A little over what the network's delay may add. */
const SLACK = 0.6;
/** The body is kept this far from walls (the browser's own walking grid keeps 0.2, so nothing honest is refused). */
const PAD = 0.08;

/**
 * Whether a body may go from `prev` (null on the first report) to `next` at time `now` (ms): not further than the speed limit
 * allows, never into a wall or furniture, never through one, never outside the arena. The first report must be near `start`.
 */
export function checkMove(seed: number, prev: Last | null, next: Point, now: number, start: Point): Move {
  if (!Number.isFinite(next.x) || !Number.isFinite(next.z)) return { ok: false, why: 'far' };
  if (!prev) return Math.hypot(next.x - start.x, next.z - start.z) <= 3 ? (raidBlocked(seed, next.x, next.z, PAD) ? { ok: false, why: 'wall' } : { ok: true }) : { ok: false, why: 'far' };
  const d = Math.hypot(next.x - prev.x, next.z - prev.z), dt = Math.min(GAP, Math.max(0.1, (now - prev.at) / 1000));
  if (d > PLAYER.speedCheck * dt + SLACK) return { ok: false, why: 'fast' };
  if (raidBlocked(seed, next.x, next.z, PAD)) return { ok: false, why: 'wall' };
  // Walking through a wall in one step: the path is looked at every 0.25 m.
  const n = Math.ceil(d / 0.25);
  for (let i = 1; i < n; i++) { const t = i / n; if (raidBlocked(seed, prev.x + (next.x - prev.x) * t, prev.z + (next.z - prev.z) * t, PAD)) return { ok: false, why: 'wall' }; }
  return { ok: true };
}
