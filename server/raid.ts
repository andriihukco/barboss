/** Raids: one instance of the arena (game/raid) with its own seed and clock, held in the memory of this process like the bar's halls. */
import type { Point } from '../src/game/logic';
import { RAID } from '../src/game/raid/rules';
import { raidSeed, spawns } from '../src/game/raid/arena';
import type { RaidGame } from './raidgame';
import type { RaidRound, MatchResult } from './raidround';
import { MIRROR_SEED } from '../src/game/raid/arena';
import { mirrorBarSpawns } from '../src/game/raid/mirrorbar';

/** Halls of raids are numbered from here up, apart from the bar's halls and the players' rooms. */
export const RAID_BASE = 200000;
/** The longest a round match may last, ms. */
export const ROUND_LIMIT = 40 * 60_000;

export interface RaidRun {
  n: number; hall: number; seed: number; start: number; endsAt: number;
  /** Where the team of this run begins. */
  spawn: Point;
  /** What goes on inside (server/raidgame); set by whoever opens the run. */
  game?: RaidGame;
  /** A match of the round mode (server/raidround); anything with a `tick` is ticked every step. */
  round?: RaidRound;
  /** When the round match ended, and what each person got from it (told to them as they go back to the bar). */
  overAt?: number; results?: Map<string, { won: boolean; pay: number; kills: number; score: [number, number] }>; result?: MatchResult;
  /** When the extraction game was last ticked: it runs at its own, slower pace. */
  gameAt?: number;
}

export class Raids {
  private runs = new Map<number, RaidRun>();
  private next = 1;
  constructor(private rand: () => number = Math.random) {}

  /** Opens a new raid that ends `RAID.time` from `now`. */
  open(now: number, team = 0, mirror = false): RaidRun {
    const n = this.next++, seed = mirror ? MIRROR_SEED : raidSeed(Math.floor(this.rand() * 0x3fffffff) + n);
    // A round match ends by its own rules; this is only the longest it may take (thirteen rounds at their longest are about thirty minutes).
    const run: RaidRun = { n, hall: RAID_BASE + n, seed, start: now, endsAt: now + (mirror ? ROUND_LIMIT : RAID.time), spawn: mirror ? mirrorBarSpawns().atk[1] : spawns(seed)[team % 4] };
    this.runs.set(run.hall, run);
    return run;
  }
  get(hall: number): RaidRun | undefined { return this.runs.get(hall); }
  /** A hall that emptied. */
  close(hall: number): void { this.runs.delete(hall); }
  /** The raids whose time is up. */
  over(now: number): RaidRun[] { return [...this.runs.values()].filter((r) => now >= r.endsAt); }
  all(): RaidRun[] { return [...this.runs.values()]; }
  get count(): number { return this.runs.size; }
}
