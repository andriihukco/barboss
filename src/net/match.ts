import type { Base } from '../game/board/types';
import type { Disc } from '../game/boards';
import type { DiceState } from '../game/dice';
import type { MatchGame } from '../game/games';
import type { Cell } from '../game/logic';
import type { PoolState, Shot } from '../game/pool';

export type Side = 0 | 1;
/** Why a friend's table link did not work. */
export type JoinWhy = 'gone' | 'busy' | 'self' | 'mine';
export interface Call { from: string; name: string; game: MatchGame; open?: boolean; opts?: Record<string, string> }
/** Somebody online who can be invited by name. `here`: in this hall; `busy`: in a game now. */
export interface Player { id: string; name: string; here: boolean; busy: boolean }
export interface MatchState {
  phase: 'idle' | 'wait' | 'play' | 'end'; game: MatchGame; side: Side; rival: { id: string; name: string } | null;
  turn: Side; /** When this move runs out, on this computer's clock. */ until: number;
  cells: Cell[]; discs: Disc[]; pool: PoolState | null; /** The last shot and the table before it, for the film of it. */ shot: { n: number; shot: Shot; before: PoolState } | null;
  dice: DiceState | null;
  /** A turn-based board game and the host's settings for it. */ board: Base | null; opts: Record<string, string>;
  end: { winner: Side | null; why: 'won' | 'draw' | 'left' | 'time'; prize: number } | null;
  /** The invited person is not free. */ refused: boolean; /** Why a link opened by this player did not work. */ why: JoinWhy | ''; /** This player opened a friend's link and waits to sit down. */ viaLink: boolean; invited: string; /** The code of this player's table link while they wait for a friend to open it. */ link: string;
}
export type MatchMessage = { t: 'g' } & ({ is: 'wait' } | { is: 'no'; why?: JoinWhy } | { is: 'who'; people: Player[] } | { is: 'link'; code: string } | ({ is: 'ask' } & Call) | ({ is: 'start'; game: MatchGame; side: Side; rival: { id: string; name: string } } & Partial<View>) | ({ is: 'move'; by: Side; shot?: Shot } & Partial<View>) | { is: 'puck'; puck: number[] } | ({ is: 'duel'; phase: 'ready' | 'cue' | 'round' } & Partial<DuelRound>) | ({ is: 'end' } & NonNullable<MatchState['end']>));
/** One round of a duel against a computer guest, judged by the server. */
export interface DuelRound { round: number; mine: number; theirs: number; r: number; score: [number, number]; over: boolean; prize: number }
interface View { turn: Side; left: number; cells: Cell[]; discs: Disc[]; pool: PoolState; dice: DiceState; puck: number[]; board: Base; opts: Record<string, string> }

export const EMPTY: MatchState = { phase: 'idle', game: 'ttt', side: 0, rival: null, turn: 0, until: 0, cells: Array(9).fill(null), discs: Array(42).fill(0), pool: null, shot: null, dice: null, board: null, opts: {}, end: null, refused: false, why: '', viaLink: false, invited: '', link: '' };

/** The game this player has with somebody else. The server decides everything; this only remembers what it said. */
class MatchClient {
  state: MatchState = EMPTY;
  call: Call | null = null;
  /** Everyone online who can be invited, after `who()`; null while the list is on its way. */
  people: Player[] | null = null;
  /** The hockey table changes too often for React. */
  puck: number[] | null = null;
  /** The open duel window listens here. */
  duelHook: ((m: { phase: 'ready' | 'cue' | 'round' } & Partial<DuelRound>) => void) | null = null;
  private subs = new Set<() => void>();
  private shots = 0;
  link: ((m: object) => void) | null = null;

  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  get = () => this.state;
  getCall = () => this.call;
  getPeople = () => this.people;
  /** Asks the server who is online in the whole bar. */
  who(): void { this.people = null; this.subs.forEach((f) => f()); this.say({ do: 'who' }); }
  private set(s: Partial<MatchState>): void { this.state = { ...this.state, ...s }; this.subs.forEach((f) => f()); }
  private ring(c: Call | null): void { this.call = c; this.subs.forEach((f) => f()); }
  private say(m: object): void { this.link?.({ t: 'g', ...m }); }

  private chosen: Partial<Record<MatchGame, Record<string, string>>> = {};
  /** The settings the player picked for a game: sent with every invitation to it. */
  choose(game: MatchGame, opts: Record<string, string>): void { this.chosen[game] = opts; }
  wanted(game: MatchGame): Record<string, string> { return this.chosen[game] ?? {}; }

  seek(game: MatchGame): void { this.open(game, null, ''); this.say({ do: 'seek', game, opts: this.wanted(game) }); }
  /** Waits for a friend who opens a link; the server answers with the code. */
  makeLink(game: MatchGame): void { this.open(game, null, ''); this.say({ do: 'link', game, opts: this.wanted(game) }); }
  /** Opens a friend's table link. */
  join(code: string): void { this.open('ttt', null, 'Автор запрошення'); this.set({ viaLink: true }); this.pending = code; this.ready(); }
  private pending: string | null = null;
  /** The connection to the hall is open: send a link that was waiting for it. */
  ready(): void { if (this.pending && this.link) { const code = this.pending; this.pending = null; this.say({ do: 'join', code }); } }
  ask(game: MatchGame, to: string, name: string): void { this.open(game, { id: to, name }, name); this.say({ do: 'ask', game, to, opts: this.wanted(game) }); }
  /** Invites several people by name: the first to say yes plays. */
  askMany(game: MatchGame, to: Player[]): void { if (to.length === 1) return this.ask(game, to[0].id, to[0].name); this.open(game, null, to.map((p) => p.name).join(', ')); this.say({ do: 'ask', game, to: to.map((p) => p.id), opts: this.wanted(game) }); }
  private open(game: MatchGame, rival: MatchState['rival'], invited: string): void { this.puck = null; this.set({ ...EMPTY, phase: 'wait', game, rival, invited, opts: this.wanted(game) }); }
  accept(): void { const c = this.call; if (!c) return; this.ring(null); this.open(c.game, { id: c.from, name: c.name }, c.name); this.say({ do: 'yes', to: c.from, game: c.game }); }
  decline(): void { if (this.call && !this.call.open) this.say({ do: 'no', to: this.call.from }); this.ring(null); }
  move(m: object): void { this.say({ do: 'move', ...m }); }
  /** A duel against a computer guest: `{ start, game }`, then `{ pick }`, `{ tap }` or `{ go }`, and `{ stop }` when the window closes. */
  duel(m: object): void { this.say({ do: 'duel', ...m }); }
  leave(): void { this.pending = null; if (this.state.phase === 'wait' || this.state.phase === 'play') this.say({ do: 'leave' }); this.set({ ...EMPTY }); }
  /** The connection is gone, and the game with it. */
  lost(): void { this.call = null; if (this.state.phase === 'play') this.set({ phase: 'end', end: { winner: null, why: 'left', prize: 0 } }); else if (this.state.phase === 'wait') this.set({ ...EMPTY }); }

  receive(m: MatchMessage): void {
    const view = (v: Partial<View>): Partial<MatchState> => ({ ...(v.turn === undefined ? {} : { turn: v.turn }), ...(v.left === undefined ? {} : { until: Date.now() + v.left * 1000 }), ...(v.cells && { cells: v.cells }), ...(v.discs && { discs: v.discs }), ...(v.pool && { pool: v.pool }), ...(v.dice && { dice: v.dice }), ...(v.board && { board: v.board }), ...(v.opts && { opts: v.opts }) });
    if (m.is === 'who') { this.people = m.people; this.subs.forEach((f) => f()); }
    else if (m.is === 'ask') { if (this.state.phase !== 'play') this.ring({ from: m.from, name: m.name, game: m.game, open: m.open, opts: m.opts }); }
    else if (m.is === 'link') { if (this.state.phase === 'wait') this.set({ link: m.code }); }
    else if (m.is === 'no') { if (this.state.phase === 'wait') this.set({ refused: true, why: m.why ?? '' }); }
    else if (m.is === 'start') { this.call = null; this.puck = m.puck ?? null; this.set({ ...EMPTY, phase: 'play', game: m.game, side: m.side, rival: m.rival, ...view(m) }); }
    else if (m.is === 'move') { if (this.state.phase === 'play') this.set({ ...view(m), shot: m.shot && this.state.pool ? { n: ++this.shots, shot: m.shot, before: this.state.pool } : null }); }
    else if (m.is === 'puck') this.puck = m.puck;
    else if (m.is === 'duel') this.duelHook?.(m);
    else if (m.is === 'end' && this.state.phase === 'play') this.set({ phase: 'end', end: { winner: m.winner, why: m.why, prize: m.prize } });
  }
}
export const match = new MatchClient();
