/** Turn-based board games for two. The same rules run on the server (which decides) and in the browser (highlights and the computer rival). */
export type Side = 0 | 1;
export type Move = Record<string, unknown>;
/** The values of a game's settings, by setting id (see `MATCHES[game].settings`). */
export type Opts = Record<string, string>;
export interface Base {
  turn: Side;
  winner: Side | 'draw' | null;
  /** The squares of the last move, to mark them on the board. */
  last: number[];
  /** Both players still prepare: no turns yet, and the clock does not restart. */
  setup?: boolean;
}
export interface Rules<S extends Base = Base> {
  start(o: Opts, rand: () => number, first: Side): S;
  /** A new state, or null when the move is not allowed. Never changes `s`. */
  play(s: S, side: Side, m: Move, rand: () => number): S | null;
  /** The move clock ran out. Without it, the side to move loses. */
  timeout?(s: S): S;
  /** What this side may see. Without it, everything. */
  view?(s: S, side: Side): S;
  /** Every legal move of the side to move: the computer rival searches these. */
  moves(s: S): Move[];
  /** How good the position is for `side`; the computer rival looks for more. */
  score(s: S, side: Side): number;
}

export const other = (s: Side): Side => (1 - s) as Side;
export const int = (v: unknown, below: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < below ? v : -1);
