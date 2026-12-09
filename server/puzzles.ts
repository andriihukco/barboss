import { createHash } from 'node:crypto';
import { rulesFor, type Puzzle } from '../src/game/puzzle/rules';
import { isPuzzle, puzzleOpts, type PuzzleGame } from '../src/game/puzzles';
import type { Msg } from '../src/game/party';
import { WORDS } from '../src/game/wordlist';
import type { Member } from './halls';

const RULES = rulesFor(WORDS), TICK = 500;
/** The calendar day in Kyiv, as 2026-12-09. */
export const kyivDay = (now: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(now);

interface Run { game: PuzzleGame; state: unknown; day: string | null }

/**
 * One puzzle per player, kept here: the browser says what was pressed and is told what to draw. Records and prizes
 * are written when this side sees the puzzle end.
 */
export class Puzzles {
  private runs = new Map<Member, Run>();
  private budget = new Map<Member, { n: number; at: number }>();
  /** «Слово дня» is one game a day: leaving does not give a fresh set of tries. */
  private days = new Map<string, Run>();
  private timer: NodeJS.Timeout | null = null;

  /** `done` writes the record and says what was paid. `salt` keeps tomorrow's word out of reach of whoever reads the code. */
  constructor(private done: (uid: string, game: PuzzleGame, score: number, win: boolean, day: string | null) => Promise<number>, private salt: string, private rand: () => number = Math.random, private clock: () => number = Date.now) {}

  leave(m: Member): void { this.runs.delete(m); this.budget.delete(m); }
  close(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }

  private tell(m: Member, what: Msg): void { m.send(JSON.stringify({ t: 'z', ...what })); }
  private show(m: Member, run: Run): void { this.tell(m, { is: 'state', game: run.game, view: RULES[run.game].view(run.state, this.clock()) }); }

  word(day: string, length: number): string {
    const list = WORDS.map((w) => w.toLowerCase()).filter((w) => w.length === length && /^[а-яіїєґ]+$/.test(w));
    return list[createHash('sha256').update(`${this.salt}:${day}:${length}`).digest().readUInt32BE(0) % list.length];
  }

  receive(m: Member, p: Msg): void {
    const now = this.clock(), b = this.budget.get(m) ?? { n: 40, at: now };
    b.n = Math.min(40, b.n + ((now - b.at) / 1000) * 15); b.at = now; this.budget.set(m, b);
    if (b.n < 1) return;
    b.n--;
    if (p.do === 'start' && isPuzzle(p.game)) return this.start(m, p.game, p.opts, now);
    if (p.do === 'stop') return void this.runs.delete(m);
    const run = this.runs.get(m);
    if (p.do !== 'act' || !run || typeof p.move !== 'object' || !p.move) return;
    const rules: Puzzle<unknown> = RULES[run.game], over = rules.result(run.state);
    if (!over && rules.act(run.state, p.move as Msg, now) && rules.result(run.state)) return void this.finish(m, run);
    // Taken or not, the answer is the puzzle as it is, so the screen never stays waiting.
    this.show(m, run);
  }

  private start(m: Member, game: PuzzleGame, raw: unknown, now: number): void {
    const opts = puzzleOpts(game, raw);
    let day: string | null = null, key = '';
    if (game === 'daily') {
      day = kyivDay(now); key = `${m.uid}:${day}:${opts.length}`;
      const kept = this.days.get(key);
      if (kept) {
        this.runs.set(m, kept); this.show(m, kept);
        const r = RULES.daily.result(kept.state);
        if (r) this.tell(m, { is: 'end', game, score: r.score, win: r.win, prize: 0, saved: true });
        return;
      }
      // Yesterday's games are no longer needed.
      for (const k of this.days.keys()) if (!k.includes(`:${day}:`)) this.days.delete(k);
    }
    const run: Run = { game, day, state: RULES[game].start({ opts, rand: this.rand, now, word: day ? this.word(day, Number(opts.length)) : undefined }) };
    if (key) this.days.set(key, run);
    this.runs.set(m, run);
    this.show(m, run);
    if (!this.timer) { this.timer = setInterval(() => this.tick(), TICK); this.timer.unref(); }
  }

  private async finish(m: Member, run: Run): Promise<void> {
    const r = RULES[run.game].result(run.state)!;
    this.show(m, run);
    let prize = 0, saved = true;
    // A lost puzzle writes nothing.
    if (r.score > 0 || r.win) {
      try { prize = await this.done(m.uid, run.game, r.score, r.win, run.day); } catch (e) { saved = false; console.error('puzzle', (e as Error).message); }
    }
    this.tell(m, { is: 'end', game: run.game, score: r.score, win: r.win, prize, saved });
  }

  private tick(): void {
    const now = this.clock();
    for (const [m, run] of this.runs) if (RULES[run.game].tick(run.state, now)) void this.finish(m, run);
    if (!this.runs.size) this.close();
  }
}
