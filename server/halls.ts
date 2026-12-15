import { BIKES, STATIONS, createNav, parkAt, type BikeState } from '../src/game/layout';
import type { InteriorFloor } from '../src/game/interior';
import { dress } from '../src/game/wear';
import { sanitizeGear, type Gear } from '../src/game/upgrades';
import { sanitizeAppearance } from '../src/models/look';
import { isRude } from '../src/game/names';
import { CHAT_HISTORY, cleanChat, type ChatLine } from '../src/game/chat';
import { SONG_LIMIT } from '../src/game/queue';
import { SONGS as PIANO_SONGS, songLength, type Song as PianoSong } from '../src/game/piano';
import { MENU } from '../src/game/content';
import { judgeMix } from '../src/game/logic';
import { BAR_LINE, BAR_WAIT, type BarOrder, type BarResult, type BarTicket } from '../src/game/barorders';
import { behindCounter } from '../src/game/barman';
import { PUMP, dropPlayer, isBeer, loadLift, openPump, pickPart, pumpView, takePump, tickPump, type Pump, type PumpEnd } from '../src/game/pump';
import { checkMove, type Last } from '../src/game/raid/move';
import { PLAYER, RAID } from '../src/game/raid/rules';
import { RAID_BASE, Raids } from './raid';
import { RaidGame } from './raidgame';
import { RaidLobby } from './raidlobby';
import { RaidRound, type MatchResult } from './raidround';
import { ROUND } from '../src/game/raid/round';
import { isRoleId } from '../src/game/raid/roles';
import { EMPTY_STATS, type PlayerStats } from '../src/game/ranks';
import { sanitizeRaidGear } from '../src/game/raid/bench';
import { MIRROR_SEED, raidBlocked, spawns } from '../src/game/raid/arena';
import { FIND, PICK_SLACK, cellAt, depthOf, findById, mazeDay, mazePianoNear, mazeSeed, nearRooms, roomKind, type Cell } from '../src/game/maze';
import { randomUUID } from 'node:crypto';
import { Playlist, SingLine, type LibTrack, type Song } from './songs';
import { mayEnter, viewOf, type RoomView, type StoredRoom } from './rooms';

/** Halls of players' rooms are numbered from here up, apart from the halls of the main bar. */
export const ROOM_BASE = 100000;
/** How long a player's hall is kept in mind after they drop out, how long after a start the browser's word for it is taken, and the highest hall it may name. */
const BACK_FOR = 120_000, RESTART_FOR = 60_000, HINT_MAX = 500;
/** A hall never holds more than this. */
export const HALL_SIZE = 24;
/** Players are spread so that every hall stays near this many: a new hall opens only when all others have reached it. */
export const HALL_TARGET = 10;
/** Milliseconds between two notices of who came in (or went out): more arrivals in between are told in one line. */
export const COMING_GAP = 2000;
/** What the database knows about a player and others may see. */
export interface Card { nick: string | null; aura: number; owned: string[]; /** Levels of upgraded smoking things (game/upgrades). */ gear?: Gear; admin?: boolean; /** A VIP player: a gem by the name. */ vip?: boolean }
/** The name, the rating and paid clothes come from the server, whatever the browser says. */
export const clothe = (look: unknown, c: Card) => {
  const l = dress(sanitizeAppearance(look), c.owned);
  // The pet's name is held to the same rule against rude words as a nickname.
  if (l.petName && isRude(l.petName)) delete l.petName;
  return { ...l, name: c.nick ?? 'Гість', aura: c.aura, admin: c.admin ? true : undefined, vip: c.vip ? true : undefined, gear: sanitizeGear(c.gear) };
};
/** An order the server handed out for a computer guest's drink: it can be served once, and not at the very moment it was made. */
export interface Order { drink: string; at: number }
/** What the server keeps of somebody in Задзеркалля: the room they are in, the rooms they have been to today and their deepest. */
export interface MazeTrail { cell: Cell; seen: Set<string>; deepest: number; flips: Set<string>; seed: number }
export interface Member { /** In a raid: which one, the last place the server accepted and how many reports in a row it refused. */ raid?: { run: number; last: Last | null; bad: number; /** Where this body began, and which team of the raid it is in. */ start: { x: number; z: number }; team: number }; /** In the maze: see MazeTrail. */ maze?: MazeTrail; /** A move to another room is being looked up; and when the last one began. */ going?: boolean; goAt?: number; chat?: { n: number; at: number; drop?: number }; /** When a move to another floor was last counted. */ floorAt?: number; orders?: Map<string, Order>; /** When the singer's song reached the hall in this turn: a turn that never sang is not paid. */ sang?: number; av?: { mic: boolean; ear: boolean }; card: Card; id: string; uid: string; look: object; last: object | null; hall: number; send: (text: string) => void; budget: number; at: number; ball?: number; /** A song being played for pay: the server follows the notes itself. */ piano?: { song: PianoSong; i: number; wrong: number; t0: number }; song?: { title: string; artist: string; url: string; off: number; sec: number; since: number } | null }
type Message = Record<string, unknown>;
/** One hall's first counter: who stood behind it (the first still there takes the orders), the line, and who was last shown it. */
interface Bar { staff: string[]; orders: (BarOrder & { guest: string; at: number })[]; shown: string }
/** Refusals travel like those raised in the database. */
const refuse = (code: string) => Object.assign(new Error(code), { code: 'P0001' });
/** How often a raid is stepped, in ms, and how often the extraction game inside it. A body in a raid reports ten times a second and shoots four, so its budget of messages is larger than in the bar. */
export const RAID_STEP = 50, GAME_STEP = 200;
export const RAID_BUDGET = { cap: 30, rate: 20 } as const;
/** The chat's own budget: one line a second, three in a burst. */
export const CHAT_RATE = 1, CHAT_BURST = 3;
/** A turn at the microphone pays only after the song had been heard in the hall for this long (seconds). */
export const SING_MIN = 20;
/** Open orders per player, how long one stays good, and how soon after it was made it may be served (milliseconds). */
export const ORDERS_OPEN = 8, ORDER_TTL = 10 * 60_000, ORDER_MIN_AGE = 3000;
/** What one hall has besides people: the music machine's playlist and the karaoke line. */
interface Room { play: Playlist; sing: SingLine }
type Place = { x: number; z: number; yaw: number; tx: number; tz: number; floor: InteriorFloor };
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0);
/** Centimetres are all anybody can see, and every digit less is a digit less to send to everyone in the hall. */
const cm = (v: number) => Math.round(v * 100) / 100;
/** 'city' passes through as a cast so the server can store it in m.last and broadcast pose='away'; old clients fall back to 'ground'. */
const floor = (v: unknown): InteriorFloor => v === 'upper' || v === 'basement' || v === 'maze' ? v : v === 'city' ? ('city' as unknown as InteriorFloor) : 'ground';
/** The maze has no edge; its rooms reach far, so a place there is allowed much further out than in the bar. */
const FAR_OUT = 100_000;

/** The street is the same in every hall, however large its room is. */
const street = createNav(0);

/** Who is in which hall, and who hears whom. Kept in memory: one server process runs the whole bar. */
export class Halls {
  private bikes = new Map<number, BikeState[]>();
  private halls = new Map<number, Map<string, Member>>();
  /** Players' rooms that have somebody in them: hall number by room id, and the room by hall number. */
  private byRoom = new Map<string, number>(); private roomAt = new Map<number, RoomView>();
  /** Finds a room in the database; the app sets it. */
  findRoom: (id: string) => Promise<StoredRoom | null> = () => Promise.resolve(null);
  private rooms = new Map<number, Room>();
  /** Songs being paid for right now, so two quick taps cannot get past the limit. */
  private pending = new Map<string, number>();
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Called for a paid song that will never play (the hall emptied): the server gives the money back. */
  refund: (uid: string, song: number) => void = () => undefined;
  /** Pays for a song played on the piano; answers with the amount (0 when it was paid a moment ago). */
  /** Somebody who sits with this player at one game table or in one game for two, in whatever hall (set by the app). */
  mate: (m: Member, id: string) => Member | undefined = () => undefined;
  pianoPay: (uid: string, kind: string) => Promise<number> = () => Promise.resolve(0);
  /** Pays for a song sung on the karaoke stage, and for a drink served against an order the server handed out. Each answers with the amount (0 when refused). */
  karaokePay: (uid: string) => Promise<number> = () => Promise.resolve(0);
  servePay: (uid: string, kind: 'serve_perfect' | 'serve_ok') => Promise<number> = () => Promise.resolve(0);
  /** A real guest's drink was mixed by a real player: the guest pays (the answer is null, or why not), then the mixer is paid. */
  sell: (uid: string, drink: string) => Promise<string | null> = () => Promise.resolve('no_item');
  tendPay: (uid: string, kind: 'tend_perfect' | 'tend_ok', drink: string) => Promise<number> = () => Promise.resolve(0);
  private bars = new Map<number, Bar>();
  /** The beer pump of each hall of the main bar (game/pump), how soon a new one first breaks, and what mending it pays (0 when refused). */
  private pumps = new Map<number, Pump>();
  /** Raids (game/raid): open only when this is on (env RAID_ON=1 in server/app.ts). */
  raids = new Raids();
  raidOn = false;
  /** City-ride mode (env CITY_ON=1 in server/app.ts). When off, floor:'city' messages from the client are ignored. */
  cityOn = false;
  /** What a raid is: 'extraction' (the old raid for four teams) or 'round' (attack and defence in the mirror bar, three against three). */
  raidMode: 'extraction' | 'round' = 'extraction';
  /** The role a player chose, what they have done in the bar (for the roles it opens), a saved choice, and the prize of a won match. */
  roleOf: (uid: string) => Promise<string | null> = () => Promise.resolve(null);
  roleSave: (uid: string, role: string | null) => Promise<unknown> = () => Promise.resolve();
  statsOf: (uid: string) => Promise<PlayerStats> = () => Promise.resolve(EMPTY_STATS);
  roundPay: (uid: string) => Promise<number> = () => Promise.resolve(0);
  /** Whether a raid with too few teams is filled up with bots (tests switch it off to be alone). */
  raidBots = true;
  /** Whether raids tick by themselves (the app turns it on; tests call raidTick with their own clock). */
  raidAuto = false;
  private raidTimer: ReturnType<typeof setInterval> | null = null;
  private raidAt = 0;
  /** Pays a raid's exit reward; answers with the amount (0 when refused). */
  raidPay: (uid: string) => Promise<number> = () => Promise.resolve(0);
  /** Keeps the scrap of a body that got out of a raid, and tells what levels of the workbench a player has. */
  raidBank: (uid: string, scrap: number) => Promise<unknown> = () => Promise.resolve();
  raidGear: (uid: string) => Promise<unknown> = () => Promise.resolve({});
  pumpFirst = PUMP.first;
  /** The beer pump breaks only when this is on (env PUMP_ON=1 in server/app.ts); off, the bar works as before. */
  pumpOn = false;
  pumpPay: (uid: string) => Promise<number> = () => Promise.resolve(0);
  /** Something a player did that the server saw itself: a move to another floor, a flood of chat lines. */
  onAct: (uid: string, kind: string) => void = () => undefined;
  /** Pays a find picked up in the maze (game/maze); answers 'ok', 'have' (picked up before), 'limit' (the day's limit) or 'no'. */
  mazePay: (uid: string, day: number, id: string, kind: string, stars: number) => Promise<{ state: string; stars?: number; finds?: Record<string, number>; got?: number; today?: number; today_stars?: number }> = () => Promise.resolve({ state: 'no' });
  /** Keeps a new deepest room; whether two players are friends (only friends may join each other in the maze). The app sets both. */
  mazeDepth: (uid: string, depth: number) => void = () => undefined;
  areFriends: (a: string, b: string) => Promise<boolean> = () => Promise.resolve(false);
  /** The finds a player has already picked up today, so they do not come back after a reload. */
  mazeMine: (uid: string, day: number) => Promise<string[]> = () => Promise.resolve([]);
  /** Today's maze, and the rare finds already taken in each hall (they are one for the hall). */
  private seed = mazeSeed();
  private taken = new Map<number, Set<string>>();
  /** Messages delivered and received so far, and what the once-a-second tick has cost; the load test reads them. */
  sent = 0; received = 0; ticks = 0; tickMs = 0; tickMax = 0;
  /** The last lines of the bar's chat: every hall shares one chat, and a newcomer reads what was said before. */
  private log: ChatLine[] = []; private lines = 0;
  /** The Christmas theme is on: only then do snowballs fly. Set by the app from the database. */
  winter = false;
  /** Development and staging: Christmas songs can be ordered at any time, as the ?xmas address already shows them. */
  anySeason = false;
  /** The bar's uploaded songs for the music machine; the server refreshes it when the admin changes the library. */
  library: LibTrack[] = [];
  /** The bar's own music runs on one clock for the whole bar, even while no hall has anybody in it: a reload picks the song up where it is. */
  radio = (() => { const r = new Playlist(); r.library = () => this.library; r.bar = () => this.bar; return r; })();
  /** The admin's bar playlist (server/library.ts barTracks). */
  bar: { mode: 'all' | 'list' | 'loop'; tracks: LibTrack[]; playing: boolean; volume: number } = { mode: 'all', tracks: [], playing: true, volume: 100 };
  /** The bar playlist changed: every hall drops its filler and starts the new choice now. */
  setBar(bar: Halls['bar'], at = Date.now()): void {
    // A new volume only reaches the browsers; a new choice of music starts it over.
    const same = JSON.stringify({ ...this.bar, volume: 0 }) === JSON.stringify({ ...bar, volume: 0 });
    this.bar = bar;
    if (!same) this.radio.restart(at);
    for (const [h, room] of this.rooms) { room.play.tick(at); this.music(h, at); }
  }
  /** The admin skips the bar's own song in every hall. @returns how many halls moved on. */
  skipBar(at = Date.now()): number {
    let n = 0;
    this.radio.skip(at);
    for (const [h, room] of this.rooms) if (room.play.tick(at)) { n++; this.music(h, at); }
    return n;
  }

  /** A line for everybody in every hall; rude words are starred out. */
  say(kind: ChatLine['kind'], from: string, raw: unknown, at = Date.now()): ChatLine | null {
    const text = cleanChat(raw).split(' ').map((w) => (isRude(w) ? '***' : w)).join(' ');
    if (!text) return null;
    const line: ChatLine = { id: ++this.lines, at, kind, from, text };
    this.log.push(line); if (this.log.length > CHAT_HISTORY) this.log.shift();
    this.broadcast({ t: 'c', ...line });
    return line;
  }
  /** A notice from the bar itself: somebody came in, a new visitor, somebody left. */
  notice(text: string): void { this.say('sys', '', text); }
  /** Who came in and went out since the last notice of that kind, and when that notice went out. A quiet bar hears each one at once;
   * a crowd arriving together gets one line a couple of seconds later instead of a flood that pushes the conversation off screen. */
  private comings = { in: { names: [] as string[], at: 0 }, out: { names: [] as string[], at: 0 } };
  private come(kind: 'in' | 'out', nick: string, at = Date.now()): void {
    const c = this.comings[kind];
    if (!c.names.length && at - c.at >= COMING_GAP) { c.at = at; this.notice(kind === 'in' ? `${nick} зайшов(-ла) у бар` : `${nick} вийшов(-ла) з бару`); } else c.names.push(nick);
  }
  private flushComings(at: number): void {
    for (const kind of ['in', 'out'] as const) {
      const c = this.comings[kind];
      if (!c.names.length || at - c.at < COMING_GAP) continue;
      const shown = c.names.slice(0, 3).join(', '), more = c.names.length > 3 ? ` і ще ${c.names.length - 3}` : '';
      this.notice(c.names.length === 1 ? (kind === 'in' ? `${shown} зайшов(-ла) у бар` : `${shown} вийшов(-ла) з бару`) : `${kind === 'in' ? 'Зайшли у бар' : 'Вийшли з бару'}: ${shown}${more}`);
      c.names = []; c.at = at;
    }
  }
  /** Once a second the music and the karaoke line move on by themselves. */
  start(): void { this.timer ??= setInterval(() => this.tick(), 1000); this.timer.unref(); }
  stop(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }
  broadcast(message: object): void {
    const text = JSON.stringify(message);
    for (const list of this.halls.values()) for (const member of list.values()) member.send(text);
  }
  /** Time passes in every hall; whoever's turn is over loses the microphone. */
  tick(at = Date.now()): void {
    const began = performance.now();
    this.flushComings(at);
    this.radio.tick(at);
    this.lobby.tick(at);
    // A new day, a new maze: everybody in it goes back up, and every hall's rare finds are back.
    const seed = mazeSeed(at);
    if (seed !== this.seed) { this.seed = seed; this.taken.clear(); const text = JSON.stringify({ t: 'ms', seed }); for (const [h, list] of this.halls) if (h < RAID_BASE) for (const member of list.values()) member.send(text); }
    // A raid whose time is up sends everybody in it back to the bar.
    for (const run of this.raids.over(at)) for (const member of [...(this.halls.get(run.hall)?.values() ?? [])]) { this.leaveRaid(member, 'time'); }
    // Every other second: where everybody in the maze is, room by room, for the markers of friends (each browser keeps its own friends).
    if (Math.floor(at / 1000) % 2 === 0) for (const list of this.halls.values()) {
      const inside = [...list.values()].filter((m) => m.maze);
      if (inside.length < 2) continue;
      const marks = inside.map((m) => ({ id: m.id, i: m.maze!.cell.i, j: m.maze!.cell.j }));
      for (const m of inside) m.send(JSON.stringify({ t: 'mm', list: marks.filter((k) => k.id !== m.id) }));
    }
    // Before the bar line, so beer waiting there is refused rather than sent to be bought.
    for (const [h, pump] of this.pumps) {
      const what = tickPump(pump, at);
      if (!what) continue;
      if (what === 'broke') this.dryCounter(h);
      this.pumped(h, at, what === 'broke' ? undefined : what);
    }
    for (const [h, bar] of this.bars) {
      const late = bar.orders.filter((o) => at - o.at >= BAR_WAIT);
      for (const o of late) this.ticket(h, o.guest, { state: 'self', drink: o.drink });
      if (late.length) bar.orders = bar.orders.filter((o) => !late.includes(o));
      if (late.length || (this.keeper(h)?.id ?? '') !== bar.shown) this.counter(h);
    }
    for (const [h, room] of this.rooms) {
      const singer = room.sing.singer?.id, moved = room.sing.tick(at), played = room.play.tick(at);
      if (moved) this.mute(h, singer, room);
      if (moved) this.line(h, at);
      if (played) this.music(h, at);
    }
    const took = performance.now() - began; this.ticks++; this.tickMs += took; this.tickMax = Math.max(this.tickMax, took);
  }
  /** Whether this player stands in a bar whose pump is broken: no beer is sold to them. */
  dry(uid: string): boolean { return this.of(uid).some((m) => this.pumps.get(m.hall)?.broken); }
  /** The pump changed: every player of the hall is told their own view of it. */
  private pumped(h: number, at: number, end?: PumpEnd, names?: string[]): void {
    const pump = this.pumps.get(h);
    if (pump) for (const m of this.halls.get(h)?.values() ?? []) m.send(JSON.stringify({ t: 'pp', ...pumpView(pump, m.id, at), end, names }));
  }
  /** Beer already waiting in the line cannot be poured any more. */
  private dryCounter(h: number): void {
    const bar = this.bars.get(h);
    if (!bar?.orders.some((o) => isBeer(o.drink))) return;
    for (const o of bar.orders) if (isBeer(o.drink)) this.ticket(h, o.guest, { state: 'no', drink: o.drink, error: 'no_beer' });
    bar.orders = bar.orders.filter((o) => !isBeer(o.drink));
    this.counter(h);
  }
  /** A move in the cellar: checked against where the player last said they are. */
  private mend(m: Member, p: Message, now: number): void {
    const pump = this.pumps.get(m.hall), at = m.last as Place | null;
    if (!pump?.broken || !at) return;
    if (p.do === 'take') {
      if (takePump(pump, m.id, now)) this.pumped(m.hall, now); else m.send(JSON.stringify({ t: 'pp', ...pumpView(pump, m.id, now) }));
    } else if (p.do === 'pick') {
      if (pickPart(pump, m.id, Number(p.part), at, now)) this.pumped(m.hall, now);
    } else if (p.do === 'load') {
      const { loaded, paid } = loadLift(pump, m.id, at, now);
      if (!loaded) return;
      const team = (paid ?? []).map((id) => this.halls.get(m.hall)?.get(id)).filter((o): o is Member => !!o);
      this.pumped(m.hall, now, paid && 'fixed', paid && team.map((o) => o.card.nick ?? 'Гість'));
      for (const o of team) void this.pumpPay(o.uid).then((pay) => { o.send(JSON.stringify({ t: 'pw', pay })); this.onAct(o.uid, 'pump_fixed'); }).catch((e: Error) => console.error('pump', e.message));
    }
  }
  /** The player who takes the orders now: the first who stood behind the counter and still does. */
  private keeper(h: number): Member | undefined {
    const list = this.halls.get(h);
    return this.bars.get(h)?.staff.map((id) => list?.get(id)).find((m) => { const at = m?.last as Place | null | undefined; return !!at && at.floor === 'ground' && behindCounter(at); });
  }
  private ticket(h: number, to: string, t: BarTicket): void { this.halls.get(h)?.get(to)?.send(JSON.stringify({ t: 'bo', ...t })); }
  /** The line changed, or who serves it: the keeper sees it, the others behind the counter see nothing, and every guest their place.
   * With nobody behind the counter every waiting guest gets the drink the usual way. */
  private counter(h: number): void {
    const bar = this.bars.get(h), list = this.halls.get(h);
    if (!bar) return;
    const keeper = this.keeper(h);
    bar.shown = keeper?.id ?? '';
    if (!keeper) { for (const o of bar.orders) this.ticket(h, o.guest, { state: 'self', drink: o.drink }); bar.orders = []; }
    for (const id of bar.staff) list?.get(id)?.send(JSON.stringify({ t: 'bq', orders: id === keeper?.id ? bar.orders.map(({ id: n, name, drink }) => ({ id: n, name, drink })) : [] }));
    bar.orders.forEach((o, i) => this.ticket(h, o.guest, { state: 'wait', drink: o.drink, place: i + 1, by: keeper!.card.nick ?? 'Гість' }));
    if (!bar.staff.length) this.bars.delete(h);
  }
  /** Leaves the counter and the line: on going home, to another hall, or away from the counter. */
  private unbar(m: Member): void {
    const bar = this.bars.get(m.hall);
    if (!bar) return;
    bar.staff = bar.staff.filter((id) => id !== m.id);
    bar.orders = bar.orders.filter((o) => o.guest !== m.id);
    this.counter(m.hall);
  }
  /** The keeper's mix for the first guest it fits: the server judges it, charges the guest and pays the keeper. */
  private tended(m: Member, p: Message, now: number): void {
    const bar = this.bars.get(m.hall), answer = (r: BarResult) => m.send(JSON.stringify({ t: 'bs', ...r }));
    const o = this.keeper(m.hall) === m ? bar?.orders.find((x) => x.id === p.id) : undefined;
    const guest = o && this.halls.get(m.hall)?.get(o.guest);
    if (!bar || !o || !guest) return answer({ state: 'gone', pay: 0, perfect: false, name: '' });
    const grade = now - o.at < ORDER_MIN_AGE ? null : judgeMix(MENU.find((c) => c.id === o.drink)!, { base: String(p.base), mixer: String(p.mixer), garnish: String(p.garnish) });
    const perfect = grade === 'serve_perfect', who = { perfect, name: o.name };
    if (!grade) return answer({ state: 'redo', pay: 0, ...who });
    // Out of the line before the money moves, so one order is never sold twice.
    bar.orders = bar.orders.filter((x) => x !== o);
    this.counter(m.hall);
    void this.sell(guest.uid, o.drink).then(async (error) => {
      guest.send(JSON.stringify({ t: 'bo', ...(error ? { state: 'no', error } : { state: 'served' }), drink: o.drink }));
      if (error) return answer({ state: 'no', pay: 0, ...who });
      answer({ state: 'ok', pay: await this.tendPay(m.uid, perfect ? 'tend_perfect' : 'tend_ok', o.drink), ...who });
    }).catch((e: Error) => console.error('tend', e.message));
  }
  /** The singer's song stops for everybody when the turn is no longer theirs. */
  private mute(h: number, was: string | undefined, room: Room): void {
    if (!was || room.sing.singer?.id === was) return;
    const m = this.halls.get(h)?.get(was);
    if (m) m.sang = undefined;
    if (m?.song) { m.song = null; this.tell(m, { t: 'k', id: m.id, on: false }); }
  }
  private music(h: number, at: number): void { for (const m of this.halls.get(h)?.values() ?? []) m.send(JSON.stringify(this.rooms.get(h)!.play.view(at, m.uid))); }
  private line(h: number, at: number): void { for (const m of this.halls.get(h)?.values() ?? []) m.send(JSON.stringify(this.rooms.get(h)!.sing.view(at, m.id))); }

  /** Reserves a place for a song somebody is about to pay for. Throws when the limit is reached or they are not in a hall. */
  reserve(uid: string): void {
    const m = this.of(uid)[0], room = m && this.rooms.get(m.hall);
    if (!room) throw refuse('no_hall');
    if (room.play.count(uid) + (this.pending.get(uid) ?? 0) >= SONG_LIMIT) throw refuse('queue_full');
    this.pending.set(uid, (this.pending.get(uid) ?? 0) + 1);
  }
  /** The song is paid: it joins the playlist of the hall its buyer is in. @returns false when there is no hall any more (the server then refunds). */
  enqueue(uid: string, song: Omit<Song, 'uid' | 'by'>, at = Date.now()): boolean {
    this.release(uid);
    const m = this.of(uid)[0], room = m && this.rooms.get(m.hall);
    if (!m || !room) return false;
    room.play.add({ ...song, uid, by: m.card.nick ?? 'Гість' }, at); this.music(m.hall, at);
    return true;
  }
  /** Somebody's payment failed. */
  release(uid: string): void { const n = (this.pending.get(uid) ?? 1) - 1; if (n > 0) this.pending.set(uid, n); else this.pending.delete(uid); }
  /** How many songs are being paid for right now; empty when nothing is in flight. */
  get paying(): number { return this.pending.size; }

  /** The public hall each player left a moment ago, oldest first. */
  private left = new Map<string, { hall: number; at: number }>();
  private readonly born = Date.now();
  /**
   * The hall a player who lost the connection goes back to, or undefined for the usual choice. The server's own memory decides.
   * After a restart that memory is empty, so for a minute the browser's word is taken: it can only name a hall, and only then.
   */
  back(uid: string, hint: unknown, now = Date.now()): number | undefined {
    const room = (h: number) => [...(this.halls.get(h)?.values() ?? [])].filter((o) => o.uid !== uid).length < HALL_SIZE;
    const seen = this.left.get(uid), kept = this.of(uid).find((m) => m.hall < ROOM_BASE)?.hall ?? (seen && now - seen.at < BACK_FOR ? seen.hall : undefined);
    if (kept !== undefined) return this.halls.has(kept) && room(kept) ? kept : undefined;
    if (now - this.born > RESTART_FOR || !Number.isInteger(hint)) return undefined;
    const h = hint as number;
    return h >= 1 && h <= HINT_MAX && room(h) ? h : undefined;
  }
  /** The emptiest hall that is still below the target; a new one (lowest free number) opens when every hall has reached it. */
  join(m: Member, into?: { hall: number; room?: RoomView; raid?: { seed: number; x: number; z: number; yaw: number; endsAt: number; radius: number; mode?: 'round' } }, quiet = false): void {
    let best = 0, fewest = HALL_TARGET;
    if (into) best = into.hall;
    else for (const [h, list] of this.halls) if (h < ROOM_BASE && (list.size < fewest || (list.size === fewest && best && h < best))) { best = h; fewest = list.size; }
    if (!best) { best = 1; while (this.halls.has(best)) best++; }
    const list = this.halls.get(best) ?? new Map<string, Member>();
    this.halls.set(best, list.set(m.id, m)); m.hall = best;
    const room = this.rooms.get(best) ?? { play: new Playlist(), sing: new SingLine() }; room.play.library = () => this.library; room.play.bar = () => this.bar; room.play.radio = () => { this.radio.tick(Date.now()); return this.radio.now; }; this.rooms.set(best, room);
    room.play.tick(Date.now());
    if (!this.bikes.has(best)) this.bikes.set(best, BIKES.map((b, id) => ({ ...b, id, by: null })));
    if (into?.room) { this.byRoom.set(into.room.id, best); this.roomAt.set(best, into.room); }
    // A player's room has no pump.
    if (this.pumpOn && best < ROOM_BASE && !this.pumps.has(best)) this.pumps.set(best, openPump(Date.now(), this.pumpFirst));
    m.send(JSON.stringify({ t: 'hall', hall: best, maze: { seed: this.seed, gone: [...(this.taken.get(best) ?? [])] }, ...(into?.room ? { room: into.room } : {}), ...(into?.raid ? { raid: into.raid } : {}), me: m.id, people: list.size, bikes: this.bikes.get(best), others: [...list.values()].filter((o) => o !== m).map((o) => ({ ...o.last, id: o.id, a: o.look, av: o.av })) }));
    if (this.raidOn && best < ROOM_BASE) this.lobby.tell(m, Date.now());
    this.tell(m, { t: 'in', id: m.id, a: m.look, people: list.size });
    void this.mazeMine(m.uid, mazeDay()).then((ids) => { if (ids.length) m.send(JSON.stringify({ t: 'mine', ids })); }, () => undefined);
    m.send(JSON.stringify(room.play.view(Date.now(), m.uid))); m.send(JSON.stringify(room.sing.view(Date.now(), m.id)));
    // Whoever is singing right now: the newcomer joins the song where it has got to.
    m.send(JSON.stringify({ t: 'ch', lines: this.log }));
    // The browser starts each hall with a working pump, so only a broken one is news.
    const pump = this.pumps.get(best);
    if (pump?.broken) m.send(JSON.stringify({ t: 'pp', ...pumpView(pump, m.id, Date.now()) }));
    if (!quiet) this.come('in', m.card.nick ?? 'Гість');
    for (const o of list.values()) if (o !== m && o.song && Date.now() - o.song.since < (Math.max(30, o.song.sec) + 1) * 1000) m.send(JSON.stringify({ t: 'k', id: o.id, on: true, ...o.song, since: undefined, ago: (Date.now() - o.song.since) / 1000 }));
  }
  leave(m: Member, quiet = false): void {
    const list = this.halls.get(m.hall);
    if (!list?.delete(m.id)) return;
    if (!quiet && m.hall < ROOM_BASE) {
      const now = Date.now();
      this.left.delete(m.uid); this.left.set(m.uid, { hall: m.hall, at: now });
      for (const [uid, l] of this.left) { if (now - l.at < BACK_FOR) break; this.left.delete(uid); }
    }
    this.unbar(m);
    const pump = this.pumps.get(m.hall);
    if (pump && dropPlayer(pump, m.id)) this.pumped(m.hall, Date.now());
    m.song = null; this.tell(m, { t: 'k', id: m.id, on: false });
    const b = this.bikes.get(m.hall)?.find((o) => o.by === m.id); if (b) this.park(m, b, m.last as Place | null);
    this.tell(m, { t: 'out', id: m.id, people: list.size });
    if (!quiet) this.come('out', m.card.nick ?? 'Гість');
    const room = this.rooms.get(m.hall);
    if (m.maze && m.maze.deepest > 0) this.mazeDepth(m.uid, m.maze.deepest);
    this.raids.get(m.hall)?.game?.remove(m);
    this.raids.get(m.hall)?.round?.release(m.id);
    this.lobby.drop(m, Date.now());
    m.maze = undefined; m.raid = undefined;
    if (!list.size) {
      this.raids.close(m.hall);
      this.taken.delete(m.hall); this.bars.delete(m.hall); this.pumps.delete(m.hall);
      for (const s of room?.play.queue ?? []) this.refund(s.uid, s.id);
      this.halls.delete(m.hall); this.rooms.delete(m.hall); this.bikes.delete(m.hall);
      const open = this.roomAt.get(m.hall); if (open) { this.byRoom.delete(open.id); this.roomAt.delete(m.hall); }
    } else if (room?.sing.has(m.id)) { room.sing.leave(m.id, Date.now()); this.line(m.hall, Date.now()); }
  }
  /** Moves a player to the main bar (`room` is 'main') or into a player's room, if they may enter. The answer is a `hall` message, or `{ t: 'go', error }`. */
  private go(m: Member, room: unknown, token: unknown, now: number): void {
    const no = (error: string) => m.send(JSON.stringify({ t: 'go', error }));
    if (m.going || now - (m.goAt ?? 0) < 1000) return no('too_fast');
    if (room === 'main' || room === undefined) { if (m.hall >= ROOM_BASE) { this.leave(m, true); this.join(m, undefined, true); } return; }
    if (typeof room !== 'string' || !/^[0-9a-f-]{36}$/.test(room)) return no('no_room');
    m.going = true; m.goAt = now;
    void this.findRoom(room).then((found) => {
      if (!found) return no('no_room');
      if (!mayEnter(found, m.uid, token)) return no('no_access');
      const open = this.byRoom.get(found.id);
      if (open === m.hall) return;
      if (open !== undefined && (this.halls.get(open)?.size ?? 0) >= HALL_SIZE) return no('full');
      let hall = open ?? ROOM_BASE;
      if (open === undefined) while (this.halls.has(hall)) hall++;
      this.leave(m, true); this.join(m, { hall, room: viewOf(found) }, true);
    }, () => no('no_room')).finally(() => { m.going = false; });
  }
  /** The owner saved their room: everybody in it is sent the new drawing. */
  roomChanged(room: RoomView & { id: string }): void {
    const hall = this.byRoom.get(room.id); if (hall === undefined) return;
    const view = { id: room.id, name: room.name, owner: this.roomAt.get(hall)!.owner, layout: room.layout, style: room.style };
    this.roomAt.set(hall, view);
    const text = JSON.stringify({ t: 'room', room: view });
    for (const o of this.halls.get(hall)?.values() ?? []) o.send(text);
  }
  /** The owner deleted the room, or changed who may enter it: guests are sent back to the main bar (the owner too, when it is gone). */
  roomClosed(owner: string, gone: boolean): void {
    for (const [hall, view] of [...this.roomAt]) {
      if (view.owner !== owner) continue;
      for (const o of [...(this.halls.get(hall)?.values() ?? [])]) {
        if (o.uid === owner && !gone) continue;
        o.send(JSON.stringify({ t: 'go', error: 'closed' })); this.leave(o, true); this.join(o, undefined, true);
      }
    }
  }
  private tell(from: Member, what: Message): void {
    const text = JSON.stringify(what);
    for (const o of this.halls.get(from.hall)?.values() ?? []) if (o !== from) { o.send(text); this.sent++; }
  }

  /** The bicycle stays where its rider left it; without a believable place it goes back to its stand. */
  private park(m: Member, b: BikeState, at: Omit<Place, 'tx' | 'tz'> | null): void {
    const last = m.last as Place | null, near = at && last && Math.hypot(at.x - last.x, at.z - last.z) < 8;
    Object.assign(b, near ? { ...parkAt(street, at), yaw: at.yaw } : BIKES[b.id], { by: null });
    this.tell(m, { t: 'b', ...b });
  }

  /** One note of a song played for pay: the right one moves on, a wrong one counts against the player. At the end the server grades the play itself. */
  private graded(m: Member, midi: number, now: number): void {
    const r = m.piano!;
    if (midi !== r.song.notes[r.i]?.midi) { r.wrong++; return; }
    if (++r.i < r.song.notes.length) return;
    m.piano = undefined;
    // Nobody plays a song faster than it is written: a run in much less than its length is not a play.
    const ok = r.song.notes.length / (r.song.notes.length + r.wrong), fast = (now - r.t0) / 1000 < songLength(r.song) * 0.7;
    const grade = fast ? null : ok >= 0.95 ? 'perfect' : ok >= 0.85 ? 'good' : ok >= 0.7 ? 'ok' : null;
    if (!grade) return void m.send(JSON.stringify({ t: 'pr', pay: 0, grade: 'none' }));
    void this.pianoPay(m.uid, `piano_${grade}`).then((pay) => m.send(JSON.stringify({ t: 'pr', pay, grade })), () => undefined);
  }

  /** Everything a browser says is checked here; the sender's id always comes from the server. */
  receive(m: Member, raw: string, now = Date.now()): void {
    // A body in a raid sends its place several times a second and shoots: it has a bigger budget.
    m.budget = Math.min(m.raid ? RAID_BUDGET.cap : 12, m.budget + ((now - m.at) / 1000) * (m.raid ? RAID_BUDGET.rate : 5)); m.at = now;
    // A piano note or a few recognised words are small and come in bursts: they cost a quarter of an ordinary message.
    this.received++;
    if (raw.length > 7000 || m.budget < 1) return;
    m.budget -= raw.startsWith('{"t":"n"') || raw.startsWith('{"t":"say"') ? 0.25 : 1;
    let p: Message;
    try { p = JSON.parse(raw) as Message; } catch { return; }
    if (p?.t === 's' && m.raid) {
      this.raidMove(m, p, now);
    } else if (m.raid && (p?.t === 'rf' || p?.t === 'rr' || p?.t === 'rv' || p?.t === 'ra' || p?.t === 'rh') && this.raids.get(m.hall)?.round) {
      this.roundMessage(m, p, now);
    } else if (m.raid && (p?.t === 'rf' || p?.t === 'rr' || p?.t === 'ru' || p?.t === 'rg' || p?.t === 'rv')) {
      const g = this.raids.get(m.hall)?.game;
      if (p.t === 'rf') g?.fire(m, p.yaw, now); else if (p.t === 'rr') g?.reload(m, now); else if (p.t === 'ru') g?.use(m, p.what, p.yaw, p.d, now); else if (p.t === 'rg') g?.grab(m, p.id); else g?.switch(m, p.w);
    } else if (p?.t === 'rq') {
      if (!this.raidOn) return;
      if (p.do === 'roles') void this.roleOf(m.uid).then((r) => m.send(JSON.stringify({ t: 'ro', role: isRoleId(r) ? r : null })), () => undefined);
      else if (p.do === 'role') { const w = p.role ?? p.to, r = isRoleId(w) ? w : null; void this.roleSave(m.uid, r).then(() => m.send(JSON.stringify({ t: 'ro', role: r })), () => undefined); }
      else if (p.do === 'solo') this.enterRaid(m, now); else if (!m.raid && m.hall < ROOM_BASE) this.lobby.ask(m, p, now);
    } else if (p?.t === 's') {
      const rawFloor = String(p.floor ?? '');
      // City-ride: guard with the flag; broadcast pose='away' so other clients hide the player.
      if (rawFloor === 'city' && !this.cityOn) return;
      const was = (m.last as { floor?: string } | null)?.floor, to = floor(p.floor);
      const isCity = (to as string) === 'city';
      // A new floor counts once a minute at most, so running up and down the stairs adds nothing. City floor is not counted.
      if (was && to !== was && !isCity && (to as string) !== 'ground' && now - (m.floorAt ?? 0) > 60_000) { m.floorAt = now; this.onAct(m.uid, `floor_${to}`); }
      const deep = (to as string) === 'maze', wx = deep ? FAR_OUT : 60, wz = deep ? FAR_OUT : 30;
      m.last = { x: cm(num(p.x, wx)), z: cm(num(p.z, wz)), tx: cm(num(p.tx, wx)), tz: cm(num(p.tz, wz)), yaw: cm(num(p.yaw, 50)), h: cm(Math.abs(num(p.h, 1))), floor: to, pose: String(p.pose).slice(0, 12), held: String(p.held ?? '').slice(0, 48), ...(typeof p.st === 'number' ? { st: cm(num(p.st, 3.8)) } : {}) };
      if (deep) this.walked(m, was === 'maze', now); else { if (m.maze && m.maze.deepest > 0) this.mazeDepth(m.uid, m.maze.deepest); m.maze = undefined; this.tell(m, { t: 's', id: m.id, ...m.last }); }
    } else if (p?.t === 'hb') {
      m.send('{"t":"hb"}');
    } else if (p?.t === 'go') {
      this.go(m, p.room, p.token, now);
    } else if (p?.t === 'av') {
      // Whether this player has the microphone and the speakers on: everybody in the hall sees it on the name tag.
      m.av = { mic: p.mic === true, ear: p.ear !== false }; this.tell(m, { t: 'av', id: m.id, ...m.av });
    } else if (p?.t === 'c') {
      // The chat of the whole bar: the name always comes from the server. A line goes to every player, so it has a budget of its own.
      const c = m.chat ??= { n: CHAT_BURST, at: now };
      c.n = Math.min(CHAT_BURST, c.n + ((now - c.at) / 1000) * CHAT_RATE); c.at = now;
      // Every fifth line lost to the budget costs aura: one fast line is not a flood.
      if (c.n < 1) { c.drop = (c.drop ?? 0) + 1; if (c.drop % 5 === 0) this.onAct(m.uid, 'chat_flood'); return; }
      c.n--; c.drop = 0;
      this.say('say', m.card.nick ?? 'Гість', p.text, now);
    } else if (p?.t === 'say') {
      // What a player said aloud, written down by their own browser: heard by the hall, never kept.
      const text = cleanChat(p.text).split(' ').map((w) => (isRude(w) ? '***' : w)).join(' ');
      if (text) this.tell(m, { t: 'say', id: m.id, text, final: p.final !== false });
    } else if (p?.t === 'look' && p.a && typeof p.a === 'object') {
      m.look = clothe(p.a, m.card); this.tell(m, { t: 'look', id: m.id, a: m.look });
    } else if (p?.t === 'b') {
      const all = this.bikes.get(m.hall) ?? [], mine = all.find((o) => o.by === m.id), last = m.last as Place | null;
      if (p.on === undefined) { if (mine) { this.park(m, mine, { x: num(p.x, 60), z: num(p.z, 30), yaw: num(p.yaw, 50), floor: floor(p.floor) }); m.send(JSON.stringify({ t: 'b', ...mine })); } return; }
      const b = all.find((o) => o.id === p.on);
      // Only a free bicycle that stands next to the player, and only one at a time.
      if (!b || b.by || mine || !last || Math.min(Math.hypot(last.x - b.x, last.z - b.z), Math.hypot(last.tx - b.x, last.tz - b.z)) > 3) return;
      b.by = m.id; this.tell(m, { t: 'b', ...b }); m.send(JSON.stringify({ t: 'b', ...b }));
    } else if (p?.t === 'sb') {
      // A snowball: pure show for the hall. Winter only, on the street only, a few a second, a short throw.
      const last = m.last as Place | null;
      if (!this.winter || !last || now - (m.ball ?? 0) < 500) return;
      const x = num(p.x, 60), z = num(p.z, 30), tx = num(p.tx, 60), tz = num(p.tz, 30), ty = Math.max(0, Math.min(2, Math.abs(num(p.ty, 2))));
      if (z <= 5 || tz <= 5 || Math.hypot(tx - x, tz - z) > 14 || Math.hypot(last.x - x, last.z - z) > 4) return;
      m.ball = now; this.tell(m, { t: 'sb', id: m.id, x, z, tx, tz, ty });
    } else if (p?.t === 'v') {
      // Voice: one player's browser introduces itself to another; the sound itself never comes here.
      // Somebody at the same game table may be in another hall: their voices still meet.
      const to = this.halls.get(m.hall)?.get(String(p.to)) ?? this.mate(m, String(p.to));
      if (!to || to === m || !['offer', 'answer', 'bye'].includes(String(p.kind))) return;
      to.send(JSON.stringify({ t: 'v', from: m.id, kind: p.kind, dir: p.dir === 'in' ? 'in' : 'out', sdp: String(p.sdp ?? '').slice(0, 6500) })); this.sent++;
    } else if (p?.t === 'k') {
      // Karaoke: the singer tells the hall which song plays. Only a small description travels; the lyrics and the 30 s preview are fetched by each browser.
      const url = String(p.url ?? '');
      // Only the one whose turn it is may sing to the hall.
      if (p.on === true && this.rooms.get(m.hall)?.sing.singer?.id !== m.id) return;
      if (p.on === true && !/^(?:https:\/\/[a-z0-9.-]+\.(?:apple\.com|mzstatic\.com)\/|\/api\/library\/\d+\/audio$)/.test(url)) return;
      if (p.on === true) m.sang ??= now;
      const was = m.song, off = Math.abs(num(p.off, 600));
      m.song = p.on === true ? { title: String(p.title ?? '').slice(0, 90), artist: String(p.artist ?? '').slice(0, 90), url: url.slice(0, 400), off, sec: Math.abs(num(p.sec, 600)), since: was && was.url === url ? was.since : Date.now() + Math.abs(num(p.lead, 5)) * 1000 } : null;
      this.tell(m, { t: 'k', id: m.id, ago: m.song ? (Date.now() - m.song.since) / 1000 : 0, on: p.on === true, title: String(p.title ?? '').slice(0, 90), artist: String(p.artist ?? '').slice(0, 90), url: p.on === true ? url.slice(0, 400) : '', off: Math.abs(num(p.off, 600)), sec: Math.abs(num(p.sec, 600)) });
    } else if (p?.t === 'n') {
      // A piano note: heard by the hall only from somebody who stands at a piano.
      const at = m.last as { x: number; z: number; floor?: string } | null, midi = p.m;
      if (!at || typeof midi !== 'number' || !Number.isInteger(midi) || midi < 36 || midi > 96) return;
      // At a piano of the bar, or at the piano of a maze room (where the seed put one).
      const inMaze = at.floor === 'maze';
      if (inMaze ? !mazePianoNear(this.seed, at.x, at.z) : (at.floor ?? 'ground') !== 'ground' || !STATIONS.some((s) => s.id.startsWith('piano') && s.stage < 99 && Math.hypot(at.x - s.box[0], at.z - s.box[2]) < 3.2)) return;
      if (inMaze) { this.tellNear(m, { t: 'n', id: m.id, m: midi, v: Math.max(0, Math.min(1, Math.abs(num(p.v, 1)))), on: p.on === true }, false); if (p.on === true && m.piano) this.graded(m, midi, now); return; }
      this.tell(m, { t: 'n', id: m.id, m: midi, v: Math.max(0, Math.min(1, Math.abs(num(p.v, 1)))), on: p.on === true });
      if (p.on === true && m.piano) this.graded(m, midi, now);
    } else if (p?.t === 'ps') {
      // A song played for pay starts; `pe` (or leaving) ends it without pay.
      const song = PIANO_SONGS.find((s) => s.id === p.song);
      m.piano = song ? { song, i: 0, wrong: 0, t0: now } : undefined;
    } else if (p?.t === 'pe') {
      m.piano = undefined;
    } else if (p?.t === 'q') {
      // The karaoke line: join, leave, say yes when asked, or hand the microphone on.
      const room = this.rooms.get(m.hall), at = Date.now();
      if (!room) return;
      const was = room.sing.singer?.id;
      // A song is paid when the turn ends by the singer's own hand after the hall heard it for a while, and the browser says it was sung well enough.
      const heard = p.do === 'done' && was === m.id && m.sang !== undefined && now - m.sang >= SING_MIN * 1000;
      if (p.do !== 'confirm') m.sang = undefined;
      if (heard && p.ok === true) void this.karaokePay(m.uid).then((pay) => m.send(JSON.stringify({ t: 'kr', pay })), () => undefined);
      if (p.do === 'join') room.sing.join(m.id, m.card.nick ?? 'Гість', at, String(p.song ?? '').slice(0, 120));
      else if (p.do === 'confirm') room.sing.confirm(m.id, at);
      else if (p.do === 'leave' || p.do === 'done' || p.do === 'decline') room.sing.leave(m.id, at);
      else return;
      this.mute(m.hall, was, room); this.line(m.hall, at);
    } else if (p?.t === 'o') {
      // A computer guest in this browser orders a drink: the server hands out the number that the serving will be paid against.
      const drink = MENU.find((c) => c.id === p.drink);
      if (!drink || typeof p.sim !== 'string') return;
      const open = m.orders ??= new Map<string, Order>();
      for (const [k, o] of open) if (now - o.at > ORDER_TTL) open.delete(k);
      while (open.size >= ORDERS_OPEN) open.delete(open.keys().next().value!);
      const id = randomUUID().slice(0, 12);
      open.set(id, { drink: drink.id, at: now });
      m.send(JSON.stringify({ t: 'o', sim: p.sim.slice(0, 24), id }));
    } else if (p?.t === 'os') {
      // The drink is served: judged here against what was ordered, once.
      const order = m.orders?.get(String(p.id));
      if (!order) return void m.send(JSON.stringify({ t: 'sp', id: String(p.id), pay: 0, grade: 'none' }));
      m.orders!.delete(String(p.id));
      const ordered = MENU.find((c) => c.id === order.drink)!, kind = now - order.at < ORDER_MIN_AGE || now - order.at > ORDER_TTL ? null : judgeMix(ordered, { base: String(p.base), mixer: String(p.mixer), garnish: String(p.garnish) });
      if (kind !== 'serve_perfect' && kind !== 'serve_ok') return void m.send(JSON.stringify({ t: 'sp', id: String(p.id), pay: 0, grade: 'none' }));
      void this.servePay(m.uid, kind).then((pay) => m.send(JSON.stringify({ t: 'sp', id: String(p.id), pay, grade: kind })), () => undefined);
    } else if (p?.t === 'bw') {
      // Steps behind the first counter, or away from it. A player's room has no shift.
      if (p.on !== true) { this.unbar(m); m.send(JSON.stringify({ t: 'bq', orders: [] })); return; }
      if (m.hall >= ROOM_BASE) return;
      const bar = this.bars.get(m.hall) ?? { staff: [], orders: [], shown: '' };
      this.bars.set(m.hall, bar);
      if (!bar.staff.includes(m.id)) bar.staff.push(m.id);
      // Whoever now stands behind the counter cannot be waiting at it.
      bar.orders = bar.orders.filter((o) => o.guest !== m.id);
      this.counter(m.hall);
    } else if (p?.t === 'bo') {
      const drink = MENU.find((c) => c.id === p.drink)?.id;
      if (!drink) return;
      if (isBeer(drink) && this.pumps.get(m.hall)?.broken) return this.ticket(m.hall, m.id, { state: 'no', drink, error: 'no_beer' });
      const bar = this.bars.get(m.hall), keeper = this.keeper(m.hall);
      if (bar?.orders.some((o) => o.guest === m.id)) return this.ticket(m.hall, m.id, { state: 'no', drink, error: 'one_order' });
      // Nobody to ask (or only oneself, or the line is full): the usual way.
      if (!bar || !keeper || keeper.uid === m.uid || bar.orders.length >= BAR_LINE) return this.ticket(m.hall, m.id, { state: 'self', drink });
      bar.orders.push({ id: randomUUID().slice(0, 12), guest: m.id, name: m.card.nick ?? 'Гість', drink, at: now });
      this.counter(m.hall);
    } else if (p?.t === 'bx') {
      const bar = this.bars.get(m.hall);
      if (bar) { bar.orders = bar.orders.filter((o) => o.guest !== m.id); this.counter(m.hall); }
    } else if (p?.t === 'bs') {
      this.tended(m, p, now);
    } else if (p?.t === 'pm') {
      this.mend(m, p, now);
    } else if (p?.t === 'mf') {
      this.pick(m, String(p.id ?? '').slice(0, 24));
    } else if (p?.t === 'mgo') {
      // To a friend in the maze: both in this hall, both in the maze, and friends in the database.
      const to = this.halls.get(m.hall)?.get(String(p.to)), at = to?.last as Place | null | undefined;
      if (!m.maze || !to || to === m || !to.maze || !at) return void m.send(JSON.stringify({ t: 'mgo', error: 'not_here' }));
      void this.areFriends(m.uid, to.uid).then((yes) => m.send(JSON.stringify(yes ? { t: 'mgo', x: at.x, z: at.z } : { t: 'mgo', error: 'not_friend' })), () => undefined);
    } else if (p?.t === 'd') {
      const to = this.halls.get(m.hall)?.get(String(p.to));
      if (!to || to === m || !['ask', 'yes', 'no', 'value'].includes(String(p.kind)) || !['rps', 'arm', 'quick'].includes(String(p.game))) return;
      to.send(JSON.stringify({ t: 'd', from: m.id, to: to.id, kind: p.kind, game: p.game, round: num(p.round, 9), value: num(p.value, 10000) })); this.sent++;
    }
  }

  /** Teams and the queue for a raid (server/raidlobby). */
  lobby = new RaidLobby({
    here: (m) => [...(this.halls.get(m.hall)?.values() ?? [])],
    start: (teams, now) => { this.startRaid(teams, now); },
    limits: () => (this.raidMode === 'round' ? { team: ROUND.team, teams: 2, wait: 30_000, round: true } : { team: RAID.team, teams: RAID.teams, wait: RAID.wait }),
  });
  /** Takes a player from the bar into a new raid of their own. False when raids are off or they are somewhere a raid cannot start from. */
  enterRaid(m: Member, now = Date.now()): boolean { return this.startRaid([[m]], now); }
  /** Takes teams from the bar into one new raid, a start for each. False when raids are off or nobody can go. */
  startRaid(teams: Member[][], now = Date.now()): boolean {
    const groups = teams.map((g) => g.filter((m) => m.hall < ROOM_BASE && !m.going)).filter((g) => g.length).slice(0, RAID.teams);
    if (!this.raidOn || !groups.length) return false;
    if (this.raidMode === 'round') return this.startRound(groups, now);
    const run = this.raids.open(now), starts = spawns(run.seed);
    run.game = new RaidGame(run, {
      rnd: Math.random, pay: (uid) => this.raidPay(uid), bank: (uid, scrap) => this.raidBank(uid, scrap), act: (uid, kind) => this.onAct(uid, kind), send: (x, what) => x.send(JSON.stringify(what)),
      all: () => [...(this.halls.get(run.hall)?.values() ?? [])], end: (x, why, extra) => this.leaveRaid(x, why, extra),
    });
    groups.forEach((g, team) => g.forEach((m, i) => {
      // The people of a team stand round the start, a step apart; the start itself when that spot is not free.
      const at = this.ringAt(run.seed, starts[team % starts.length], i);
      this.leave(m, true);
      m.raid = { run: run.n, last: null, bad: 0, start: at, team };
      m.last = { x: at.x, z: at.z, tx: at.x, tz: at.z, yaw: 0, h: 1, floor: 'maze', pose: 'stand', held: '' };
      this.join(m, { hall: run.hall, raid: { seed: run.seed, x: at.x, z: at.z, yaw: 0, endsAt: run.endsAt, radius: RAID.radius } }, true);
      run.game!.add(m);
      // The levels of the workbench arrive from the database a moment later.
      void this.raidGear(m.uid).then((g) => run.game?.setGear(m, sanitizeRaidGear(g)), () => undefined);
    }));
    // Fewer teams than the minimum: bots make up the rest, in teams as big as the average team of people.
    if (this.raidBots && groups.length < RAID.minTeams) {
      const size = Math.min(RAID.team, Math.max(1, Math.round(groups.reduce((n, g) => n + g.length, 0) / groups.length)));
      for (let team = groups.length; team < RAID.minTeams; team++) for (let i = 0; i < size; i++) run.game.addBot(team, this.ringAt(run.seed, starts[team % starts.length], i));
      run.game.announce();
    }
    if (this.raidAuto && !this.raidTimer) { this.raidAt = now; this.raidTimer = setInterval(() => this.raidTick(Date.now()), RAID_STEP); this.raidTimer.unref(); }
    return true;
  }
  /** Takes two teams (or one, and bots) from the bar into a round match in the mirror bar. Roles and what they need come from the database first; a body that left meanwhile stays as a bot. */
  private startRound(groups: Member[][], now: number): boolean {
    const run = this.raids.open(now, 0, true), round = new RaidRound({ rnd: Math.random, over: (r) => this.roundOver(run.n, r) }, now);
    const crew = groups.slice(0, 2).map((g) => g.slice(0, ROUND.team));
    crew.forEach((g, i) => g.forEach((m) => {
      this.leave(m, true);
      const at = { x: 0, z: 0 };
      m.raid = { run: run.n, last: null, bad: 0, start: at, team: i };
      m.last = { x: at.x, z: at.z, tx: at.x, tz: at.z, yaw: 0, h: 1, floor: 'maze', pose: 'stand', held: '' };
      this.join(m, { hall: run.hall, raid: { seed: MIRROR_SEED, x: at.x, z: at.z, yaw: 0, endsAt: run.endsAt, radius: 0, mode: 'round' } }, true);
      round.join({ id: m.id, uid: m.uid, nick: m.card.nick ?? 'Гість', look: m.look, send: (t) => m.send(t) }, i ? 'b' : 'a');
    }));
    const people = crew.flat();
    void Promise.all(people.map(async (m) => {
      const [want, stats] = await Promise.all([this.roleOf(m.uid).catch(() => null), this.statsOf(m.uid).catch(() => EMPTY_STATS)]);
      const role = round.setRole(m.id, want, stats);
      m.send(JSON.stringify({ t: 'ro', role }));
    })).catch(() => undefined).then(() => {
      for (const m of people) if (m.hall !== run.hall) round.release(m.id);
      if (!round.humans().length) return;
      round.begin(this.raidBots);
      run.round = round;
    });
    if (this.raidAuto && !this.raidTimer) { this.raidAt = now; this.raidTimer = setInterval(() => this.raidTick(Date.now()), RAID_STEP); this.raidTimer.unref(); }
    return true;
  }
  /** A person's message in a round match: fire, reload, switch weapon, an ability, or holding the plant or defuse button. */
  private roundMessage(m: Member, p: Message, now: number): void {
    const round = this.raids.get(m.hall)?.round;
    if (!round) return;
    if (p.t === 'rf') round.fire(m.id, p.yaw, now);
    else if (p.t === 'rr') round.reload(m.id, now);
    else if (p.t === 'rv') round.switchTo(m.id, p.w);
    else if (p.t === 'rh') round.holding(m.id, p.what);
    else if (p.t === 'ra') { const why = round.ability(m.id, p.slot, now, p.yaw, p.d); if (why !== 'ok') m.send(JSON.stringify({ t: 'rr', slot: Number(p.slot) || 0, why })); }
  }
  /** A round match is over: the winners are paid, and everybody is told the result and goes back to the bar. */
  private roundOver(n: number, r: MatchResult): void {
    const run = this.raids.all().find((x) => x.n === n);
    if (!run) return;
    run.round = undefined;
    for (const m of [...(this.halls.get(run.hall)?.values() ?? [])]) {
      const mine = r.players.find((x) => x.id === m.id), won = !!mine && mine.team === r.winner;
      const done = (pay: number) => this.leaveRaid(m, won ? 'match_win' : 'match_loss', { pay, score: [r.score.a, r.score.b], mine: mine?.team, rounds: r.rounds, kills: mine?.kills ?? 0 });
      if (won) void this.roundPay(m.uid).then(done, () => done(0)); else done(0);
    }
  }
  /** Where the `i`-th body of a team stands: the start itself, then a step apart round it (the start again when that spot is not free). */
  private ringAt(seed: number, base: { x: number; z: number }, i: number): { x: number; z: number } {
    const ring = { x: base.x + Math.sin(i * 1.7) * 0.8 * Math.min(i, 1), z: base.z + Math.cos(i * 1.7) * 0.8 * Math.min(i, 1) };
    return raidBlocked(seed, ring.x, ring.z, PLAYER.radius) ? base : ring;
  }
  /** A body's raid is over: it is told how, and goes back to the bar. */
  private leaveRaid(m: Member, why: string, extra: object = {}): void {
    m.send(JSON.stringify({ t: 'rend', why, ...extra })); this.leave(m, true); this.join(m, undefined, true);
  }
  /** Time passes in every raid: twenty times a second for a round match, five times a second for the extraction game (its monsters and loot do not need more). */
  raidTick(now: number): void {
    const dt = Math.min(0.5, Math.max(0.025, (now - this.raidAt) / 1000));
    this.raidAt = now;
    for (const run of this.raids.all()) {
      run.round?.tick(now, dt);
      if (run.game && (run.gameAt === undefined || now - run.gameAt >= GAME_STEP - 1)) { run.game.tick(now, Math.min(0.5, Math.max(0.05, (now - (run.gameAt ?? now - GAME_STEP)) / 1000))); run.gameAt = now; }
    }
    if (!this.raids.count && this.raidTimer) { clearInterval(this.raidTimer); this.raidTimer = null; }
  }
  /** A move in a raid: the browser says where it is, the server says whether the body can be there. A refused one is sent back to the last good place. */
  private raidMove(m: Member, p: Message, now: number): void {
    const run = this.raids.get(m.hall), r = m.raid;
    if (!run || !r) return;
    if (run.round) {
      run.round.move(m.id, { x: cm(num(p.x, 1000)), z: cm(num(p.z, 1000)) }, now);
      const at = run.round.at(m.id);
      if (!at || !run.round.alive(m.id)) return;
      m.last = { x: at.x, z: at.z, tx: cm(num(p.tx, 1000)), tz: cm(num(p.tz, 1000)), yaw: cm(num(p.yaw, 50)), h: cm(Math.abs(num(p.h, 1))), floor: 'maze', pose: String(p.pose).slice(0, 12), held: '' };
      // Only those who can see the body are told (server/raidround keeps the sight).
      run.round.relay(m.id, JSON.stringify({ t: 's', id: m.id, ...m.last }));
      return;
    }
    const x = cm(num(p.x, 1000)), z = cm(num(p.z, 1000)), ok = checkMove(run.seed, r.last, { x, z }, now, r.start);
    if (!ok.ok) {
      const back = r.last ?? r.start;
      m.send(JSON.stringify({ t: 'rb', x: back.x, z: back.z }));
      // A client that keeps being refused is not walking: it goes back to the bar.
      if (++r.bad >= 8) { m.send(JSON.stringify({ t: 'rend', why: 'moves' })); this.leave(m, true); this.join(m, undefined, true); }
      return;
    }
    r.bad = 0; r.last = { x, z, at: now };
    m.last = { x, z, tx: cm(num(p.tx, 1000)), tz: cm(num(p.tz, 1000)), yaw: cm(num(p.yaw, 50)), h: cm(Math.abs(num(p.h, 1))), floor: 'maze', pose: String(p.pose).slice(0, 12), held: '' };
    this.tell(m, { t: 's', id: m.id, ...m.last });
  }
  /** A move in the maze. Only those within NEAR_ROOMS see it (and everybody on the first move down, so the figure leaves their floor);
   * a new room shows the newcomer whoever stands near it now, and counts once a day: rooms walked, the deepest one, a flipped room. */
  private walked(m: Member, already: boolean, now: number): void {
    const at = m.last as Place, c = cellAt(at.x, at.z), day = mazeDay(now);
    if (!m.maze || m.maze.seed !== this.seed) m.maze = { cell: c, seen: new Set(), deepest: 0, flips: new Set(), seed: this.seed };
    const t = m.maze, was = t.cell, moved = was.i !== c.i || was.j !== c.j;
    t.cell = c;
    this.tellNear(m, { t: 's', id: m.id, ...m.last }, !already);
    if (!already || moved) for (const o of this.halls.get(m.hall)?.values() ?? []) {
      // Somebody standing still near the new room is shown now, not at their next move.
      if (o === m || !o.maze || !nearRooms(o.maze.cell, c) || (already && nearRooms(o.maze.cell, was))) continue;
      m.send(JSON.stringify({ t: 's', id: o.id, ...o.last }));
    }
    const key = `${c.i},${c.j}`;
    if (!t.seen.has(key) && t.seen.size < 5000) { t.seen.add(key); if (moved) this.onAct(m.uid, 'maze_room'); }
    const d = depthOf(c);
    if (d > t.deepest) { t.deepest = d; if (d % 5 === 0) this.mazeDepth(m.uid, d); }
    if (moved && roomKind(this.seed, c) === 'flip' && !t.flips.has(`${day}`)) { t.flips.add(`${day}`); this.onAct(m.uid, 'maze_flip'); }
  }
  /** Sends to whoever in the maze is near the sender; `everyone` sends to the whole hall instead. */
  private tellNear(from: Member, what: Message, everyone: boolean): void {
    const text = JSON.stringify(what), c = from.maze?.cell;
    for (const o of this.halls.get(from.hall)?.values() ?? []) {
      if (o === from) continue;
      if (everyone || (c && o.maze && nearRooms(o.maze.cell, c))) { o.send(text); this.sent++; }
    }
  }
  /** A find picked up in the maze: it must be the seed's own and the player must stand at it. A common find is the player's own;
   * a rare one is the hall's, once, and pays everybody standing in its room. */
  private pick(m: Member, id: string): void {
    const at = m.last as Place | null, f = findById(this.seed, id), no = () => m.send(JSON.stringify({ t: 'mf', id, state: 'no' }));
    if (!m.maze || !at || !f) return no();
    if (Math.min(Math.hypot(at.x - f.x, at.z - f.z), Math.hypot(at.tx - f.x, at.tz - f.z)) > PICK_SLACK) return no();
    const info = FIND[f.kind], day = mazeDay(), pay = (o: Member) => void this.mazePay(o.uid, day, id, f.kind, info.stars).then((r) => {
      o.send(JSON.stringify({ t: 'mf', id, kind: f.kind, state: r.state === 'have' ? 'ok' : r.state, today: r.today, todayStars: r.today_stars, ...(r.state === 'ok' ? { stars: r.stars, finds: r.finds, got: r.got } : {}) }));
      if (r.state === 'ok') { this.onAct(o.uid, 'maze_find'); this.onAct(o.uid, `find_${f.kind}`); }
    }, () => o.send(JSON.stringify({ t: 'mf', id, state: 'no' })));
    if (!info.shared) return pay(m);
    const gone = this.taken.get(m.hall) ?? new Set<string>();
    if (gone.has(id)) return void m.send(JSON.stringify({ t: 'mg', id }));
    gone.add(id); this.taken.set(m.hall, gone);
    for (const o of this.halls.get(m.hall)?.values() ?? []) {
      if (o !== m) o.send(JSON.stringify({ t: 'mg', id }));
      if (o === m || (o.maze && o.maze.cell.i === f.cell.i && o.maze.cell.j === f.cell.j)) pay(o);
    }
  }

  /** A new name, rating or purchase is shown to everybody at once. */
  renew(m: Member, c: Card): void { m.card = c; m.look = clothe(m.look, c); this.tell(m, { t: 'look', id: m.id, a: m.look }); }
  /** The player behind a figure, if both are in the same hall. */
  beside(uid: string, id: string): string | null { for (const m of this.of(uid)) { const o = this.halls.get(m.hall)?.get(id); if (o) return o.uid; } return null; }

  /** Everybody connected right now, with their hall. */
  online(): { id: string; nick: string; hall: number; mic: boolean }[] { return [...this.halls].flatMap(([hall, l]) => [...l.values()].map((m) => ({ id: m.uid, nick: m.card.nick ?? 'Гість', hall, mic: m.av?.mic === true }))).sort((a, b) => a.hall - b.hall || a.nick.localeCompare(b.nick)); }
  list(): { hall: number; people: number }[] { return [...this.halls].map(([hall, l]) => ({ hall, people: l.size })).sort((a, b) => a.hall - b.hall); }
  of(uid: string): Member[] { return [...this.halls.values()].flatMap((l) => [...l.values()].filter((m) => m.uid === uid)); }
}
