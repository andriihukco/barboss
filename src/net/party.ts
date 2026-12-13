import type { PartyGame } from '../game/party';
import type { Entry } from '../game/phone';

export interface Person { id: string; name: string; team: number; seat: number }
export interface TableInfo {
  id: string; game: PartyGame; phase: 'lobby' | 'play' | 'end'; host: string; code: string; /** What the host chose. */ opts: Record<string, string>; people: Person[]; seats: { id: string; name: string }[];
  result: { winners: string[]; prize: Record<string, number> } | null;
}
export interface Listed { id: string; game: PartyGame; host: string; n: number; max: number }
export interface Call { id: string; game: PartyGame; name: string }
export type Why = 'busy' | 'gone' | 'playing' | 'full' | 'few' | 'teams';
export interface PartyState {
  /** `pick`: looking at open tables; `table`: sitting at one. */ phase: 'idle' | 'pick' | 'table';
  game: PartyGame; list: Listed[] | null; table: TableInfo | null; seat: number;
  /** This seat's view of the game, as the server sent it. */ view: Record<string, unknown> | null; /** When the clock in the view runs out, on this computer's clock. */ until: number;
  /** This player's id at the table. */ me: string;
  no: Why | null; /** A move went out and its answer has not come yet. */ sending: boolean;
  /** «Зіпсований телефон»: every chain as the film showed it, kept for the replay at the end. */ reel: Entry[][];
}
export type PartyMessage = { t: 'p' } & ({ is: 'list'; tables: Listed[] } | ({ is: 'call' } & Call) | { is: 'no'; why: Why } | { is: 'table'; me: string; table: TableInfo } | { is: 'state'; game: PartyGame; seat: number; view: Record<string, unknown> });

export const PARTY_EMPTY: PartyState = { phase: 'idle', game: 'durak', list: null, table: null, seat: -1, view: null, until: 0, me: '', no: null, sending: false, reel: [] };

/** The company table this player sits at. The server decides everything; this remembers what it said. */
class PartyClient {
  state: PartyState = PARTY_EMPTY;
  call: Call | null = null;
  link: ((m: object) => void) | null = null;
  private subs = new Set<() => void>();
  private pending: string | null = null;

  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  get = () => this.state;
  getCall = () => this.call;
  private set(s: Partial<PartyState>): void { this.state = { ...this.state, ...s }; this.subs.forEach((f) => f()); }
  private say(m: object): void { this.link?.({ t: 'p', ...m }); }

  /** Shows the open tables for a game in this hall. */
  pick(game: PartyGame): void { this.set({ ...PARTY_EMPTY, phase: 'pick', game }); this.say({ do: 'list', game }); }
  refresh(): void { this.set({ list: null, no: null }); this.say({ do: 'list', game: this.state.game }); }
  open(game: PartyGame): void { this.set({ game, no: null }); this.say({ do: 'open', game }); }
  sit(id: string): void { this.set({ no: null }); this.say({ do: 'sit', id }); }
  /** Opens a friend's table link; it goes out once the hall is connected. */
  join(code: string): void { this.set({ ...PARTY_EMPTY, phase: 'pick', list: [] }); this.pending = code; this.ready(); }
  ready(): void { if (this.pending && this.link) { const code = this.pending; this.pending = null; this.say({ do: 'code', code }); } }
  accept(): void { const c = this.call; if (!c) return; this.call = null; this.set({ ...PARTY_EMPTY, phase: 'pick', game: c.game, list: [] }); this.sit(c.id); }
  decline(): void { this.call = null; this.subs.forEach((f) => f()); }
  team(team: number): void { this.say({ do: 'team', team }); }
  mix(): void { this.say({ do: 'mix' }); }
  /** A setting the host changed. «bots» is not a game setting but the number of computer guests, and travels in its own message. */
  choose(id: string, value: string): void { this.say(id === 'bots' ? { do: 'bots', n: Number(value) } : { do: 'set', id, value }); }
  start(): void { this.set({ no: null }); this.say({ do: 'start' }); }
  again(): void { this.say({ do: 'again' }); }
  move(m: object): void { this.set({ sending: true }); this.say({ do: 'act', move: m }); }
  leave(): void { this.pending = null; if (this.state.phase === 'table') this.say({ do: 'leave' }); this.set({ ...PARTY_EMPTY }); }
  lost(): void { this.call = null; if (this.state.phase !== 'idle') this.set({ ...PARTY_EMPTY }); }

  receive(m: PartyMessage): void {
    if (m.is === 'call') { if (this.state.phase !== 'table') { this.call = { id: m.id, game: m.game, name: m.name }; this.subs.forEach((f) => f()); } }
    else if (m.is === 'list') { if (this.state.phase === 'pick') this.set({ list: m.tables }); }
    else if (m.is === 'no') this.set({ no: m.why, sending: false });
    else if (m.is === 'table') {
      if (this.state.phase === 'idle') return;
      // The seat comes with each view of the game; back in the lobby there is none.
      this.set({ phase: 'table', game: m.table.game, table: m.table, me: m.me, no: null, ...(m.table.phase === 'lobby' ? { view: null, seat: -1, reel: [] } : {}) });
    } else if (m.is === 'state') {
      if (this.state.phase !== 'table') return;
      const left = Number(m.view.left);
      // The film sends one chain at a time; each is kept, the longest version of it, so the end can play all of them again.
      const film = m.view.film, chain = Number(m.view.chain);
      let reel = m.view.phase === 'play' && m.view.step === 0 ? [] : this.state.reel;
      if (Array.isArray(film) && Number.isInteger(chain) && chain >= 0 && film.length > (reel[chain]?.length ?? 0)) { reel = [...reel]; reel[chain] = film as Entry[]; }
      this.set({ view: m.view, seat: m.seat, sending: false, until: Number.isFinite(left) ? Date.now() + left * 1000 : 0, reel });
    }
  }
}
export const party = new PartyClient();
