import { BIKES, STATIONS, createNav, parkAt, type BikeState } from '../src/game/layout';
import type { InteriorFloor } from '../src/game/interior';
import { dress } from '../src/game/wear';
import { sanitizeAppearance } from '../src/models/look';
import { isRude } from '../src/game/names';
import { CHAT_HISTORY, cleanChat, type ChatLine } from '../src/game/chat';
import { SONG_LIMIT } from '../src/game/queue';
import { SONGS as PIANO_SONGS, songLength, type Song as PianoSong } from '../src/game/piano';
import { Playlist, SingLine, type LibTrack, type Song } from './songs';

/** A hall never holds more than this. */
export const HALL_SIZE = 24;
/** Players are spread so that every hall stays near this many: a new hall opens only when all others have reached it. */
export const HALL_TARGET = 10;
/** Milliseconds between two notices of who came in (or went out): more arrivals in between are told in one line. */
export const COMING_GAP = 2000;
/** What the database knows about a player and others may see. */
export interface Card { nick: string | null; aura: number; owned: string[]; admin?: boolean; /** A VIP player: a gem by the name. */ vip?: boolean }
/** The name, the rating and paid clothes come from the server, whatever the browser says. */
export const clothe = (look: unknown, c: Card) => {
  const l = dress(sanitizeAppearance(look), c.owned);
  // The pet's name is held to the same rule against rude words as a nickname.
  if (l.petName && isRude(l.petName)) delete l.petName;
  return { ...l, name: c.nick ?? 'Гість', aura: c.aura, admin: c.admin ? true : undefined, vip: c.vip ? true : undefined };
};
export interface Member { av?: { mic: boolean; ear: boolean }; card: Card; id: string; uid: string; look: object; last: object | null; hall: number; send: (text: string) => void; budget: number; at: number; ball?: number; /** A song being played for pay: the server follows the notes itself. */ piano?: { song: PianoSong; i: number; wrong: number; t0: number }; song?: { title: string; artist: string; url: string; off: number; sec: number; since: number } | null }
type Message = Record<string, unknown>;
/** Refusals travel like those raised in the database. */
const refuse = (code: string) => Object.assign(new Error(code), { code: 'P0001' });
/** What one hall has besides people: the music machine's playlist and the karaoke line. */
interface Room { play: Playlist; sing: SingLine }
type Place = { x: number; z: number; yaw: number; tx: number; tz: number; floor: InteriorFloor };
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0);
/** Centimetres are all anybody can see, and every digit less is a digit less to send to everyone in the hall. */
const cm = (v: number) => Math.round(v * 100) / 100;
const floor = (v: unknown): InteriorFloor => v === 'upper' || v === 'basement' ? v : 'ground';

/** The street is the same in every hall, however large its room is. */
const street = createNav(0);

/** Who is in which hall, and who hears whom. Kept in memory: one server process runs the whole bar. */
export class Halls {
  private bikes = new Map<number, BikeState[]>();
  private halls = new Map<number, Map<string, Member>>();
  private rooms = new Map<number, Room>();
  /** Songs being paid for right now, so two quick taps cannot get past the limit. */
  private pending = new Map<string, number>();
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Called for a paid song that will never play (the hall emptied): the server gives the money back. */
  refund: (uid: string, song: number) => void = () => undefined;
  /** Pays for a song played on the piano; answers with the amount (0 when it was paid a moment ago). */
  pianoPay: (uid: string, kind: string) => Promise<number> = () => Promise.resolve(0);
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
    for (const [h, room] of this.rooms) {
      const singer = room.sing.singer?.id, moved = room.sing.tick(at), played = room.play.tick(at);
      if (moved) this.mute(h, singer, room);
      if (moved) this.line(h, at);
      if (played) this.music(h, at);
    }
    const took = performance.now() - began; this.ticks++; this.tickMs += took; this.tickMax = Math.max(this.tickMax, took);
  }
  /** The singer's song stops for everybody when the turn is no longer theirs. */
  private mute(h: number, was: string | undefined, room: Room): void {
    if (!was || room.sing.singer?.id === was) return;
    const m = this.halls.get(h)?.get(was);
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
    this.pending.set(uid, Math.max(0, (this.pending.get(uid) ?? 1) - 1));
    const m = this.of(uid)[0], room = m && this.rooms.get(m.hall);
    if (!m || !room) return false;
    room.play.add({ ...song, uid, by: m.card.nick ?? 'Гість' }, at); this.music(m.hall, at);
    return true;
  }
  /** Somebody's payment failed. */
  release(uid: string): void { this.pending.set(uid, Math.max(0, (this.pending.get(uid) ?? 1) - 1)); }

  /** The emptiest hall that is still below the target; a new one (lowest free number) opens when every hall has reached it. */
  join(m: Member): void {
    let best = 0, fewest = HALL_TARGET;
    for (const [h, list] of this.halls) if (list.size < fewest || (list.size === fewest && best && h < best)) { best = h; fewest = list.size; }
    if (!best) { best = 1; while (this.halls.has(best)) best++; }
    const list = this.halls.get(best) ?? new Map<string, Member>();
    this.halls.set(best, list.set(m.id, m)); m.hall = best;
    const room = this.rooms.get(best) ?? { play: new Playlist(), sing: new SingLine() }; room.play.xmas = () => this.winter; room.play.library = () => this.library; this.rooms.set(best, room);
    room.play.tick(Date.now());
    if (!this.bikes.has(best)) this.bikes.set(best, BIKES.map((b, id) => ({ ...b, id, by: null })));
    m.send(JSON.stringify({ t: 'hall', hall: best, me: m.id, people: list.size, bikes: this.bikes.get(best), others: [...list.values()].filter((o) => o !== m).map((o) => ({ ...o.last, id: o.id, a: o.look, av: o.av })) }));
    this.tell(m, { t: 'in', id: m.id, a: m.look, people: list.size });
    m.send(JSON.stringify(room.play.view(Date.now(), m.uid))); m.send(JSON.stringify(room.sing.view(Date.now(), m.id)));
    // Whoever is singing right now: the newcomer joins the song where it has got to.
    m.send(JSON.stringify({ t: 'ch', lines: this.log }));
    this.come('in', m.card.nick ?? 'Гість');
    for (const o of list.values()) if (o !== m && o.song && Date.now() - o.song.since < 31000) m.send(JSON.stringify({ t: 'k', id: o.id, on: true, ...o.song, since: undefined, ago: (Date.now() - o.song.since) / 1000 }));
  }
  leave(m: Member): void {
    const list = this.halls.get(m.hall);
    if (!list?.delete(m.id)) return;
    m.song = null; this.tell(m, { t: 'k', id: m.id, on: false });
    const b = this.bikes.get(m.hall)?.find((o) => o.by === m.id); if (b) this.park(m, b, m.last as Place | null);
    this.tell(m, { t: 'out', id: m.id, people: list.size });
    this.come('out', m.card.nick ?? 'Гість');
    const room = this.rooms.get(m.hall);
    if (!list.size) {
      for (const s of room?.play.queue ?? []) this.refund(s.uid, s.id);
      this.halls.delete(m.hall); this.rooms.delete(m.hall); this.bikes.delete(m.hall);
    } else if (room?.sing.has(m.id)) { room.sing.leave(m.id, Date.now()); this.line(m.hall, Date.now()); }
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
    m.budget = Math.min(12, m.budget + ((now - m.at) / 1000) * 5); m.at = now;
    // A piano note or a few recognised words are small and come in bursts: they cost a quarter of an ordinary message.
    this.received++;
    if (raw.length > 7000 || m.budget < 1) return;
    m.budget -= raw.startsWith('{"t":"n"') || raw.startsWith('{"t":"say"') ? 0.25 : 1;
    let p: Message;
    try { p = JSON.parse(raw) as Message; } catch { return; }
    if (p?.t === 's') {
      m.last = { x: cm(num(p.x, 60)), z: cm(num(p.z, 30)), tx: cm(num(p.tx, 60)), tz: cm(num(p.tz, 30)), yaw: cm(num(p.yaw, 50)), h: cm(Math.abs(num(p.h, 1))), floor: floor(p.floor), pose: String(p.pose).slice(0, 12) };
      this.tell(m, { t: 's', id: m.id, ...m.last });
    } else if (p?.t === 'av') {
      // Whether this player has the microphone and the speakers on: everybody in the hall sees it on the name tag.
      m.av = { mic: p.mic === true, ear: p.ear !== false }; this.tell(m, { t: 'av', id: m.id, ...m.av });
    } else if (p?.t === 'c') {
      // The chat of the whole bar: the name always comes from the server.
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
      const to = this.halls.get(m.hall)?.get(String(p.to));
      if (!to || to === m || !['offer', 'answer', 'bye'].includes(String(p.kind))) return;
      to.send(JSON.stringify({ t: 'v', from: m.id, kind: p.kind, dir: p.dir === 'in' ? 'in' : 'out', sdp: String(p.sdp ?? '').slice(0, 6500) })); this.sent++;
    } else if (p?.t === 'k') {
      // Karaoke: the singer tells the hall which song plays. Only a small description travels; the lyrics and the 30 s preview are fetched by each browser.
      const url = String(p.url ?? '');
      // Only the one whose turn it is may sing to the hall.
      if (p.on === true && this.rooms.get(m.hall)?.sing.singer?.id !== m.id) return;
      if (p.on === true && !/^(?:https:\/\/[a-z0-9.-]+\.(?:apple\.com|mzstatic\.com)\/|\/api\/library\/\d+\/audio$)/.test(url)) return;
      const was = m.song, off = Math.abs(num(p.off, 600));
      m.song = p.on === true ? { title: String(p.title ?? '').slice(0, 90), artist: String(p.artist ?? '').slice(0, 90), url: url.slice(0, 400), off, sec: Math.abs(num(p.sec, 600)), since: was && was.url === url ? was.since : Date.now() + Math.abs(num(p.lead, 5)) * 1000 } : null;
      this.tell(m, { t: 'k', id: m.id, ago: m.song ? (Date.now() - m.song.since) / 1000 : 0, on: p.on === true, title: String(p.title ?? '').slice(0, 90), artist: String(p.artist ?? '').slice(0, 90), url: p.on === true ? url.slice(0, 400) : '', off: Math.abs(num(p.off, 600)), sec: Math.abs(num(p.sec, 600)) });
    } else if (p?.t === 'n') {
      // A piano note: heard by the hall only from somebody who stands at a piano.
      const at = m.last as { x: number; z: number; floor?: string } | null, midi = p.m;
      if (!at || (at.floor ?? 'ground') !== 'ground' || typeof midi !== 'number' || !Number.isInteger(midi) || midi < 36 || midi > 96) return;
      if (!STATIONS.some((s) => s.id.startsWith('piano') && s.stage < 99 && Math.hypot(at.x - s.box[0], at.z - s.box[2]) < 3.2)) return;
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
      if (p.do === 'join') room.sing.join(m.id, m.card.nick ?? 'Гість', at, String(p.song ?? '').slice(0, 120));
      else if (p.do === 'confirm') room.sing.confirm(m.id, at);
      else if (p.do === 'leave' || p.do === 'done' || p.do === 'decline') room.sing.leave(m.id, at);
      else return;
      this.mute(m.hall, was, room); this.line(m.hall, at);
    } else if (p?.t === 'd') {
      const to = this.halls.get(m.hall)?.get(String(p.to));
      if (!to || to === m || !['ask', 'yes', 'no', 'value'].includes(String(p.kind)) || !['rps', 'arm', 'quick'].includes(String(p.game))) return;
      to.send(JSON.stringify({ t: 'd', from: m.id, to: to.id, kind: p.kind, game: p.game, round: num(p.round, 9), value: num(p.value, 10000) })); this.sent++;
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
