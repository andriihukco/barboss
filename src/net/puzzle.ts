import type { Screen } from '../game/company/screen';
import type { PuzzleGame } from '../game/puzzles';

export interface PuzzleEnd { score: number; win: boolean; prize: number; saved: boolean }
export interface PuzzleState { game: PuzzleGame | null; view: Screen | null; end: PuzzleEnd | null; /** Something went out and its answer has not come yet. */ sending: boolean; /** The connection dropped. */ lost: boolean }
export type PuzzleMessage = { t: 'z'; game: PuzzleGame } & ({ is: 'state'; view: Screen } | ({ is: 'end' } & PuzzleEnd));
export const PUZZLE_EMPTY: PuzzleState = { game: null, view: null, end: null, sending: false, lost: false };

/** The puzzle this player is solving. The server keeps it; this remembers what it said. */
class PuzzleClient {
  state: PuzzleState = PUZZLE_EMPTY;
  link: ((m: object) => void) | null = null;
  private subs = new Set<() => void>();

  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  get = () => this.state;
  private set(s: Partial<PuzzleState>): void { this.state = { ...this.state, ...s }; this.subs.forEach((f) => f()); }
  private say(m: object): void { this.link?.({ t: 'z', ...m }); }

  start(game: PuzzleGame, opts: Record<string, string>): void {
    if (!this.link) return this.set({ lost: true });
    this.set({ ...PUZZLE_EMPTY, game, sending: true }); this.say({ do: 'start', game, opts });
  }
  move(m: object): void { this.set({ sending: true }); this.say({ do: 'act', move: m }); }
  stop(): void { if (this.state.game) this.say({ do: 'stop' }); this.set({ ...PUZZLE_EMPTY }); }
  lost(): void { if (this.state.game) this.set({ ...PUZZLE_EMPTY, lost: true }); }
  receive(m: PuzzleMessage): void {
    if (m.game !== this.state.game) return;
    if (m.is === 'state') this.set({ view: m.view, sending: false, lost: false });
    else this.set({ end: { score: m.score, win: m.win, prize: m.prize, saved: m.saved }, sending: false });
  }
}
export const puzzle = new PuzzleClient();
