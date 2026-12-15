import type { RoundEffectMsg, RoundPhaseMsg, RoundRefuseMsg, RoundRevealMsg, RoundSiteMsg } from '../game/raid/roundnet';
import type { RaidBoomMsg, RaidEnd, RaidFeedMsg, RaidLobbyMsg, RaidPileMsg, RaidNote, RaidShotMsg, RaidSnap } from '../game/raid/net';
import { sendPause } from './cadence';
import type { BarOrder, BarResult, BarTicket } from '../game/barorders';
import { POSES, type Pose } from '../models/Animator';
import { sanitizeAppearance, type Appearance } from '../models/look';
import { match, type MatchMessage } from './match';
import { party, type PartyMessage } from './party';
import { puzzle, type PuzzleMessage } from './puzzle';
import type { BikeState } from '../game/layout';
import type { VoiceMessage } from './voice';
import { closed, Pulse, type Link } from './link';
import type { JukeboxState, LineState } from '../game/queue';
import type { Engine, PlayerState } from '../scene/Engine';
import { remoteNote } from '../ui/pianosound';
import type { ChatLine } from '../game/chat';
import type { RoomView } from '../game/room';
import type { PumpEnd, PumpMove, PumpView } from '../game/pump';

export type DuelGame = 'rps' | 'arm' | 'quick';
export interface DuelMessage { from: string; to: string; kind: 'ask' | 'yes' | 'no' | 'value'; game: DuelGame; round?: number; value?: number }
export interface Karaoke { id: string; on: boolean; title: string; artist: string; url: string; off: number; sec: number; ago?: number; /** Seconds of count-in before the song starts (sent by the singer). */ lead?: number }
/** The bar's order queue as the server tells it (event `bb-bar`); `reset` when the connection is lost or comes back. */
export type BarEvent = { t: 'bq'; orders: BarOrder[] } | ({ t: 'bo' } & BarTicket) | ({ t: 'bs' } & BarResult) | { t: 'reset'; back: boolean };
/** The beer pump as the server tells it (event `bb-pump`): this player's view of it, why it changed, and the pay for mending it; `reset` on a new hall or a lost connection. */
export type PumpEvent = { t: 'pp'; view: PumpView; end?: PumpEnd; names?: string[] } | { t: 'pw'; pay: number } | { t: 'reset' };
export type LineMove = 'join' | 'leave' | 'confirm' | 'decline' | 'done';
/** The server's answer to a find picked up in Задзеркалля (event `bb-maze-find`). */
export interface MazeFound { id: string; kind?: string; state: 'ok' | 'no' | 'limit'; stars?: number; finds?: Record<string, number>; got?: number; /** Today's finds and stars, after this one. */ today?: number; todayStars?: number }
/** Somebody else in the maze, room by room (event `bb-maze-marks`, every 2 s). */
export interface MazeMark { id: string; name: string; i: number; j: number }
export interface Hall { /** Something about a raid: 'solo' goes in at once (tests only); the rest is the team and the queue (see server/raidlobby), answered with an `rt`. */ raid: (what: string, to?: string) => void; /** Any message of a round match: fire, an ability, holding the plant button. */ round: (m: object) => void; /** A line for the chat of the whole bar. */ chat: (text: string) => void; /** Next to a friend in Задзеркалля; the server checks the friendship. */ mazeGo: (to: string) => void; /** What this player just said aloud, for the hall to see above their head. */ say: (text: string, final: boolean) => void; /** A song played for pay starts (its id) or stops (null); the server follows the notes and pays at the end. */ piano: (song: string | null) => void; line: (move: LineMove, song?: string, ok?: boolean) => void; /** Stands behind the first counter to take the others' orders, or steps away. */ tend: (on: boolean) => void; /** Takes the order to mend the beer pump (the parts and the lift are used in the scene). */ pump: (m: PumpMove) => void; /** Orders from whoever is behind the counter; false when there is no connection to carry it. */ order: (drink: string) => boolean; unorder: () => void; /** The drink for a player in the line is mixed. */ mixed: (order: string, mix: { base: string | null; mixer: string | null; garnish: string | null }) => void; /** A computer guest's drink is served: the server judges the mix against the order it handed out and pays. */ serve: (order: string, mix: { base: string | null; mixer: string | null; garnish: string | null }) => void; sing: (k: Omit<Karaoke, 'id'>) => void; duel: (m: Omit<DuelMessage, 'from'>) => void; look: (a: Appearance) => void; av: (mic: boolean, ear: boolean) => void; voice: (m: Omit<VoiceMessage, 'from'> & { to: string }) => void; /** A piano key went down or up. */ note: (midi: number, velocity: number, on: boolean) => void; /** Go into a player's room (with the key of a private one), or back to the main bar with `main`. */ go: (room: string, token?: string) => void; leave: () => void; /** Try to come back now instead of waiting for the next try. */ retry: () => void }
type Move = Omit<PlayerState, 'a'>;
type Message = PuzzleMessage | ({ t: 'c' } & ChatLine) | { t: 'ch'; lines: ChatLine[] } | { t: 'say'; id: string; text: string; final: boolean } | { t: 'room'; room: RoomView } | { t: 'go'; error: string } | { t: 'rb'; x: number; z: number } | RaidEnd | RaidLobbyMsg | RaidPileMsg | RaidSnap | RaidShotMsg | RaidBoomMsg | RaidFeedMsg | RaidNote | { t: 'rl'; id: string } | RoundPhaseMsg | RoundSiteMsg | RoundEffectMsg | RoundRevealMsg | RoundRefuseMsg | { t: 'ro'; role: string | null } | { t: 'hb' } | { t: 'hall'; hall: number; raid?: { seed: number; x: number; z: number; yaw: number; endsAt: number; radius: number; mode?: 'round' }; maze?: { seed: number; gone: string[] }; room?: RoomView; me: string; people: number; bikes?: BikeState[]; others: ({ id: string; a: unknown; av?: { mic: boolean; ear: boolean } } & Partial<Move>)[] } | { t: 'ms'; seed: number } | ({ t: 'mf' } & MazeFound) | { t: 'mg'; id: string } | { t: 'mine'; ids: string[] } | { t: 'mm'; list: { id: string; i: number; j: number }[] } | { t: 'mgo'; x?: number; z?: number; error?: string } | { t: 'plan' } | { t: 'theme' } | { t: 'pr'; pay: number; grade: string } | ({ t: 'pp' } & PumpView & { end?: PumpEnd; names?: string[] }) | { t: 'pw'; pay: number } | { t: 'o'; sim: string; id: string } | ({ t: 'bq' | 'bo' | 'bs' } & Record<string, unknown>) | { t: 'sp'; id: string; pay: number; grade: string } | { t: 'kr'; pay: number } | { t: 'av'; id: string; mic: boolean; ear: boolean } | { t: 'n'; id: string; m: number; v: number; on: boolean } | { t: 'sb'; x: number; z: number; tx: number; tz: number; ty: number } | ({ t: 's' } & Move) | ({ t: 'b' } & BikeState) | { t: 'in'; id: string; a: unknown; people: number } | { t: 'out'; id: string; people: number } | { t: 'look'; id: string; a: unknown } | ({ t: 'd' } & DuelMessage) | ({ t: 'v' } & VoiceMessage) | { t: 'aura'; aura: number; delta?: number } | { t: 'friend'; from: string; state: 'in' | 'yes' } | { t: 'interior'; config: unknown } | ({ t: 'k' } & Karaoke) | JukeboxState | LineState | MatchMessage | PartyMessage;

/** At least this long between two messages of one player; nothing is sent while they do nothing new. */

/** The server picks a hall with free places and passes on what people do there. Comes back by itself after a lost connection. */
export function enterHall(engine: Engine, look: () => Appearance, onDuel: (m: DuelMessage) => void, onVoice: (m: VoiceMessage) => void, onAura: (total: number, delta: number) => void, onKaraoke: (k: Karaoke) => void = () => undefined, onJukebox: (j: JukeboxState) => void = () => undefined, onLine: (q: LineState) => void = () => undefined, onAv: (id: string, ear: boolean) => void = () => undefined, onChat: (lines: ChatLine[], fresh: boolean) => void = () => undefined, onSay: (id: string, text: string) => void = () => undefined, onGo: (error: string) => void = () => undefined, onFriend: (from: string, state: 'in' | 'yes') => void = () => undefined, control: { take?: boolean; onLost?: (why: 'elsewhere' | 'taken') => void; /** The line to the bar went away or came back. */ onLink?: (l: Link) => void } = {}): Hall {
  let pendingGo: { room: string; token?: string } | null = null, heard = false;
  let ws: WebSocket, inRaid = false, take = !!control.take, gone = false, tries = 0, last = '', sentAt = 0, again = 0, me = '', place: number | undefined, mine = { mic: false, ear: true };
  const looks = new Map<string, Appearance>(), send = (m: object) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
  const move = (id: string, p: Partial<Move>) => { if (p.x !== undefined) engine.remote({ id, x: p.x, z: p.z!, tx: p.tx!, tz: p.tz!, yaw: p.yaw!, h: p.h!, floor: p.floor ?? 'ground', ...(typeof p.st === 'number' ? { st: p.st } : {}), pose: POSES.includes(p.pose as Pose) || p.pose === ('away' as Pose) ? p.pose! : 'idle', held: typeof p.held === 'string' ? p.held : undefined, a: looks.get(id) }); };

  const bike = (b: BikeState) => engine.bike({ ...b, by: b.by === me ? 'me' : b.by });

  const read = (m: Message) => {
    if (m.t === 'hall') {
      for (const id of looks.keys()) engine.leave(id);
      looks.clear(); tries = 0; last = ''; engine.population = m.people; place = m.hall; control.onLink?.('on');
      for (const o of m.others) { looks.set(o.id, sanitizeAppearance(o.a)); move(o.id, o); engine.setAv(o.id, o.av?.mic ?? false, o.av?.ear ?? true); onAv(o.id, o.av?.ear ?? true); }
      send({ t: 'av', ...mine });
      me = m.me; m.bikes?.forEach(bike);
      engine.enterRoom(m.room ?? null); heard = true;
      inRaid = !!m.raid;
      if (!m.raid) { engine.exitRaid(); dispatchEvent(new CustomEvent('bb-raid-off')); }
      if (m.maze) { engine.mazeSeed(m.maze.seed); for (const id of m.maze.gone) engine.mazeGone(id); }
      dispatchEvent(new CustomEvent<boolean>('bb-round', { detail: m.raid?.mode === 'round' }));
      if (m.raid) void engine.enterRaid(m.raid);
      // This device holds the hero now: coming back after a lost connection takes the place back from its own stale socket.
      take = true;
      dispatchEvent(new CustomEvent<BarEvent>('bb-bar', { detail: { t: 'reset', back: true } }));
      engine.setPump(null); dispatchEvent(new CustomEvent<PumpEvent>('bb-pump', { detail: { t: 'reset' } }));
      if (pendingGo) { send({ t: 'go', ...pendingGo }); pendingGo = null; }
    } else if (m.t === 'room') { engine.enterRoom(m.room);
    } else if (m.t === 'go') { onGo(m.error);
    } else if (m.t === 'c') { const { t: _t, ...line } = m; onChat([line], true); }
    else if (m.t === 'ch') onChat(m.lines, false);
    else if (m.t === 'say') { engine.say(m.id, m.text, m.final); onSay(m.id, m.text); }
    else if (m.t === 's') move(m.id, m);
    else if (m.t === 'b') bike(m);
    else if (m.t === 'in') { looks.set(m.id, sanitizeAppearance(m.a)); engine.population = m.people; }
    else if (m.t === 'out') { looks.delete(m.id); engine.leave(m.id); engine.population = m.people; }
    else if (m.t === 'av') { engine.setAv(m.id, m.mic, m.ear); onAv(m.id, m.ear); }
    else if (m.t === 'look') { const a = sanitizeAppearance(m.a); looks.set(m.id, a); engine.relook(m.id, a); }
    else if (m.t === 'd') onDuel(m);
    else if (m.t === 'v') onVoice(m);
    else if (m.t === 'aura') onAura(m.aura, m.delta ?? 1);
    else if (m.t === 'friend') onFriend(String(m.from), m.state === 'yes' ? 'yes' : 'in');
    else if (m.t === 'interior') engine.applyInteriorConfig(m.config);
    // The admin changed the plan of the hall: the furniture is built once, so the page reloads (spread out, so not everybody reloads at the same second).
    else if (m.t === 'plan' || m.t === 'theme') setTimeout(() => location.reload(), 3000 + Math.random() * 7000);
    else if (m.t === 'sb') engine.snowball(m);
    else if (m.t === 'ms') engine.mazeSeed(m.seed);
    else if (m.t === 'rb') engine.mazeJump(m.x, m.z);
    else if (m.t === 'rw') engine.raidState(m);
    else if (m.t === 'rs') engine.raidShot(m);
    else if (m.t === 'rl') engine.raidLoot(m.id);
    else if (m.t === 'rk') engine.raidBoom(m);
    else if (m.t === 'rd') engine.raidPile(m);
    else if (m.t === 'rn') engine.raidNote(m);
    else if (m.t === 'rp') dispatchEvent(new CustomEvent<RoundPhaseMsg>('bb-round-phase', { detail: m }));
    else if (m.t === 'rsite') dispatchEvent(new CustomEvent<RoundSiteMsg>('bb-round-site', { detail: m }));
    else if (m.t === 're') dispatchEvent(new CustomEvent('bb-round-effect', { detail: { ...m, mine: m.by === me } }));
    else if (m.t === 'rv') dispatchEvent(new CustomEvent<RoundRevealMsg>('bb-round-reveal', { detail: m }));
    else if (m.t === 'rr') dispatchEvent(new CustomEvent<RoundRefuseMsg>('bb-round-refuse', { detail: m }));
    else if (m.t === 'ro') dispatchEvent(new CustomEvent<string | null>('bb-round-role', { detail: m.role }));
    else if (m.t === 'rx') dispatchEvent(new CustomEvent<RaidFeedMsg>('bb-raid-feed', { detail: m }));
    else if (m.t === 'rt') dispatchEvent(new CustomEvent<RaidLobbyMsg>('bb-raid-team', { detail: m }));
    else if (m.t === 'rend') dispatchEvent(new CustomEvent<RaidEnd>('bb-raid-end', { detail: m }));
    else if (m.t === 'mf') { engine.mazeAnswer(m.id, m.state); dispatchEvent(new CustomEvent<MazeFound>('bb-maze-find', { detail: m })); }
    else if (m.t === 'mg') engine.mazeGone(m.id);
    else if (m.t === 'mine') for (const id of m.ids) engine.mazeGone(id);
    else if (m.t === 'mm') dispatchEvent(new CustomEvent<MazeMark[]>('bb-maze-marks', { detail: m.list.map((k) => ({ ...k, name: looks.get(k.id)?.name ?? '' })) }));
    else if (m.t === 'mgo') { if (typeof m.x === 'number' && typeof m.z === 'number') engine.mazeJump(m.x, m.z); else dispatchEvent(new CustomEvent<string>('bb-maze-go', { detail: m.error ?? 'not_here' })); }
    else if (m.t === 'o') engine.orderId(m.sim, m.id);
    else if (m.t === 'bq' || m.t === 'bo' || m.t === 'bs') dispatchEvent(new CustomEvent<BarEvent>('bb-bar', { detail: m as unknown as BarEvent }));
    else if (m.t === 'pp') { const { t: _t, end, names, ...view } = m; engine.setPump(view.broken ? view : null); dispatchEvent(new CustomEvent<PumpEvent>('bb-pump', { detail: { t: 'pp', view, end, names } })); }
    else if (m.t === 'pw') dispatchEvent(new CustomEvent<PumpEvent>('bb-pump', { detail: m }));
    else if (m.t === 'sp' || m.t === 'kr') dispatchEvent(new CustomEvent('bb-paid', { detail: { pay: m.pay } }));
    else if (m.t === 'pr') dispatchEvent(new CustomEvent('bb-piano-pay', { detail: { pay: m.pay, grade: m.grade } }));
    else if (m.t === 'n') remoteNote(m.id, m.m, m.v, m.on, engine.distances().get(m.id) ?? 99);
    else if (m.t === 'k') onKaraoke(m);
    else if (m.t === 'j') onJukebox(m);
    else if (m.t === 'q') onLine(m);
    else if (m.t === 'g') match.receive(m);
    else if (m.t === 'p') party.receive(m);
    else if (m.t === 'z') puzzle.receive(m);
  };
  const pulse = new Pulse();
  const open = () => {
    again = 0; pulse.open(Date.now());
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { send({ a: look(), ...(take ? { take: true } : {}), ...(place ? { hall: place } : {}) }); match.ready(); party.ready(); };
    ws.onmessage = (e) => { pulse.hear(Date.now()); read(JSON.parse(e.data as string) as Message); };
    ws.onclose = (e) => lost(e.code);
  };
  const lost = (code: number) => {
    if (gone) return;
    match.lost(); party.lost(); puzzle.lost();
    dispatchEvent(new CustomEvent<BarEvent>('bb-bar', { detail: { t: 'reset', back: false } }));
    engine.setPump(null); dispatchEvent(new CustomEvent<PumpEvent>('bb-pump', { detail: { t: 'reset' } }));
    for (const id of looks.keys()) engine.leave(id);
    looks.clear(); engine.population = 1;
    // The hero is in the bar on another device (4006), or another device took control (4002): do not fight over the place, the player decides.
    const why = closed(code);
    if (why === 'elsewhere' || why === 'taken') { gone = true; clearInterval(timer); return control.onLost?.(why); }
    // The admin removed this player: start again from the beginning.
    if (why === 'reset') return location.reload();
    // Blocked, or the session is over: trying again changes nothing, so the player is told.
    if (why !== 'retry') { gone = true; clearInterval(timer); return control.onLink?.(why); }
    control.onLink?.('lost');
    again = window.setTimeout(open, Math.min(15000, 600 * 2 ** tries++) * (0.7 + Math.random() * 0.6));
  };
  /** The line is dead but the browser has not noticed: let go of the socket and start again. */
  const drop = () => { ws.onopen = ws.onmessage = ws.onclose = null; ws.close(); lost(1006); };
  const retry = () => { if (!again || gone) return; clearTimeout(again); tries = 0; open(); };
  const seen = () => { if (document.visibilityState === 'visible') retry(); }, doubt = () => pulse.doubt();
  addEventListener('online', retry); addEventListener('offline', doubt); document.addEventListener('visibilitychange', seen);
  open(); match.link = send; party.link = send; puzzle.link = send; engine.askBike = (m) => send({ t: 'b', ...m }); engine.askSnow = (m) => send({ t: 'sb', ...m }); engine.askOrder = (m) => send({ t: 'o', ...m }); engine.askFind = (id) => send({ t: 'mf', id }); engine.askPump = (m) => send({ t: 'pm', ...m }); engine.askRaid = (m) => send(m as Record<string, unknown>);
  const timer = setInterval(() => {
    if (!again) { const p = pulse.look(Date.now()); if (p === 'dead') return drop(); if (p === 'ask') send({ t: 'hb' }); }
    const now = Date.now(), { id: _, ...s } = engine.state(''), key = `${s.floor},${s.tx},${s.tz},${s.pose},${s.h},${s.st ?? ''}`;
    if (((key !== last && now - sentAt > sendPause(inRaid)) || now - sentAt > 12000) && ws.readyState === WebSocket.OPEN) { last = key; sentAt = now; send({ t: 's', ...s }); }
  }, 100);
  return {
    go: (room, token) => { if (heard) send({ t: 'go', room, ...(token ? { token } : {}) }); else pendingGo = { room, ...(token ? { token } : {}) }; },
    raid: (what, to) => send({ t: 'rq', do: what, ...(to ? { to } : {}) }), round: (m) => send(m), chat: (text) => send({ t: 'c', text }), mazeGo: (to) => send({ t: 'mgo', to }), say: (text, final) => send({ t: 'say', text, final }),
    pump: (m) => send({ t: 'pm', ...m }), piano: (song) => send(song ? { t: 'ps', song } : { t: 'pe' }), line: (move, song, ok) => send({ t: 'q', do: move, ...(song ? { song } : {}), ...(ok ? { ok: true } : {}) }), serve: (id, mix) => send({ t: 'os', id, ...mix }), tend: (on) => send({ t: 'bw', on }), order: (drink) => { if (!heard || ws.readyState !== WebSocket.OPEN) return false; send({ t: 'bo', drink }); return true; }, unorder: () => send({ t: 'bx' }), mixed: (id, mix) => send({ t: 'bs', id, ...mix }), sing: (k) => send({ t: 'k', ...k }), duel: (m) => send({ t: 'd', ...m }), look: (a) => send({ t: 'look', a }), av: (mic, ear) => { mine = { mic, ear }; send({ t: 'av', mic, ear }); }, voice: (m) => send({ t: 'v', ...m }), note: (midi, v, on) => send({ t: 'n', m: midi, v: Math.round(v * 100) / 100, on }),
    retry,
    leave: () => { gone = true; removeEventListener('online', retry); removeEventListener('offline', doubt); document.removeEventListener('visibilitychange', seen); match.leave(); match.link = null; party.leave(); party.link = null; puzzle.stop(); puzzle.link = null; engine.askBike = () => undefined; engine.askSnow = () => undefined; engine.askOrder = () => undefined; engine.askFind = () => undefined; engine.askPump = () => undefined; engine.askRaid = () => undefined; clearInterval(timer); clearTimeout(again); ws.close(); for (const id of looks.keys()) engine.leave(id); },
  };
}
