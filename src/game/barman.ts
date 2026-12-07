import { KEEPER } from './layout';
import type { Point } from './logic';

/**
 * Пилип keeps the first counter. When a player stands behind it he hands it over and has a life of his own outside: a smoke, a walk
 * down the pavement, a bus ride to the park and back, a drink at a free table. When the counter stands empty he comes back by himself,
 * or at once when somebody rings the bell. Pure rules here; src/scene/barman.ts walks him.
 */
export type Errand = 'smoke' | 'stroll' | 'bus' | 'drink';
/** Behind the counter; away on an errand; on the way back; riding the bus. */
export type Duty = 'duty' | 'away' | 'coming' | 'bus';
/** What the HUD shows about the empty counter; null while somebody keeps it. */
export type Counter = 'empty' | 'coming' | 'bus';

export const BARMAN_NAME = 'Пилип';
/** Seconds the counter may stand empty before he comes back by himself. */
export const BACK_AFTER = 40;
/** Seconds he stays away at least once he has gone, so a player who steps behind the counter for a moment does not make him jump. */
export const AWAY_AT_LEAST = 6;
/** How close to the barman's spot a player must stand to count as keeping the counter, metres. */
const BEHIND = 0.9;

/** A player stands behind the first counter. */
export const behindCounter = (p: Point): boolean => Math.hypot(p.x - KEEPER.x, p.z - KEEPER.z) < BEHIND;

/** The next errand: never the one just done, and a drink only when a seat is free. */
export function nextErrand(last: Errand | null, rnd: () => number, seatFree: boolean): Errand {
  const all: [Errand, number][] = [['smoke', 3], ['stroll', 3], ['bus', 2], ['drink', seatFree ? 2 : 0]];
  const can = all.filter(([e, w]) => e !== last && w > 0), sum = can.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * sum;
  for (const [e, w] of can) if ((r -= w) < 0) return e;
  return can[can.length - 1][0];
}

/** Whether he should head back now: the counter is free, he has been out a little, and either the bell rang or it has been empty long enough. */
export const shouldReturn = (taken: boolean, called: boolean, emptyFor: number, awayFor: number): boolean => !taken && awayFor >= AWAY_AT_LEAST && (called || emptyFor >= BACK_AFTER);

/** The HUD's view of the counter. */
export const counterOf = (duty: Duty, taken: boolean): Counter | null => (taken || duty === 'duty' ? null : duty === 'bus' ? 'bus' : duty === 'coming' ? 'coming' : 'empty');
