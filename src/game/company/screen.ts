/**
 * The company games of the second wave all speak one language: the rules (on the server) describe what a seat sees
 * as a `Screen`, and one component draws it. In `title`, `say`, `outro` and card notes `{2}` stands for the name at seat 2;
 * text typed by players is only ever put where it is shown as it is.
 */
import { shuffle, type Msg, type PartyRules } from '../party';

export interface Cell { id: string; text: string; tone?: 'a' | 'b' | 'plain' | 'trap' | 'sel' | 'on' | 'given' | 'clue' | 'hit' | 'near' | 'miss'; /** A word under the text, so the tone is never colour alone. */ mark?: string; can?: boolean; open?: boolean }
export interface Choice { id: string; label?: string; /** Shown as the name of this seat. */ seat?: number; note?: string; on?: boolean; can?: boolean }
export interface HandCard { id: string; text: string; sign?: string; tone?: string; can: boolean; /** Needs a colour named with it. */ wild?: boolean }
export interface Screen {
  title: string; say: string; left: number; /** The seat everybody waits for. */ turn: number | null; gone: boolean[]; over: boolean;
  card?: { label: string; big: string; note?: string };
  grid?: { cols: number; cells: Cell[]; /** Square cells, as on a puzzle board. */ square?: boolean; /** Lines every three cells. */ boxes?: boolean };
  /** Choices in a compact row, such as digits. */ row?: boolean;
  /** Swipes and arrow keys send `move`. */ swipe?: boolean;
  choices?: Choice[];
  hand?: HandCard[]; /** Several cards are picked and sent together by the action that says `take`. */ multi?: number;
  input?: { do: string; label: string; button: string; max: number; numeric?: boolean; /** A second button that sends the same text as something else. */ alt?: { do: string; label: string } };
  actions?: { do: string; label: string; id?: string; primary?: boolean; /** Sends the picked cards. */ take?: boolean; /** Offered for a picked wild card, and only then. */ wild?: boolean }[];
  feed?: { by: number | null; text: string }[];
  score?: number[]; teams?: number[]; teamScore?: [number, number]; outro?: string;
}

export interface Base {
  players: number; gone: boolean[]; until: number; over: boolean; winners: number[]; fair: boolean;
  rand: () => number; opts: Record<string, string>; /** Clocks that ran out with nobody doing anything. */ idle: number; feed: { by: number | null; text: string }[];
}
export type Start = { teams: number[]; rand: () => number; now: number; opts?: Record<string, string> };

export const base = (players: number, o: Start, defaults: Record<string, string>): Base => ({ players, gone: Array(players).fill(false), until: 0, over: false, winners: [], fair: true, rand: o.rand, opts: { ...defaults, ...o.opts }, idle: 0, feed: [] });
export const seats = (s: Base) => s.gone.map((g, p) => (g ? -1 : p)).filter((p) => p >= 0);
/** The next seat still at the table. */
export const after = (s: Base, p: number) => { for (let k = 1; k <= s.players; k++) { const n = (p + k) % s.players; if (!s.gone[n]) return n; } return p; };
export const say = (s: Base, by: number | null, text: string) => { s.feed.push({ by, text }); if (s.feed.length > 30) s.feed.shift(); };
export const end = (s: Base, winners: number[], fair = true) => { s.over = true; s.winners = winners.filter((p) => !s.gone[p]); s.fair = fair; };
/** Everybody with the most points, unless nobody scored. */
export const best = (s: Base, score: number[]) => { const top = Math.max(...seats(s).map((p) => score[p])); return top > 0 ? seats(s).filter((p) => score[p] === top) : []; };
export const secs = (s: Base, name: string, now: number) => { s.until = now + Number(s.opts[name]) * 1000; };
export const frame = (s: Base, now: number) => ({ left: s.over || !s.until ? 0 : Math.max(0, Math.ceil((s.until - now) / 1000)), gone: s.gone, over: s.over, feed: s.feed });
export const asMsg = (s: Screen) => s as unknown as Msg;

/** The parts every rule set shares. `leave` marks the seat and ends a game that has become too small. */
export function rules<S extends Base>(r: {
  start(players: number, o: Start): S;
  act(s: S, seat: number, m: Msg, now: number): boolean;
  /** The clock ran out. */
  late(s: S, now: number): void;
  /** Somebody has left and the game goes on: pass their turn, drop their vote. */
  left(s: S, seat: number, now: number): void;
  view(s: S, seat: number, now: number): Screen;
  min: number;
}): PartyRules<S> {
  return {
    start: r.start,
    act(s, p, m, now) {
      if (s.over || s.gone[p] || !r.act(s, p, m, now)) return false;
      s.idle = 0;
      return true;
    },
    tick(s, now) {
      if (s.over || !s.until || now < s.until) return false;
      // A table where everybody has walked away is closed without a winner.
      if (++s.idle > 3 * seats(s).length) end(s, [], false); else r.late(s, now);
      return true;
    },
    leave(s, p, now) {
      if (s.gone[p] || s.over) return;
      s.gone[p] = true;
      if (seats(s).length < r.min) return end(s, [], false);
      r.left(s, p, now);
    },
    view: (s, p, now) => asMsg(r.view(s, p, now)),
    result: (s) => (s.over ? { winners: s.winners, fair: s.fair } : null),
  };
}
export { shuffle };
