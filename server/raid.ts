/** Raids: one instance of the arena (game/raid) with its own seed and clock, held in the memory of this process like the bar's halls. */
import type { Point } from '../src/game/logic';
import { RAID } from '../src/game/raid/rules';
import { raidSeed, spawns } from '../src/game/raid/arena';
import type { RaidGame } from './raidgame';

/** Halls of raids are numbered from here up, apart from the bar's halls and the players' rooms. */
export const RAID_BASE = 200000;

export interface RaidRun {
  n: number; hall: number; seed: number; start: number; endsAt: number;
  /** Where the team of this run begins. */
  spawn: Point;
  /** What goes on inside (server/raidgame); set by whoever opens the run. */
  game?: RaidGame;
}

export class Raids {
  private runs = new Map<number, RaidRun>();
  private next = 1;
  constructor(private rand: () => number = Math.random) {}

  /** Opens a new raid that ends `RAID.time` from `now`. */
  open(now: number, team = 0): RaidRun {
    const n = this.next++, seed = raidSeed(Math.floor(this.rand() * 0x3fffffff) + n);
    const run: RaidRun = { n, hall: RAID_BASE + n, seed, start: now, endsAt: now + RAID.time, spawn: spawns(seed)[team % 4] };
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
