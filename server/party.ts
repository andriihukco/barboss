import { randomBytes } from 'node:crypto';
import { bluff, shed } from '../src/game/company/cards';
import { hang, jest, spy, who } from '../src/game/company/talk';
import { cities, codes, quiz } from '../src/game/company/teams';
import { durak } from '../src/game/durak';
import { MOST_BOTS, PARTY, isParty, partyOpts, shuffle, type Msg, type PartyGame, type PartyRules } from '../src/game/party';
import { BOTS } from '../src/game/company/bots';
import { phone } from '../src/game/phone';
import { WORDS } from '../src/game/wordlist';
import { words } from '../src/game/words';
import type { Member } from './halls';

const RULES: Record<PartyGame, PartyRules<unknown>> = { durak, words: words(WORDS), phone, codes: codes(WORDS), quiz, cities, spy, hang: hang(WORDS), who, jest, bluff, shed } as unknown as Record<PartyGame, PartyRules<unknown>>;
const NAMES = ['Остап', 'Соломія', 'Богдан', 'Мирослава', 'Тарас', 'Оксана', 'Данило', 'Ярина'];
const TICK = 250, CALL_GAP = 20_000, LINK_TTL = 30 * 60_000;

interface Table {
  id: string; game: PartyGame; hall: number; host: Member; people: Member[]; teams: Map<Member, number>;
  phase: 'lobby' | 'play' | 'end'; code: string; made: number; opts: Record<string, string>;
  /** Computer guests the host added; they sit at the table like people but are played here. */ bots: Member[]; botAt: number[];
  /** Fixed when the game starts: who sits where. */ seats: Member[]; state: unknown; result: { winners: string[]; prize: Record<string, number> } | null;
}

/**
 * Tables for a company: one host gathers 2 to 10 people from the hall or by a link, then the game runs here.
 * The browser only says what it wants; seats, cards, words, clocks and prizes are decided on this side.
 */
export class Parties {
  private online = new Map<string, Member>();
  private at = new Map<Member, Table>();
  private tables = new Map<string, Table>();
  private budget = new Map<Member, { n: number; at: number }>();
  private called = new Map<string, number>();
  private timer: NodeJS.Timeout | null = null;

  /** `won` pays a winner and says how much; `busy` says whether the player is in a game for two. */
  /** Somebody got up from a table while the game was on. */
  left: (uid: string) => void = () => undefined;
  constructor(private won: (uid: string, game: PartyGame) => Promise<number>, private busy: (m: Member) => boolean = () => false, private rand: () => number = Math.random, private clock: () => number = Date.now) {}

  join(m: Member): void { this.online.set(m.id, m); }
  leave(m: Member): void { this.out(m); this.online.delete(m.id); this.budget.delete(m); this.called.delete(m.id); }
  close(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }
  /** Somebody sitting at the same table as `m`, by id (a computer guest is nobody). */
  mate(m: Member, id: string): Member | undefined { return this.at.get(m)?.people.find((x) => x.id === id && x !== m); }
  /** Is this player at a table? Games for two use it to stay apart. */
  has(m: Member): boolean { return this.at.has(m); }
  get count(): number { return this.tables.size; }

  private tell(m: Member, what: Msg): void { m.send(JSON.stringify({ t: 'p', ...what })); }
  private name(m: Member): string { return m.card.nick ?? 'Гість'; }
  /** What a table's link stands for while it still works (for its link card): the game, the host and how full the table is. */
  link(code: string): { game: PartyGame; host: string; uid: string; n: number; until: number } | null {
    const t = [...this.tables.values()].find((x) => x.code === code), now = this.clock();
    return t && t.phase !== 'play' && now - t.made < LINK_TTL && t.people.length < PARTY[t.game].max ? { game: t.game, host: this.name(t.host), uid: t.host.uid, n: t.people.length, until: t.made + LINK_TTL } : null;
  }

  receive(m: Member, p: Msg): void {
    const now = this.clock(), b = this.budget.get(m) ?? { n: 40, at: now };
    b.n = Math.min(40, b.n + ((now - b.at) / 1000) * 10); b.at = now; this.budget.set(m, b);
    if (b.n < 1) return;
    b.n--;
    const t = this.at.get(m);
    switch (p.do) {
      case 'list': return this.list(m, p.game);
      case 'open': return this.open(m, p.game, now);
      case 'sit': return this.sit(m, [...this.tables.values()].find((x) => x.id === p.id && x.hall === m.hall));
      case 'code': { const code = String(p.code ?? '').toLowerCase(); return this.sit(m, [...this.tables.values()].find((x) => x.code === code && now - x.made < LINK_TTL)); }
      case 'leave': return this.out(m);
      case 'team': if (t?.phase === 'lobby' && PARTY[t.game].teams && (p.team === 0 || p.team === 1)) { t.teams.set(m, p.team); this.show(t); } return;
      case 'bots': if (t?.phase === 'lobby' && t.host === m) { this.fill(t, Number(p.n)); this.show(t); } return;
      case 'mix': if (t?.phase === 'lobby' && t.host === m) { this.mix(t); this.show(t); } return;
      // Only the host chooses, and only before the start.
      case 'set': if (t?.phase === 'lobby' && t.host === m && typeof p.id === 'string') { t.opts = partyOpts(t.game, { ...t.opts, [p.id]: p.value }); this.show(t); } return;
      case 'start': if (t && t.host === m && t.phase !== 'play') this.start(t, now); return;
      case 'again': if (t?.phase === 'end') { t.phase = 'lobby'; t.state = null; t.result = null; this.show(t); } return;
      case 'act': {
        const seat = t?.phase === 'play' ? t.seats.indexOf(m) : -1;
        if (!t || seat < 0 || typeof p.move !== 'object' || !p.move) return;
        if (RULES[t.game].act(t.state, seat, p.move as Msg, now)) this.after(t, now);
        // A move that was not taken gets the table as it is, so the screen does not stay waiting.
        else this.tell(m, { is: 'state', game: t.game, seat, view: RULES[t.game].view(t.state, seat, now) });
        return;
      }
    }
  }

  private list(m: Member, game: unknown): void {
    const tables = [...this.tables.values()].filter((t) => t.hall === m.hall && (!isParty(game) || t.game === game) && t.phase === 'lobby')
      .map((t) => ({ id: t.id, game: t.game, host: this.name(t.host), n: t.people.length, max: PARTY[t.game].max }));
    this.tell(m, { is: 'list', tables });
  }

  private open(m: Member, game: unknown, now: number): void {
    if (!isParty(game) || this.busy(m)) return this.tell(m, { is: 'no', why: 'busy' });
    this.out(m);
    let code = '';
    // Nine characters starting with p, so a link tells a company table from a game for two (those codes are at most eight).
    do code = `p${randomBytes(10).toString('base64url').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8)}`; while (code.length < 9 || [...this.tables.values()].some((t) => t.code === code));
    const t: Table = { id: randomBytes(6).toString('hex'), game, hall: m.hall, host: m, people: [m], bots: [], botAt: [], teams: new Map([[m, 0]]), phase: 'lobby', code, made: now, opts: partyOpts(game, null), seats: [], state: null, result: null };
    this.tables.set(t.id, t); this.at.set(m, t);
    this.show(t);
    // The hall hears that a table is gathering, but not again and again.
    if (now - (this.called.get(m.id) ?? -Infinity) < CALL_GAP) return;
    this.called.set(m.id, now);
    for (const x of this.online.values()) if (x.hall === m.hall && x !== m && !this.at.has(x)) this.tell(x, { is: 'call', id: t.id, game, name: this.name(m) });
  }

  private sit(m: Member, t: Table | undefined): void {
    if (this.at.get(m) === t && t) return this.show(t);
    if (!t || t.phase === 'play' || t.people.length >= PARTY[t.game].max || t.people.some((x) => x.uid === m.uid) || this.busy(m)) return this.tell(m, { is: 'no', why: !t ? 'gone' : t.phase === 'play' ? 'playing' : t.people.length >= PARTY[t.game].max ? 'full' : 'busy' });
    this.out(m);
    t.people.push(m); this.at.set(m, t);
    // A person takes the place of a computer guest when the table is full.
    while (t.bots.length && t.people.length + t.bots.length > PARTY[t.game].max) t.teams.delete(t.bots.pop()!);
    // A new player joins the smaller team.
    const a = [...t.teams.values()].filter((x) => x === 0).length; t.teams.set(m, a <= t.teams.size - a ? 0 : 1);
    if (t.phase === 'end') { t.phase = 'lobby'; t.state = null; t.result = null; }
    this.show(t);
  }

  private mix(t: Table): void {
    const order = shuffle([...t.people, ...t.bots], this.rand);
    order.forEach((m, i) => t.teams.set(m, i % 2));
  }

  /** Somebody leaves the table, or the bar. A host who leaves the lobby passes it on to the next person. */
  private out(m: Member): void {
    const t = this.at.get(m);
    if (!t) return;
    this.at.delete(m);
    t.people = t.people.filter((x) => x !== m); t.teams.delete(m);
    if (t.phase === 'play') { const seat = t.seats.indexOf(m); if (seat >= 0) { this.left(m.uid); RULES[t.game].leave(t.state, seat, this.clock()); this.after(t, this.clock()); } }
    if (!t.people.length) { this.tables.delete(t.id); if (![...this.tables.values()].some((x) => x.phase === 'play')) this.close(); return; }
    if (t.host === m) t.host = t.people[0];
    this.show(t);
  }

  private start(t: Table, now: number): void {
    const rule = PARTY[t.game];
    const crowd = [...t.people, ...t.bots];
    if (!t.people.length || crowd.length < rule.min) return this.tell(t.host, { is: 'no', why: 'few' });
    if (rule.teams) {
      const n = [0, 1].map((k) => crowd.filter((m) => t.teams.get(m) === k).length);
      if (Math.min(...n) < (rule.teamMin ?? 2)) return this.tell(t.host, { is: 'no', why: 'teams' });
    }
    t.seats = rule.teams ? crowd : shuffle(crowd, this.rand);
    t.botAt = t.seats.map(() => now + 2000);
    t.state = RULES[t.game].start(t.seats.length, { teams: t.seats.map((m) => t.teams.get(m) ?? 0), rand: this.rand, now, opts: t.opts });
    t.phase = 'play'; t.result = null;
    this.show(t); this.after(t, now);
    if (!this.timer) { this.timer = setInterval(() => this.tick(), TICK); this.timer.unref(); }
  }

  /** Something changed: everyone gets their own view, and a finished game is paid. */
  private after(t: Table, now: number): void {
    if (t.phase !== 'play') return;
    const rules = RULES[t.game];
    t.seats.forEach((m, seat) => { if (t.people.includes(m)) this.tell(m, { is: 'state', game: t.game, seat, view: rules.view(t.state, seat, now) }); });
    const r = rules.result(t.state);
    if (!r) return;
    t.phase = 'end';
    const reward = PARTY[t.game].reward, winners = r.winners.map((s) => t.seats[s]).filter((m) => t.people.includes(m));
    const send = (prize: Record<string, number>) => { t.result = { winners: winners.map((m) => m.id), prize }; this.show(t); };
    if (!reward || !r.fair || !winners.length) return send({});
    void Promise.all(winners.map((m) => this.won(m.uid, t.game).then((n) => [m.id, n] as const, (e: Error) => { console.error('party', e.message); return [m.id, 0] as const; })))
      .then((paid) => send(Object.fromEntries(paid)));
  }

  /** The host asks for `n` computer guests (never more than the table has room for); they join the smaller team. */
  private fill(t: Table, n: number): void {
    const info = PARTY[t.game];
    if (!info.bots || !Number.isInteger(n)) return;
    const want = Math.max(0, Math.min(n, MOST_BOTS, info.max - t.people.length));
    while (t.bots.length > want) t.teams.delete(t.bots.pop()!);
    while (t.bots.length < want) {
      const name = NAMES.find((x) => !t.bots.some((b) => b.card.nick === x)) ?? `Бот ${t.bots.length + 1}`;
      const bot = { id: `bot:${randomBytes(4).toString('hex')}`, uid: 'bot', hall: t.hall, card: { nick: name }, send: () => undefined } as unknown as Member;
      const a = [...t.teams.values()].filter((x) => x === 0).length;
      t.bots.push(bot); t.teams.set(bot, a <= t.teams.size - a ? 0 : 1);
    }
  }

  /** Every computer guest whose turn to think has come makes one move. A bot never keeps an idle table alive. */
  private play(t: Table, now: number): boolean {
    const think = BOTS[t.game];
    if (!think || !t.bots.length) return false;
    let moved = false;
    t.seats.forEach((m, seat) => {
      if (!t.bots.includes(m) || now < (t.botAt[seat] ?? 0)) return;
      t.botAt[seat] = now + 1500 + this.rand() * 3000;
      const s = t.state as { idle?: number }, idle = s.idle, move = think(t.state as never, seat, this.rand);
      if (move && RULES[t.game].act(t.state, seat, move, now)) { moved = true; if (idle !== undefined) s.idle = idle; }
    });
    return moved;
  }

  private show(t: Table): void {
    const people = [...t.people, ...t.bots].map((m) => ({ id: m.id, name: this.name(m), team: t.teams.get(m) ?? 0, seat: t.seats.indexOf(m) }));
    const seats = t.seats.map((m) => ({ id: m.id, name: this.name(m) }));
    for (const m of t.people) this.tell(m, { is: 'table', me: m.id, table: { id: t.id, game: t.game, phase: t.phase, host: t.host.id, code: t.code, opts: t.opts, people, seats, result: t.result } });
  }

  private tick(): void {
    const now = this.clock();
    let live = false;
    for (const t of this.tables.values()) {
      if (t.phase !== 'play') continue;
      live = true;
      // Clocks on the screen count down by themselves; a view goes out only when something changed.
      const moved = RULES[t.game].tick(t.state, now), played = this.play(t, now);
      if (moved || played) this.after(t, now);
    }
    if (!live) this.close();
  }
}
