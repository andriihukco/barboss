import { randomBytes } from 'node:crypto';
import { RULES, type Base } from '../src/game/board';
import { drop, emptyFour, fourWinner, rps, type Disc } from '../src/game/boards';
import { newDice, throwDice, type DiceState } from '../src/game/dice';
import { MATCHES, isBoard, isMatch, settingsOf, type MatchGame } from '../src/game/games';
import { faceOff, pack, play, type HockeyState } from '../src/game/hockey';
import { winner, type Cell } from '../src/game/logic';
import { rack, shoot, type PoolState, type Shot } from '../src/game/pool';
import type { Member } from './halls';

type Side = 0 | 1;
interface Match {
  game: MatchGame; who: [Member, Member]; turn: Side; /** When the time for this move is over. */ until: number; moves: number; began: number;
  cells: Cell[]; discs: Disc[]; pool: PoolState; hockey: HockeyState; dice: DiceState; want: [[number, number] | null, [number, number] | null]; heard: [number, number];
  /** A turn-based board game: its position, the host's settings and the seconds for one move. */ board: Base | null; opts: Record<string, string>; clock: number;
}
type Message = Record<string, unknown>;
/** A duel against a computer guest, judged here: three rounds of rock-paper-scissors, one of arm wrestling, or the first to two quick draws. */
type DuelGame = 'rps' | 'arm' | 'quick';
interface Duel { game: DuelGame; round: number; score: [number, number]; phase: 'idle' | 'run' | 'wait' | 'cue'; goAt: number; taps: number; lastTap: number; timer: NodeJS.Timeout | null }
const DUELS: readonly string[] = ['rps', 'arm', 'quick'];
/** What the computer guest answers, as it was in the browser. */
const guestAnswer = (g: DuelGame) => (g === 'rps' ? Math.floor(Math.random() * 3) : g === 'arm' ? 22 + Math.floor(Math.random() * 16) : 260 + Math.random() * 260);
/** 1: the player wins the round. In a quick draw fewer milliseconds are better. */
const duelRound = (g: DuelGame, me: number, them: number): number => (g === 'rps' ? rps(me, them) : Math.sign(g === 'arm' ? me - them : them - me));
const ARM_MS = 5000, CUE_MIN = 1200, CUE_SPREAD = 2600, CUE_GIVE_UP = 3000, TAP_GAP = 80, ARM_MAX = 60;
const MAX_ASK = 10, LINK_TTL = 10 * 60_000, TICK = 1000 / 60, HOCKEY_LIMIT = 300_000, HOCKEY_IDLE = 25_000;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);

/** Games between two real people. The browser only says what it wants to do; the board, the clock and the result live here. */
export class Matches {
  private online = new Map<string, Member>();
  private waiting = new Map<MatchGame, { m: Member; opts: Record<string, string> }>();
  /** Whom a player has invited by name: one or several people, the first to say yes plays. */
  private asked = new Map<Member, { to: Set<string>; game: MatchGame; opts: Record<string, string> }>();
  private busy = new Map<Member, Match>();
  private budget = new Map<Member, { n: number; at: number }>();
  private called = new Map<string, number>();
  private duels = new Map<Member, Duel>();
  /** Invitation links: a code stands for one player waiting at a table. */
  private links = new Map<string, { host: Member; game: MatchGame; until: number; opts: Record<string, string> }>();
  private timer: NodeJS.Timeout | null = null;
  private last = 0; private frame = 0;

  /** `won` pays the winner of a match (the loser is named so the same pair cannot trade wins all day) and says how much it was; `away` says whether the player sits at a company table;
   * `duelWon` pays a duel won against a computer guest; `pace` shortens the waits in tests. */
  /** A game for two is over: who played, whether it counted, and who walked away from it. */
  ended: (uids: string[], real: boolean, leaver: string | null) => void = () => undefined;
  constructor(private won: (uid: string, game: MatchGame, loser: string) => Promise<number>, private away: (m: Member) => boolean = () => false, private duelWon: (uid: string) => Promise<number> = () => Promise.resolve(0), private pace = 1) {}
  /** Is this player in a game for two? */
  has(m: Member): boolean { return this.busy.has(m); }

  join(m: Member): void { this.online.set(m.id, m); }
  leave(m: Member): void { this.quit(m); this.stopDuel(m); this.online.delete(m.id); this.budget.delete(m); this.called.delete(m.id); }
  close(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }
  get playing(): number { return this.busy.size; }

  private tell(m: Member, what: Message): void { m.send(JSON.stringify({ t: 'g', ...what })); }
  /** The other player in the game `m` is in, by id. */
  mate(m: Member, id: string): Member | undefined { return this.busy.get(m)?.who.find((x) => x.id === id && x !== m); }
  private both(x: Match, what: Message): void { for (const m of x.who) this.tell(m, what); }
  private name(m: Member): string { return m.card.nick ?? 'Гість'; }
  /** What a friend's link stands for while it still works (for its link card): the game and who waits at it. */
  link(code: string): { game: MatchGame; host: string; uid: string; until: number } | null {
    const l = this.links.get(code);
    return l && l.until > Date.now() && this.online.get(l.host.id) === l.host && !this.busy.has(l.host) ? { game: l.game, host: this.name(l.host), uid: l.host.uid, until: l.until } : null;
  }

  receive(m: Member, p: Message, now = Date.now()): void {
    // A hand on the hockey table speaks 30 times a second; nobody needs more than that.
    const b = this.budget.get(m) ?? { n: 80, at: now };
    b.n = Math.min(80, b.n + ((now - b.at) / 1000) * 45); b.at = now; this.budget.set(m, b);
    if (b.n < 1) return;
    b.n--;
    if (p.do === 'leave') { this.stopDuel(m); return this.quit(m); }
    if (p.do === 'duel') return this.duel(m, p, now);
    if (p.do === 'move') return this.move(m, p, now);
    if (p.do === 'no') { const o = this.online.get(String(p.to)); const a = o && this.asked.get(o); if (o && a?.to.delete(m.id) && !a.to.size) { this.asked.delete(o); this.tell(o, { is: 'no' }); } return; }
    if (p.do === 'join') return this.joinLink(m, String(p.code ?? '').toLowerCase(), now);
    if (p.do === 'who') return this.tell(m, { is: 'who', people: this.who(m) });
    const game = p.game;
    if (!isMatch(game) || this.busy.has(m) || this.away(m)) return;
    // Whoever waits at the table has chosen the settings; the one who comes plays by them.
    const opts = settingsOf(game, p.opts);
    if (p.do === 'link') {
      // A link for a friend outside the hall: one code per player, good for ten minutes, until the player leaves or starts another game.
      this.cancel(m); this.tell(m, { is: 'wait' });
      for (const [k, l] of this.links) if (l.until < now) this.links.delete(k);
      let code = '';
      do code = randomBytes(8).toString('base64url').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8); while (code.length < 6 || this.links.has(code));
      this.links.set(code, { host: m, game, until: now + LINK_TTL, opts });
      return this.tell(m, { is: 'link', code });
    }
    if (p.do === 'seek') {
      const w = this.waiting.get(game);
      if (w && w.m.uid !== m.uid) return this.start(game, w.m, m, w.opts);
      this.cancel(m); this.waiting.set(game, { m, opts }); this.tell(m, { is: 'wait' });
      // The whole bar hears about it, every hall, but not again and again.
      if (now - (this.called.get(m.id) ?? 0) < 20_000) return;
      this.called.set(m.id, now);
      for (const x of this.online.values()) if (x !== m && x.uid !== m.uid && !this.busy.has(x) && !this.away(x)) this.tell(x, { is: 'ask', open: true, from: m.id, name: this.name(m), game, opts });
    } else if (p.do === 'ask') {
      // One name or a list of up to ten; whoever is free hears the call.
      const ids = [...new Set((Array.isArray(p.to) ? p.to : [p.to]).map(String))].slice(0, MAX_ASK);
      const them = ids.map((id) => this.online.get(id)).filter((o): o is Member => !!o && o.uid !== m.uid && !this.busy.has(o));
      if (!them.length) return this.tell(m, { is: 'no' });
      const back = them.length === 1 ? this.asked.get(them[0]) : undefined;
      if (back?.to.has(m.id) && back.game === game) return this.start(game, them[0], m, back.opts);
      this.cancel(m); this.asked.set(m, { to: new Set(them.map((o) => o.id)), game, opts }); this.tell(m, { is: 'wait' });
      for (const o of them) this.tell(o, { is: 'ask', from: m.id, name: this.name(m), game, opts });
    } else if (p.do === 'yes') {
      const o = this.online.get(String(p.to)), a = o && this.asked.get(o);
      const w = this.waiting.get(game), chosen = a?.to.has(m.id) && a.game === game ? a.opts : w && w.m === o ? w.opts : null;
      if (o && o !== m && o.uid !== m.uid && !this.busy.has(o) && chosen) this.start(game, o, m, chosen); else this.tell(m, { is: 'no' });
    }
  }
  /** Who could be invited by name: everyone online in the whole bar, people of this hall first, the busy ones marked. */
  private who(m: Member): { id: string; name: string; here: boolean; busy: boolean }[] {
    const seen = new Set<string>([m.uid]), out: { id: string; name: string; here: boolean; busy: boolean }[] = [];
    for (const x of this.online.values()) {
      if (seen.has(x.uid)) continue;
      seen.add(x.uid); out.push({ id: x.id, name: this.name(x), here: x.hall === m.hall, busy: this.busy.has(x) || this.away(x) });
    }
    return out.sort((a, b) => Number(b.here) - Number(a.here) || Number(a.busy) - Number(b.busy) || a.name.localeCompare(b.name, 'uk')).slice(0, 60);
  }
  private cancel(m: Member): void { for (const [g, w] of this.waiting) if (w.m === m) this.waiting.delete(g); this.asked.delete(m); for (const [k, l] of this.links) if (l.host === m) this.links.delete(k); }
  /** Somebody opened a friend's link: if the host still waits at the table, the game begins. */
  private joinLink(m: Member, code: string, now: number): void {
    const l = this.links.get(code);
    // The friend is told why the link did not work: it is old, the author is busy, it is their own, or they are in a game themselves.
    const why = !l || l.until < now || this.online.get(l.host.id) !== l.host ? 'gone' : l.host === m || l.host.uid === m.uid ? 'self' : this.busy.has(m) ? 'mine' : this.busy.has(l.host) ? 'busy' : null;
    if (!l || why) return this.tell(m, { is: 'no', why: why ?? 'gone' });
    this.links.delete(code);
    this.start(l.game, l.host, m, l.opts);
  }
  private quit(m: Member): void {
    this.cancel(m);
    const x = this.busy.get(m);
    if (x) this.end(x, x.who[0] === m ? 1 : 0, 'left');
  }

  private start(game: MatchGame, a: Member, b: Member, opts: Record<string, string>): void {
    this.cancel(a); this.cancel(b);
    const turn: Side = Math.random() < 0.5 ? 0 : 1, now = Date.now();
    const clock = Number(opts.clock) || MATCHES[game].clock, board = isBoard(game) ? RULES[game].start(opts, Math.random, turn) : null;
    const x: Match = { game, who: [a, b], turn, board, opts, clock, until: now + (clock || 1e9) * 1000, moves: 0, began: now, cells: Array(9).fill(null), discs: emptyFour(), pool: rack(turn), hockey: faceOff(), dice: newDice(turn), want: [null, null], heard: [now, now] };
    this.busy.set(a, x); this.busy.set(b, x);
    for (const s of [0, 1] as const) this.tell(x.who[s], { is: 'start', game, side: s, rival: { id: x.who[1 - s].id, name: this.name(x.who[1 - s]) }, ...this.view(x, s) });
    if (!this.timer) { this.last = performance.now(); this.timer = setInterval(() => this.tick(), TICK); this.timer.unref(); }
  }
  /** What one side may see: in a sea battle never the other fleet. */
  private view(x: Match, side: Side): Message {
    const clock = { turn: x.turn, left: Math.round((x.until - Date.now()) / 1000) };
    if (x.board && isBoard(x.game)) return { ...clock, opts: x.opts, board: RULES[x.game].view?.(x.board, side) ?? x.board };
    return x.game === 'ttt' ? { ...clock, cells: x.cells } : x.game === 'four' ? { ...clock, discs: x.discs } : x.game === 'pool' ? { ...clock, pool: x.pool } : x.game === 'dice' ? { ...clock, dice: x.dice } : { puck: pack(x.hockey) };
  }

  private move(m: Member, p: Message, now: number): void {
    const x = this.busy.get(m);
    if (!x) return;
    const side: Side = x.who[0] === m ? 0 : 1;
    if (x.game === 'hockey') {
      const px = num(p.x), py = num(p.y);
      if (Number.isNaN(px + py)) return;
      x.want[side] = [px, py]; x.heard[side] = now;
      return;
    }
    // A board game checks the turn itself: before a sea battle both sides act at once.
    if (x.board && isBoard(x.game)) {
      const was = x.board, next = RULES[x.game].play(was, side, p, Math.random);
      if (next) this.moved(x, next, side, now, !was.setup);
      return;
    }
    if (side !== x.turn) return;
    let seconds = 0, shot: Shot | undefined, won: Side | 'draw' | null = null;
    if (x.game === 'pool') {
      const s: Shot = { dx: num(p.dx), dy: num(p.dy), power: num(p.power), ...(p.x === undefined ? {} : { x: num(p.x), y: num(p.y) }) }, r = shoot(x.pool, s);
      if (!r) return;
      x.pool = r.state; x.turn = r.state.turn; seconds = r.seconds; shot = s; won = r.state.winner;
    } else if (x.game === 'dice') {
      // The browser only says "throw"; the dice fall here. The dice roll for about two seconds on both screens.
      const d = throwDice(x.dice, side);
      if (!d) return;
      x.dice = d; x.turn = d.turn; won = d.winner; seconds = 2;
    } else {
      const at = num(p.at), mark = side === 0 ? 'X' : 'O';
      if (!Number.isInteger(at)) return;
      if (x.game === 'ttt') {
        if (at < 0 || at > 8 || x.cells[at]) return;
        x.cells[at] = mark;
        const w = winner(x.cells); won = w === 'X' ? 0 : w === 'O' ? 1 : w;
      } else {
        const n = at < 0 || at > 6 ? null : drop(x.discs, at, side === 0 ? 1 : 2);
        if (!n) return;
        x.discs = n;
        const w = fourWinner(n); won = w === 1 ? 0 : w === 2 ? 1 : w === 3 ? 'draw' : null;
      }
      x.turn = (1 - side) as Side;
    }
    x.moves++;
    // Nobody loses time while the balls are rolling.
    x.until = now + (x.clock + seconds) * 1000;
    for (const s of [0, 1] as const) this.tell(x.who[s], { is: 'move', ...this.view(x, s), shot, by: side });
    if (won !== null) this.end(x, won === 'draw' ? null : won, won === 'draw' ? 'draw' : 'won');
  }

  /** A board changed: both hear their own view of it, and a finished one ends the match. */
  private moved(x: Match, next: Base, by: Side, now: number, counts: boolean): void {
    // The clock starts again with every move, and once when the preparing is over; not while the fleets are being shuffled.
    if (!next.setup) x.until = now + x.clock * 1000;
    x.board = next; x.turn = next.turn;
    if (counts) x.moves++;
    for (const s of [0, 1] as const) this.tell(x.who[s], { is: 'move', ...this.view(x, s), by });
    if (next.winner !== null) this.end(x, next.winner === 'draw' ? null : next.winner, next.winner === 'draw' ? 'draw' : 'won');
  }

  private end(x: Match, winner: Side | null, why: 'won' | 'draw' | 'left' | 'time'): void {
    for (const m of x.who) this.busy.delete(m);
    if (!this.busy.size) this.close();
    // A rival who gives up at once is no victory.
    const real = why === 'won' || x.moves >= 4 || x.hockey.score[0] + x.hockey.score[1] >= 3, pay = winner !== null && real;
    this.ended(x.who.map((m) => m.uid), real && why !== 'left', why === 'left' && x.moves > 0 && winner !== null ? x.who[1 - winner].uid : null);
    const send = (prize: number) => x.who.forEach((m, s) => this.tell(m, { is: 'end', winner, why, prize: s === winner ? prize : 0 }));
    if (!pay) return send(0);
    this.won(x.who[winner!].uid, x.game, x.who[1 - winner!].uid).then(send, (e: Error) => { console.error('match', e.message); send(0); });
  }

  private stopDuel(m: Member): void { const d = this.duels.get(m); if (d?.timer) clearTimeout(d.timer); this.duels.delete(m); }
  /** The duel against a computer guest. The browser says which sign it throws, or taps; the server keeps the clock, throws for the guest and says who won. */
  private duel(m: Member, p: Message, now: number): void {
    const tell = (what: Message) => this.tell(m, { is: 'duel', ...what });
    if (typeof p.game === 'string' && p.start === true) {
      if (!DUELS.includes(p.game) || this.busy.has(m)) return;
      this.stopDuel(m);
      this.duels.set(m, { game: p.game as DuelGame, round: 0, score: [0, 0], phase: 'idle', goAt: 0, taps: 0, lastTap: 0, timer: null });
      return tell({ phase: 'ready', game: p.game });
    }
    if (p.stop === true) return this.stopDuel(m);
    const d = this.duels.get(m);
    if (!d) return;
    const done = (mine: number): void => {
      if (d.timer) clearTimeout(d.timer);
      d.timer = null; d.phase = 'idle';
      const theirs = guestAnswer(d.game), r = duelRound(d.game, mine, theirs), round = d.round++;
      if (r > 0) d.score[0]++; else if (r < 0) d.score[1]++;
      const over = Math.max(...d.score) >= (d.game === 'arm' ? 1 : 2), won = over && d.score[0] > d.score[1];
      const send = (prize: number) => tell({ phase: 'round', round, mine, theirs, r, score: d.score, over, prize });
      if (over) this.duels.delete(m);
      if (!won) return send(0);
      this.duelWon(m.uid).then(send, (e: Error) => { console.error('duel', e.message); send(0); });
    };
    const later = (ms: number, job: () => void) => { d.timer = setTimeout(job, ms * this.pace); d.timer.unref(); };
    if (d.game === 'rps') {
      const pick = num(p.pick);
      if (!Number.isInteger(pick) || pick < 0 || pick > 2) return;
      return done(pick);
    }
    if (d.game === 'arm') {
      // The first press starts the five seconds; the server counts the presses itself, no faster than a hand can.
      if (p.tap !== true || d.phase === 'wait') return;
      if (d.phase === 'idle') { d.phase = 'run'; d.taps = 0; d.lastTap = 0; later(ARM_MS, () => { d.phase = 'wait'; done(d.taps); }); }
      if (now - d.lastTap >= TAP_GAP && d.taps < ARM_MAX) { d.taps++; d.lastTap = now; }
      return;
    }
    // Quick draw: the cue comes at a time the server picks; the press is timed by the server's clock.
    if (p.go === true && d.phase === 'idle') {
      d.phase = 'wait';
      later(CUE_MIN + Math.random() * CUE_SPREAD, () => { d.phase = 'cue'; d.goAt = Date.now(); tell({ phase: 'cue' }); later(CUE_GIVE_UP, () => done(9999)); });
    } else if (p.tap === true) {
      if (d.phase === 'wait') done(9999);
      else if (d.phase === 'cue') done((Date.now() - d.goAt) / this.pace);
    }
  }

  private tick(): void {
    const t = performance.now(), dt = Math.min(0.1, (t - this.last) / 1000), now = Date.now();
    this.last = t; this.frame++;
    for (const x of new Set(this.busy.values())) {
      if (x.game !== 'hockey') {
        if (now <= x.until) continue;
        const late = x.board?.setup && isBoard(x.game) ? RULES[x.game].timeout?.(x.board) : undefined;
        if (late) this.moved(x, late, x.turn, now, false); else this.end(x, (1 - x.turn) as Side, 'time');
        continue;
      }
      const s = x.hockey;
      play(s, x.want, dt);
      if (this.frame % 2 === 0 || s.winner !== null) this.both(x, { is: 'puck', puck: pack(s) });
      const idle = x.heard.findIndex((h) => now - h > HOCKEY_IDLE);
      if (s.winner !== null) this.end(x, s.winner, 'won');
      else if (idle >= 0) this.end(x, (1 - idle) as Side, 'time');
      else if (now - x.began > HOCKEY_LIMIT) this.end(x, s.score[0] === s.score[1] ? null : s.score[0] > s.score[1] ? 0 : 1, s.score[0] === s.score[1] ? 'draw' : 'won');
    }
  }
}
