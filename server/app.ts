import { createHash, randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Db, Who } from './db';
import { describe } from './device';
import { cityOf, place } from './geo';
import { placeIdOf, searchPlaces } from './places';
import { buildMap, type PlayerMap } from './playerMap';

let playerMapCache: { at: number; map: PlayerMap } | null = null;
import { CITY_FORM, cityUk } from '../src/models/profile';
import * as lib from './library';
import { classify } from './source';
import { fetchCityMap, fetchTile, cleanOsmCache, DEFAULT_CITY } from './osm';

/** A Christmas song ordered like a hit (numbers 101 and up): the same price, the same queue. */
import { Halls, clothe, type Member } from './halls';
import { Matches } from './matches';
import type { MatchGame } from '../src/game/games';
import type { PartyGame } from '../src/game/party';
import { Parties } from './party';
import { Puzzles } from './puzzles';
import { card, iceServers, prepare } from './social';
import { createTgLink, type TgLink, type TgLinkOptions } from './telegram-link';
import { nickProblem } from '../src/game/names';
import { cleanLinks } from '../src/game/tv';
import { TvClock } from './tv';
import { AURA, type PlayerStats } from '../src/game/ranks';
import { DEFAULT_INTERIOR_CONFIG, sanitizeInteriorConfig } from '../src/game/interior-style';
import { layoutProblems } from '../src/game/floor-layout';
import { ROOM_KINDS, roomName, sanitizeRoom } from '../src/game/room';
import { roomTokenHash, type RoomView, type StoredRoom } from './rooms';
import { applyPlan, checkPlan, currentPlanConfig, sanitizePlan } from '../src/game/layout';
import { DEFAULT_GROWTH, PLAN_COUNT, composePlan, sanitizeGrowth, type Growth } from '../src/game/growth';
import { EMPTY_PLAN, type PlanConfig } from '../src/game/plan-types';
import { adminAlert, bidAlert, errorAlert, inviteAlert, nickAlert, topUpAlert, visitAlert, visitorAlert, type Alert, type Keys } from './alerts';

/** A game link: a game for two (match) or a table for a company (party). */
export type TableLink = { kind: 'match'; game: MatchGame; host: string; until: number; n: number } | { kind: 'party'; game: PartyGame; host: string; until: number; n: number };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** A link card: only a PNG of exactly the size the card is drawn at (the signature, then the width and height in its header). */
const isCard = (png: Buffer) => png.length >= 1000 && png.subarray(0, 8).equals(PNG) && png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630;

/** What a browser may call, and with which arguments. */
const PLAYER: Record<string, string[]> = {
  house_state: [],
  my_room: [], room_create: ['name', 'kind', 'layout', 'style', 'token_hash'], room_save: ['layout', 'style'], room_rename: ['name'], room_access: ['kind', 'token_hash'], room_delete: [],
  my_profile: [], guest_reviews: [], leave_review: ['scale', 'rating', 'note'], withdraw_review: [], order_song: ['hit'], buy_item: ['item'], buy_cart: ['cart'], use_item: ['stock'], use_bag: ['item'], brew_secret: ['item'], claim_reward: ['kind'], play_dice: ['stake'], save_appearance: ['look'], save_profile_details: ['bio', 'hobbies', 'socials', 'share_socials', 'goals'], save_passport: ['age', 'city', 'trait', 'place_id'], confirm_adult: [], finish_welcome: [], set_nick: ['nick'], buy_wear: ['item'], upgrade_gear: ['item', 'level'], give_aura: ['target'], friend_ask: ['target'], friend_answer: ['other', 'yes'], friend_remove: ['other'], my_friends: [], drop_butt: ['place', 'x', 'z'], light_up: ['kind'], return_glass: ['place'], fine_crossing: [], my_raid: [], raid_upgrade: ['item', 'level'],
  current_ads: [], my_bids: [], place_bid: ['slot', 'title', 'subtitle', 'link_url', 'image', 'contact', 'amount', 'details', 'frames'], ad_click: ['ad'], my_invite: [], claim_invite: ['code'], my_transactions: [], arcade_start: ['game'], arcade_finish: ['run', 'score'], leaderboard: ['game'], ad_look: ['ad', 'kind'],
};
const ADMIN: Record<string, string[]> = { admin_overview: [], admin_users: ['search', 'page'], admin_block: ['id', 'off'], admin_bids: [], admin_set_bid: ['id', 'status', 'note'], admin_set_slot: ['slot', 'title', 'subtitle', 'min_bid'], admin_visits: [], admin_remove_users: ['target'], admin_interior_get: [], admin_interior_set: ['config'], admin_plan_get: [], admin_plan_set: ['config'], admin_theme_set: ['christmas'], admin_plans_get: [], admin_plan_save: ['slot', 'name', 'config'], admin_growth_set: ['enabled', 'rooms'], admin_set_role: ['id', 'admin'], admin_people: ['search', 'kind', 'page'], admin_stats: [], admin_activity: [], admin_people_bulk: ['ids', 'action'], admin_set_wallet: ['id', 'wallet'], admin_set_vip: ['id', 'vip'], admin_player: ['id'], admin_sources: [], admin_set_nick: ['id', 'nick'] };
const admin_noise = new Set(['my_profile', 'my_friends', 'current_ads', 'my_bids', 'ad_click', 'ad_look', 'my_invite', 'leaderboard', 'guest_reviews', 'arcade_start']);
const DAY = 86400, hash = (s: string) => createHash('sha256').update(s).digest();

class Refuse extends Error { constructor(readonly status: number, code: string) { super(code); } }

/** Where a request came from, read the same way everywhere (rate limits, visits, the city lookup). Behind a proxy the address comes in a header:
 * `x-real-ip` when the proxy sets it, else the first address of `x-forwarded-for`. Without a proxy it is the socket's own address. */
export function clientAddress(req: Pick<IncomingMessage, 'headers' | 'socket'>): string {
  const real = req.headers['x-real-ip'], forwarded = req.headers['x-forwarded-for'];
  const pick = (v: string | string[] | undefined) => String(Array.isArray(v) ? v[0] : v ?? '').split(',')[0].trim();
  const found = pick(real) ? 'x-real-ip' : pick(forwarded) ? 'x-forwarded-for' : 'socket';
  // Said once per process and per source (never the address itself), so the logs show which header the host's proxy really sends.
  if (!heardFrom.has(found)) { heardFrom.add(found); console.log(`client address read from ${found}`); }
  return pick(real) || pick(forwarded) || req.socket.remoteAddress || 'unknown';
}
const heardFrom = new Set<string>();
/** A bucket of `burst` that fills at `rate` a second; `take` says whether one more is allowed. */
export function takeFrom(buckets: Map<string, { n: number; at: number }>, key: string, rate: number, burst: number, now = Date.now()): boolean {
  const b = buckets.get(key) ?? { n: burst, at: now };
  b.n = Math.min(burst, b.n + ((now - b.at) / 1000) * rate); b.at = now; buckets.set(key, b);
  if (b.n < 1) return false;
  b.n--;
  return true;
}
/** A player's calls to the database functions: 20 a second, 40 in a burst. */
export const RPC_RATE = 20, RPC_BURST = 40;

export interface Options { adminPassword?: string; /** The code on the staff-room door: two letters and two digits. */ adminPin?: string; limits?: boolean; /** Mixed into the stored form of an address, so the database never holds the address itself. */
  salt?: string;
  /** Looks up the country and city of visitors (their address goes to a lookup service). */
  geo?: boolean;
  /** Called with a message for the owner when something worth knowing happens. */ notify?: (text: string, keys?: Keys) => void; /** Sends the sign-in code by e-mail. Without it, codes are only written to the server log (development). */ sendMail?: (to: string, code: string) => Promise<void>; /** Lets the cash machine give play money. */ testMoney?: boolean; /** The login bot (a different bot from the owner's): it hands out the t.me links and reads the Start presses. Without it, Telegram is switched off. */ telegram?: TgLinkOptions }
export interface App {
  halls: Halls;
  /** @returns false when the address is not part of the game server. */
  http: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;
  upgrade: (req: IncomingMessage, socket: Duplex, head: Buffer) => boolean;
  close: () => void;
  /** The login bot, when Telegram is set up (tests feed it updates directly). */
  telegram: TgLink | null;
  /** What a game link stands for, for its link card; null once it has stopped working. */
  tableLink: (code: string) => TableLink | null;
  /** The picture the host's browser drew for a game link, while the link works. */
  tableCard: (code: string) => Buffer | null;
}

export function createApp(db: Db, { adminPassword, adminPin, limits = true, testMoney = false, notify = () => undefined, sendMail, salt = 'barboss', geo = false, telegram }: Options = {}): App {
  const say = (a: Alert) => notify(a.text, a.keys);
  const tg = telegram ? createTgLink(db, telegram) : null;
  const player = testMoney ? { ...PLAYER, top_up: ['amount'] } : PLAYER;
  // Games for two and tables for a company keep each other's players apart.
  const matches: Matches = new Matches(async (uid, game, rival) => { const n = await db.call<number>({ uid }, 'match_won', { game, rival }); if (n > 0) await act(uid, 'game_won', game); return n; }, (m) => parties.has(m), async (uid) => { const n = await db.call<number>({ uid }, 'prize', { kind: 'duel_win' }); if (n > 0) await act(uid, 'game_won', 'duel_win'); return n; });
  const parties: Parties = new Parties(async (uid, game) => { const n = await db.call<number>({ uid }, 'match_won', { game }); if (n > 0) await act(uid, 'game_won', game); return n; }, (m) => matches.has(m));
  /** A game link that still works, whichever kind of game it is for. */
  const linkOf = (code: string): TableLink & { uid: string } | null => {
    const m = matches.link(code);
    if (m) return { kind: 'match', game: m.game, host: m.host, uid: m.uid, until: m.until, n: 1 };
    const p = parties.link(code);
    return p ? { kind: 'party', game: p.game, host: p.host, uid: p.uid, until: p.until, n: p.n } : null;
  };
  const tableCards = new Map<string, { png: Buffer; until: number }>();
  const halls = new Halls();
  const tv = new TvClock(); let tvLoaded = false;
  halls.anySeason = testMoney;
  halls.findRoom = async (id) => {
    const { rows } = await db.query('select id, name, owner, kind, token_hash, layout, style from public.rooms where id = $1', [id]), r = rows[0] as Record<string, unknown> | undefined;
    if (!r) return null;
    try { return { id: String(r.id), name: String(r.name), owner: String(r.owner), kind: r.kind as StoredRoom['kind'], tokenHash: (r.token_hash as string | null) ?? null, ...sanitizeRoom(r.layout, r.style) }; } catch { return null; }
  };
  halls.pianoPay = (uid, kind) => db.call<number>({ uid }, 'prize', { kind });
  halls.karaokePay = async (uid) => { const n = await db.call<number>({ uid }, 'prize', { kind: 'karaoke' }); if (n > 0) await act(uid, 'song_sung', 'karaoke'); return n; };
  halls.servePay = async (uid, kind) => { const n = await db.call<number>({ uid }, 'prize', { kind }); if (n > 0 && kind === 'serve_perfect') await act(uid, 'served', kind); return n; };
  halls.sell = async (uid, drink) => {
    try { await db.call({ uid }, 'buy_item', { item: drink }); } catch (e) { const code = (e as { code?: string }).code === 'P0001' ? (e as Error).message : null; if (!code) console.error('sell', (e as Error).message); return code ?? 'failed'; }
    await act(uid, COCKTAILS.has(drink) ? 'cocktail' : 'purchase', drink); return null;
  };
  halls.tendPay = async (uid, kind, drink) => { const n = await db.call<number>({ uid }, 'tend_pay', { kind, drink }); if (n > 0 && kind === 'tend_perfect') await act(uid, 'served', kind); return n; };
  // For trying the pump without waiting: how soon a new hall's pump first breaks (milliseconds).
  halls.pumpOn = process.env.PUMP_ON === '1';
  halls.raidOn = process.env.RAID_ON === '1';
  halls.cityOn = process.env.CITY_ON === '1' || testMoney;
  // 'round' is the mirror bar (three against three, attack and defence); anything else keeps the old extraction raid.
  halls.raidMode = process.env.RAID_MODE === 'round' ? 'round' : 'extraction';
  halls.roleOf = (uid) => db.call<string | null>({ uid }, 'my_raid_role', {});
  halls.roleSave = (uid, role) => db.call({ uid }, 'set_raid_role', { role });
  halls.statsOf = async (uid) => ((await db.query('select public.player_stats($1) stats', [uid])).rows[0] as { stats: PlayerStats }).stats;
  halls.roundPay = (uid) => db.call<number>({ uid }, 'prize', { kind: 'round_win' });
  halls.raidAuto = true;
  halls.raidPay = (uid) => db.call<number>({ uid }, 'prize', { kind: 'raid_exit' });
  halls.raidBank = (uid, scrap) => db.call({ uid }, 'raid_bank_add', { scrap });
  halls.raidGear = (uid) => db.call<{ gear: unknown }>({ uid }, 'my_raid', {}).then((r) => r.gear);
  if (Number(process.env.PUMP_FIRST_MS) > 0) halls.pumpFirst = Number(process.env.PUMP_FIRST_MS);
  halls.pumpPay = (uid) => db.call<number>({ uid }, 'prize', { kind: 'pump_fix' });
  halls.onAct = (uid, kind) => void (AURA[kind] ? aura(uid, kind) : act(uid, kind, ''));
  halls.mazePay = (uid, day, id, kind, stars) => db.call({ uid }, 'maze_pick', { day, find: id, kind, stars });
  halls.mazeDepth = (uid, depth) => void db.call({ uid }, 'maze_depth', { depth }).catch((e: Error) => console.error('maze_depth', e.message));
  halls.mazeMine = async (uid, day) => (await db.query('select find from public.maze_finds where user_id = $1 and day = $2 limit 200', [uid, day])).rows.map((r) => String((r as { find: string }).find));
  halls.areFriends = async (a, b) => (await db.query('select 1 from public.friends where accepted_at is not null and ((asker = $1 and target = $2) or (asker = $2 and target = $1))', [a, b])).rows.length > 0;
  halls.mate = (m, id) => parties.mate(m, id) ?? matches.mate(m, id);
  matches.ended = (uids, real, leaver) => { if (real) for (const uid of uids) void act(uid, 'match_played', ''); if (leaver) void aura(leaver, 'match_left'); };
  parties.left = (uid) => void aura(uid, 'table_left');
  const puzzles = new Puzzles(async (uid, game, score, win, day) => { const n = await db.call<number>({ uid }, 'puzzle_done', { game, score, win, day }); if (n > 0) await act(uid, 'game_won', game); return n; }, salt);
  halls.start();
  try { cleanOsmCache(); } catch (e) { console.error('osm cache clean', (e as Error).message); }
  void db.query('select christmas from public.site_settings where one').then(({ rows }) => { halls.winter = !!rows[0]?.christmas; }).catch((e: Error) => console.error('theme', e.message));
  // The hall as the admin left it, so a restart does not bring the old furniture back.
  // The plan is put together from the plan library: each room shows the plan chosen for it, and a room opens when enough players have registered.
  let effective: PlanConfig = EMPTY_PLAN;
  const refreshPlan = async (announce: boolean): Promise<void> => {
    const [lib, grow, count] = await Promise.all([db.query('select slot, config from public.plan_library order by slot'), db.query('select enabled, rooms from public.growth_settings where one'), db.query('select count(*)::int n from public.profiles where not blocked')]);
    const plans: PlanConfig[] = Array.from({ length: PLAN_COUNT }, () => EMPTY_PLAN);
    for (const r of lib.rows) { try { plans[Number(r.slot)] = sanitizePlan(r.config); } catch { /* a broken plan stays empty */ } }
    let growth: Growth; try { growth = sanitizeGrowth(grow.rows[0]); } catch { growth = DEFAULT_GROWTH; }
    const next = composePlan(plans, growth, Number(count.rows[0]?.n ?? 0));
    if (JSON.stringify(next) === JSON.stringify(effective)) return;
    effective = next; applyPlan(next);
    if (announce) halls.broadcast({ t: 'plan' });
  };
  void refreshPlan(false).catch((e: Error) => console.error('plan', e.message));
  /** The uploaded songs the music machine may play by itself. */
  const refreshLibrary = async (): Promise<void> => {
    const [all, bar] = await Promise.all([lib.jukeboxTracks(db), lib.barTracks(db)]);
    halls.library = all;
    // A changed bar playlist restarts the filler in every hall; an unchanged one is left playing.
    if (JSON.stringify(bar) !== JSON.stringify(halls.bar)) halls.setBar(bar);
  };
  void refreshLibrary().catch((e: Error) => console.error('library', e.message));
  // A paid song that never got to play (its hall emptied): the money comes back once.
  halls.refund = (uid, song) => void db.call({ uid }, 'refund_song', { song }).catch((e: Error) => console.error('refund', e.message));
  /** Records an act for the admin's numbers, once the server itself has paid for it. */
  async function act(uid: string, kind: string, item: string): Promise<void> {
    await db.query('insert into public.activity (user_id, kind, item) values ($1, $2, $3)', [uid, kind, item]).catch((e: Error) => console.error('activity', e.message));
    if (AURA[kind]) await aura(uid, kind);
  }
  /** Gives or takes aura by the rules in src/game/ranks.ts; the player sees only the change, and the hall sees the new number on the name tag. */
  async function aura(uid: string, kind: string): Promise<void> {
    const rule = AURA[kind];
    if (!rule) return;
    try {
      const { rows } = await db.query('select public.aura_event($1, $2, $3, $4) r', [uid, kind, rule.delta, rule.cap]), r = rows[0]?.r as { aura: number; delta: number } | undefined;
      if (!r?.delta) return;
      for (const m of halls.of(uid)) { halls.renew(m, { ...m.card, aura: r.aura }); m.send(JSON.stringify({ t: 'aura', aura: r.aura, delta: r.delta })); }
    } catch (e) { console.error('aura', (e as Error).message); }
  }
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 }), alive = new WeakSet<WebSocket>(), tries = new Map<string, number[]>(), rpcBuckets = new Map<string, { n: number; at: number }>();

  /** At most `n` of something per address in `seconds`. */
  const limit = (req: IncomingMessage, what: string, n: number, seconds: number) => {
    if (!limits) return;
    const ip = clientAddress(req), key = `${what} ${ip}`, now = Date.now(), list = (tries.get(key) ?? []).filter((t) => t > now - seconds * 1000);
    if (list.length >= n) throw new Refuse(429, 'too_fast');
    tries.set(key, [...list, now]);
  };
  const body = async (req: IncomingMessage, max: number): Promise<Buffer> => {
    const parts: Buffer[] = []; let size = 0;
    for await (const c of req) { size += (c as Buffer).length; if (size > max) throw new Refuse(413, 'too_big'); parts.push(c as Buffer); }
    return Buffer.concat(parts);
  };
  const cookie = (req: IncomingMessage, name: string) => new RegExp(`(?:^|; )${name}=([\\w-]{43})(?:;|$)`).exec(req.headers.cookie ?? '')?.[1];
  const PIN = /^[A-Za-z]{2}\d{2}$/;
  /** A secret as it is stored: salted and slow, so a copy of the database does not give the password away. */
  const seal = (secret: string): string => { const salt = randomBytes(16); return `s1$${salt.toString('hex')}$${scryptSync(secret, salt, 32).toString('hex')}`; };
  const unseal = (secret: string, sealed: string): boolean => { const [v, salt, key] = sealed.split('$'); return v === 's1' && !!salt && !!key && timingSafeEqual(scryptSync(secret, Buffer.from(salt, 'hex'), 32), Buffer.from(key, 'hex')); };
  const stored = async (): Promise<{ password_hash: string | null; pin_hash: string | null }> => (await db.query('select password_hash, pin_hash from public.admin_codes where one')).rows[0] as { password_hash: string | null; pin_hash: string | null } ?? { password_hash: null, pin_hash: null };
  /** A password chosen in the panel replaces the one from the environment. */
  const passwordOk = async (given: unknown): Promise<boolean> => {
    const { password_hash } = await stored(), g = String(given ?? '');
    if (password_hash) return unseal(g, password_hash);
    return !!adminPassword && timingSafeEqual(hash(g), hash(adminPassword));
  };
  const pinOk = async (given: unknown): Promise<boolean> => {
    const { pin_hash } = await stored(), g = String(given ?? '').toUpperCase();
    if (pin_hash) return unseal(g, pin_hash);
    return !!adminPin && timingSafeEqual(hash(g), hash(adminPin.toUpperCase()));
  };
  /** A player whose profile has the admin role gets into the panel from their own session, without the shared password. */
  const roleAdmin = async (req: IncomingMessage): Promise<Who | null> => {
    const token = cookie(req, 'bb');
    if (!token) return null;
    const { rows } = await db.query('select 1 from public.sessions s join public.profiles p on p.user_id = s.user_id where s.token = $1 and s.expires_at > now() and p.is_admin and not p.blocked', [hash(token)]);
    return rows.length ? { admin: true } : null;
  };
  const who = async (req: IncomingMessage, admin = false): Promise<Who | null> => {
    const token = cookie(req, admin ? 'bb_admin' : 'bb');
    if (!token) return admin ? roleAdmin(req) : null;
    const { rows } = await db.query('select user_id from public.sessions where token = $1 and expires_at > now()', [hash(token)]);
    if (!rows.length || !rows[0].user_id !== admin) return admin ? roleAdmin(req) : null;
    return admin ? { admin: true } : { uid: String(rows[0].user_id) };
  };
  const start = async (req: IncomingMessage, res: ServerResponse, user: string | null): Promise<void> => {
    const token = randomBytes(32).toString('base64url'), days = user ? 365 : 1;
    await db.query(`insert into public.sessions values ($1, $2, now() + $3 * interval '1 day')`, [hash(token), user, days]);
    res.setHeader('set-cookie', `${user ? 'bb' : 'bb_admin'}=${token}; Path=/; HttpOnly; SameSite=${user ? 'Lax' : 'Strict'}; Max-Age=${days * DAY}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`);
  };

  /** Whoever opens the staff door gets a diamond by their name in the world. */
  async function markAdmin(req: IncomingMessage): Promise<void> {
    const me = await who(req);
    if (!me?.uid) return;
    await db.call(me, 'my_profile', {});
    await db.query('update public.profiles set is_admin = true where user_id = $1', [me.uid]);
    const c = card(await db.call(me, 'my_profile', {}));
    for (const m of halls.of(me.uid)) halls.renew(m, c);
  }
  const address = clientAddress;
  const ipHash = (req: IncomingMessage) => createHash('sha256').update(`${salt}|${address(req)}`).digest('hex').slice(0, 32);
  /** Records a visit (at most one per player per half hour) and tells the owner who came, on what, and whether this address is new. */
  /** Remembers where a player was standing when they left (on the street level only), for their next visit. */
  async function keepSpot(m: Member): Promise<void> {
    const at = m.last as { x: number; z: number; yaw: number; floor: string } | null;
    if (!at || at.floor !== 'ground' || ![at.x, at.z, at.yaw].every(Number.isFinite)) return;
    await db.query('update public.profiles set last_spot = $2 where user_id = $1', [m.uid, JSON.stringify({ x: at.x, z: at.z, yaw: at.yaw })]);
  }
  async function visited(req: IncomingMessage, uid: string): Promise<void> {
    const ip = ipHash(req), d = describe(String(req.headers['user-agent'] ?? ''));
    const { rows: recent } = await db.query(`select 1 from public.visits where user_id = $1 and created_at > now() - interval '30 minutes'`, [uid]);
    if (recent.length) return;
    const { rows: seen } = await db.query('select count(*)::int as n from public.visits where ip_hash = $1', [ip]);
    const first = Number(seen[0].n) === 0, where = geo ? await place(address(req)) : '';
    await db.query('insert into public.visits (user_id, ip_hash, device, kind, place, first) values ($1, $2, $3, $4, $5, $6)', [uid, ip, d.label, d.kind, where, first]);
    await aura(uid, 'visit_day');
    const others = Number((await db.query('select count(distinct user_id)::int as n from public.visits where ip_hash = $1', [ip])).rows[0].n);
    const { rows: who } = await db.query(`select coalesce(appearance ->> 'name', '') as name, (select count(*) from public.visits where user_id = $1)::int as times from public.profiles where user_id = $1`, [uid]);
    const name = String(who[0]?.name || 'Без імені'), times = Number(who[0]?.times ?? 1);
    if (times <= 1 && who[0]?.name) halls.notice(`Новий відвідувач у барі: ${who[0].name}. Привітайте!`);
    say(visitAlert(uid, name, d.label, d.kind, where, times, first, others));
  }

  /** What a guest did, for the admin's numbers: only acts the database has accepted. */
  const COCKTAILS = new Set(['try-vyshni', 'kyivskyi-mul', 'karpatskyi-vechir', 'kozatska-vdacha', 'odeskyi-briz', 'lvivskyi-doshch']), DRINKS = new Set(['red-bull', 'zhyvchyk', 'kvas', 'soda']);
  async function counted(me: Who, fn: string, args: Record<string, unknown>): Promise<void> {
    if (!me.uid) return;
    const item = String(args.item ?? args.stock ?? args.kind ?? '');
    const kind = fn === 'upgrade_gear' ? 'purchase' : fn === 'buy_item' ? (COCKTAILS.has(item) ? 'cocktail' : 'purchase') : fn === 'light_up' ? 'cigarette' : fn === 'use_item' ? (item === 'cigarettes' ? 'cigarette' : item === 'coffee' ? 'coffee' : item === 'pet_food' ? 'pet_fed' : 'snack')
      : fn === 'use_bag' ? (DRINKS.has(item) ? 'soft_drink' : item.startsWith('secret-') ? 'secret_cocktail' : 'bag_item') : fn === 'brew_secret' ? 'secret_brewed' : fn === 'order_song' ? 'song_ordered' : fn === 'play_dice' ? 'dice'
      : fn === 'claim_reward' ? (item === 'karaoke' ? 'song_sung' : item.endsWith('_win') ? 'game_won' : item.startsWith('piano') ? 'piano_played' : item === 'dishes' ? 'dishes_washed' : '') : '';
    if (fn === 'buy_cart' && args.cart && typeof args.cart === 'object') { for (const [id, n] of Object.entries(args.cart as Record<string, number>)) await db.query('insert into public.activity (user_id, kind, item) select $1, $2, $3 from generate_series(1, $4::int)', [me.uid, COCKTAILS.has(id) ? 'cocktail' : 'purchase', id.slice(0, 40), Math.min(9, Math.max(1, Number(n) || 1))]); return; }
    if (kind) await act(me.uid, kind, item.slice(0, 40));
  }

  /** Tells the owner about the moments that matter. */
  async function tell(me: Who, fn: string, args: Record<string, unknown>, out: unknown): Promise<void> {
    if (admin_noise.has(fn) || !me.uid) return;
    if (fn === 'place_bid') {
      const b = (out as { id: string; slot: number; title: string; amount: number }[])[0];
      if (b) say(bidAlert(b, me.uid));
    } else if (fn === 'set_nick') say(nickAlert(me.uid, (out as { nick?: string }).nick ?? args.nick));
    else if (fn === 'top_up') say(topUpAlert(me.uid, args.amount));
    else if (fn === 'claim_invite') {
      const { rows } = await db.query('select invited_by from public.profiles where user_id = $1', [me.uid]);
      if (rows[0]?.invited_by) say(inviteAlert(me.uid));
    }
  }

  async function answer(req: IncomingMessage, res: ServerResponse, path: string): Promise<unknown> {
    if (path === '/api/health') { await db.query('select 1'); return { ok: true, now: Date.now(), people: halls.list().reduce((a, h) => a + h.people, 0), halls: halls.list().length }; }
    // Asked while the player types a nickname. Rate-limited so the list of names cannot be read out one by one.
    if (path.startsWith('/api/library')) {
      // Players: the songs and their words. The audio itself is sent by `http` below.
      if (!(await who(req)) && !(await who(req, true))) throw new Refuse(401, 'no_auth');
      if (path === '/api/library') return await lib.listPublic(db);
      if (path === '/api/library/playlists') return await lib.playlistsPublic(db);
      const id = Number(/^\/api\/library\/(\d+)\/lyrics$/.exec(path)?.[1]);
      if (!Number.isInteger(id)) throw new Refuse(404, 'not_found');
      const found = await lib.lyricsOf(db, id);
      if (!found) throw new Refuse(404, 'not_found');
      return found;
    }
    if (path.startsWith('/api/admin/library')) {
      // The admin's song library: list, upload a file, change the facts or the lyrics, remove.
      if (!(await who(req, true))) throw new Refuse(403, 'not_admin');
      const sub = path.slice('/api/admin/library'.length), q = new URL(req.url ?? '/', 'http://x').searchParams;
      if (sub === '' && req.method === 'GET') return await lib.listAdmin(db);
      if (sub === '/playlist' && req.method === 'GET') return await lib.barGet(db);
      if (sub === '/playlists' && req.method === 'GET') return await lib.playlistsAdmin(db);
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      if (sub === '/skip') return { halls: halls.skipBar() };
      if (sub.startsWith('/playlists/')) {
        // The admin's named playlists: create or change, delete, put in order. The bar may be following one, so its music is refreshed.
        const v = JSON.parse((await body(req, 40_000)).toString() || '{}') as Record<string, unknown>;
        if (sub === '/playlists/save') {
          const p = lib.playlistInput(v); if (!p) throw new Refuse(400, 'bad_playlist');
          const id = await lib.playlistSave(db, p); if (id === null) throw new Refuse(404, 'no_playlist');
          await refreshLibrary(); return { id };
        }
        if (sub === '/playlists/delete') { if (!(await lib.playlistRemove(db, Number(v.id)))) throw new Refuse(404, 'no_playlist'); }
        else if (sub === '/playlists/order') { if (!(await lib.playlistOrder(db, v.ids))) throw new Refuse(400, 'bad_playlist'); }
        else throw new Refuse(404, 'not_found');
        await refreshLibrary(); return { ok: true };
      }
      if (sub === '/playlist') {
        // What plays when nobody has paid: everything shuffled, the admin's list in order, or one song on repeat.
        const p = lib.barInput(JSON.parse((await body(req, 20_000)).toString() || '{}') as Record<string, unknown>, await lib.barGet(db));
        if (!p) throw new Refuse(400, 'bad_playlist');
        await lib.barSet(db, p); await refreshLibrary();
        return await lib.barGet(db);
      }
      if (sub === '/upload') {
        const data = await body(req, lib.MAX_AUDIO), mime = lib.sniffAudio(data), f = lib.facts(Object.fromEntries(q));
        if (!mime) throw new Refuse(400, 'bad_audio');
        if (!f) throw new Refuse(400, 'bad_song');
        const id = await lib.add(db, f, Number(q.get('duration')), mime, data);
        await refreshLibrary();
        return { id };
      }
      const input = JSON.parse((await body(req, 100_000)).toString() || '{}') as Record<string, unknown>, id = Number(input.id);
      if (!Number.isInteger(id)) throw new Refuse(400, 'bad_song');
      if (sub === '/delete') { if (!(await lib.remove(db, id))) throw new Refuse(404, 'no_song'); }
      else if (sub === '/update') {
        const f = lib.facts(input);
        if (!f) throw new Refuse(400, 'bad_song');
        if (!(await lib.update(db, id, f, typeof input.lyrics === 'string' ? input.lyrics : undefined, input.duration === undefined ? undefined : Number(input.duration)))) throw new Refuse(404, 'no_song');
      } else throw new Refuse(404, 'not_found');
      await refreshLibrary();
      return { ok: true };
    }
    if (path === '/api/nick-free') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      limit(req, 'nick', 40, 60);
      const nick = new URL(req.url ?? '/', 'http://x').searchParams.get('n') ?? '', problem = nickProblem(nick);
      if (problem) return { free: false, why: problem };
      const me = await who(req), { rows } = await db.query('select 1 from public.profiles where public.nick_key(nick) = public.nick_key($1) and user_id is distinct from $2::uuid', [nick, me?.uid ?? null]);
      return { free: !rows.length, why: rows.length ? 'nick_taken' : null };
    }
    // The settlement autosuggest of the sign-up: public data, no account needed.
    if (path === '/api/places') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      limit(req, 'places', 240, 60);
      return searchPlaces(new URL(req.url ?? '/', 'http://x').searchParams.get('q') ?? '');
    }
    // Where the players are from, for the map: counts only, and groups under three people stay hidden (server/playerMap.ts). Cached for a minute.
    if (path === '/api/player-map') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      limit(req, 'player-map', 60, 60);
      if (!playerMapCache || Date.now() - playerMapCache.at > 60_000) {
        const { rows } = await db.query('select place_id, count(*)::int as n from public.profiles where place_id is not null group by place_id');
        playerMapCache = { at: Date.now(), map: buildMap(rows.map((r) => [Number(r.place_id), Number(r.n)] as [number, number])) };
      }
      return playerMapCache.map;
    }
    if (path === '/api/interior') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      const { rows } = await db.query('select config from public.interior_settings where one');
      if (!rows.length) throw new Error('interior settings are missing');
      // Settings saved before the floor plans were part of them are read as the built-in plans.
      try { return sanitizeInteriorConfig(rows[0].config); } catch { return DEFAULT_INTERIOR_CONFIG; }
    }
    if (path === '/api/tv' || path === '/api/admin/tv') {
      // The lounge television. Anybody reads the links and what is on air; only the admin changes them, and only YouTube addresses are kept.
      const admin = path === '/api/admin/tv';
      if (admin && !(await who(req, true))) throw new Refuse(403, 'not_admin');
      if (admin && req.method === 'POST') {
        const v = JSON.parse((await body(req, 40_000)).toString() || '{}') as Record<string, unknown>, links = cleanLinks(v.links);
        await db.query('update public.bar_tv set enabled = $1, links = $2, updated_at = now() where one', [v.enabled === true, links]);
        tv.set(links, Date.now());
      } else if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      const { rows } = await db.query('select enabled, links from public.bar_tv where one');
      const enabled = !!rows[0]?.enabled, links = (rows[0]?.links as string[] | undefined) ?? [];
      if (!tvLoaded) { tvLoaded = true; tv.set(links, Date.now()); }
      if (enabled) await tv.learnLists(Date.now());
      const on = enabled ? tv.view(Date.now()) : { now: null, ask: [], videos: [] };
      return { enabled, links, ...on };
    }
    if (path === '/api/tv/report') {
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      if (!(await who(req))?.uid) throw new Refuse(401, 'no_auth');
      const v = JSON.parse((await body(req, 8_000)).toString() || '{}') as Record<string, unknown>, d = v.duration as { id?: unknown; sec?: unknown } | undefined, l = v.list as { id?: unknown; ids?: unknown } | undefined;
      tv.report({
        ended: typeof v.ended === 'string' ? v.ended : undefined,
        duration: d && typeof d.id === 'string' && typeof d.sec === 'number' ? { id: d.id, sec: d.sec } : undefined,
        list: l && typeof l.id === 'string' && Array.isArray(l.ids) ? { id: l.id, ids: l.ids.filter((i): i is string => typeof i === 'string') } : undefined,
      }, Date.now());
      return { ok: true };
    }
    if (path === '/api/theme') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      const { rows } = await db.query('select christmas from public.site_settings where one');
      return { christmas: !!rows[0]?.christmas };
    }
    if (path === '/api/plan') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      return effective;
    }
    if (path === '/api/profile/card') {
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      const input = JSON.parse((await body(req, 1024)).toString() || '{}') as { target?: unknown; nick?: unknown };
      // A figure in the same hall, or a name from the guest list.
      let uid: string | null = null;
      if (typeof input.target === 'string') uid = halls.beside(me.uid, input.target);
      else if (typeof input.nick === 'string' && input.nick.length <= 24) uid = (await db.query('select user_id from public.profiles where public.nick_key(nick) = public.nick_key($1)', [input.nick])).rows[0]?.user_id as string | undefined ?? null;
      else throw new Refuse(400, 'bad_profile_target');
      if (!uid) throw new Refuse(404, 'profile_unavailable');
      const { rows } = await db.query('select nick, aura, owned, is_admin, vip, appearance, bio, hobbies, goals, socials, share_socials, city, trait, public.friend_state($2, $1) friend, public.player_stats($1) stats from public.profiles where user_id = $1 and not blocked', [uid, me.uid]);
      if (!rows.length) throw new Refuse(404, 'profile_unavailable');
      const profile = rows[0], appearance = clothe(profile.appearance, card(profile));
      return {
        nick: String(profile.nick ?? appearance.name),
        aura: Number(profile.aura),
        appearance,
        // Age stays private: strangers see the character and the city, not the number.
        city: String(profile.city ?? ''),
        trait: String(profile.trait ?? ''),
        bio: String(profile.bio ?? ''),
        hobbies: profile.hobbies ?? [],
        goals: profile.goals ?? [],
        socials: profile.share_socials ? profile.socials ?? [] : [],
        friend: String(profile.friend ?? 'none'),
        stats: profile.stats,
        me: uid === me.uid,
      };
    }
    if (path === '/api/hall-of-fame') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      const { rows } = await db.query('select public.hall_of_fame() r');
      return rows[0]?.r ?? [];
    }
    if (path === '/api/guests') {
      if (req.method !== 'GET') throw new Refuse(404, 'not_found');
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      const { rows } = await db.query('select public.recent_guests() r');
      return rows[0]?.r ?? [];
    }
    const pic = /^\/api\/ads\/([0-9a-f-]{36})\.jpg$/.exec(path);
    if (pic && req.method === 'GET') {
      const { rows } = await db.query('select data from public.ad_images where id = $1', [pic[1]]);
      if (!rows.length) throw new Refuse(404, 'not_found');
      res.setHeader('cache-control', 'public, max-age=31536000, immutable');
      return Buffer.from(rows[0].data as Uint8Array);
    }
    // What a friend link shows: who invited you, with their hero and a few numbers. Public by design, the owner shares the link themselves.
    const inviter = /^\/api\/invite\/([a-z0-9]{4,16})$/i.exec(path);
    if (inviter && req.method === 'GET') {
      limit(req, 'invite', 60, 60);
      const { rows } = await db.query(`select p.nick, p.aura, p.owned, p.is_admin, p.vip, p.appearance, p.city, p.trait, (select count(*) from public.profiles f where f.invited_by = p.user_id)::int as joined from public.profiles p where p.invite_code = $1 and not p.blocked`, [inviter[1].toLowerCase()]);
      if (!rows.length) throw new Refuse(404, 'not_found');
      const profile = rows[0], appearance = clothe(profile.appearance, card(profile));
      return { nick: String(profile.nick ?? appearance.name), aura: Number(profile.aura), joined: Number(profile.joined), city: String(profile.city ?? ''), trait: String(profile.trait ?? ''), appearance };
    }
    if (req.method !== 'POST') throw new Refuse(404, 'not_found');

    if (path === '/api/session') {
      if (await who(req)) return { testMoney };
      limit(req, 'session', 60, 3600);
      // The page tells where the visitor came from; only the kind of source and a host are kept.
      const seen = JSON.parse((await body(req, 2000)).toString() || '{}') as Record<string, unknown>, from = classify({ ...seen, agent: req.headers['user-agent'] }, String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(':')[0]);
      const { rows } = await db.query('insert into public.users (source, source_detail) values ($1, $2) returning id', [from.source, from.detail]);
      await start(req, res, String(rows[0].id));
      const dv = describe(String(req.headers['user-agent'] ?? '')), known = Number((await db.query('select count(*)::int as n from public.visits where ip_hash = $1', [ipHash(req)])).rows[0].n) > 0;
      say(visitorAlert(dv.label, dv.kind, from.source, from.detail, known));
      return { testMoney };
    }
    // The city to suggest in the sign-up, from the address of the request. Empty when unknown, outside our list, or the lookup is off.
    // Whether this hero is in the bar from another device right now: the title screen then offers to take control instead of entering.
    if (path === '/api/elsewhere') {
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      return { elsewhere: halls.of(me.uid).length > 0 };
    }
    if (path === '/api/place') {
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'place', 20, 3600);
      const raw = geo ? await cityOf(address(req)) : '';
      const city = cityUk(raw) || (CITY_FORM.test(raw) ? raw : '');
      return { city, place: city ? placeIdOf(city) : null };
    }
    if (path === '/api/email/state') {
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      return { email: (await db.query('select email from public.users where id = $1', [me.uid])).rows[0]?.email ?? null };
    }
    if (path === '/api/email/start') {
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'mail', 6, 3600);
      const email = String((JSON.parse((await body(req, 500)).toString() || '{}') as { email?: unknown }).email ?? '').trim().toLowerCase();
      if (email.length > 120 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email)) throw new Refuse(400, 'bad_email');
      // One code per address per minute, so nobody can use the form to flood a mailbox.
      if (limits && (await db.query(`select 1 from public.email_codes where email = $1 and sent_at > now() - interval '1 minute'`, [email])).rows.length) throw new Refuse(429, 'too_fast');
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      await db.query(`insert into public.email_codes (email, code, user_id, expires_at) values ($1, $2, $3, now() + interval '10 minutes')
        on conflict (email) do update set code = $2, user_id = $3, expires_at = now() + interval '10 minutes', tries = 0, sent_at = now()`, [email, hash(`${salt}:${email}:${code}`), me.uid]);
      if (sendMail) await sendMail(email, code).catch(() => { throw new Refuse(502, 'mail_failed'); });
      else console.log(`[mail] code for ${email}: ${code}`);
      return { ok: true };
    }
    if (path === '/api/email/verify') {
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'mailcheck', 30, 3600);
      const given = JSON.parse((await body(req, 500)).toString() || '{}') as { email?: unknown; code?: unknown; replace?: unknown };
      const email = String(given.email ?? '').trim().toLowerCase(), code = String(given.code ?? '').replace(/\s/g, '');
      const row = (await db.query('select code, user_id, expires_at > now() as live, tries from public.email_codes where email = $1', [email])).rows[0];
      if (!row || !row.live || Number(row.tries) >= 5 || row.user_id !== me.uid) throw new Refuse(400, 'bad_code');
      const same = timingSafeEqual(Buffer.from(row.code as Uint8Array), hash(`${salt}:${email}:${code}`));
      if (!same) { await db.query('update public.email_codes set tries = tries + 1 where email = $1', [email]); throw new Refuse(400, 'bad_code'); }
      const owner = (await db.query('select id from public.users where lower(email) = $1', [email])).rows[0]?.id as string | undefined;
      if (owner && owner !== me.uid) {
        // The address already holds a saved hero. Taking it over replaces the one on this device, so the player must say so.
        if (given.replace !== true) return { conflict: true };
        await db.query('delete from public.email_codes where email = $1', [email]);
        const token = cookie(req, 'bb');
        if (token) await db.query('delete from public.sessions where token = $1', [hash(token)]);
        await start(req, res, owner);
        return { ok: true, switched: true };
      }
      await db.query('update public.users set email = $2, email_at = now() where id = $1', [me.uid, email]);
      await db.query('delete from public.email_codes where email = $1', [email]);
      return { ok: true, switched: false };
    }
    // A created hero (it has a nickname) keeps at least one way back: taking off the only link is refused.
    const lastLink = async (uid: string, off: 'email' | 'telegram') => {
      const r = (await db.query('select u.email, p.tg_id, p.nick from public.users u left join public.profiles p on p.user_id = u.id where u.id = $1', [uid])).rows[0];
      return !!r?.nick && !(off === 'email' ? r.tg_id : r.email);
    };
    // Taking the address off the hero. The hero stays on this device; without Telegram it can no longer be brought back elsewhere.
    if (path === '/api/email/unlink') {
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'mailoff', 10, 3600);
      if (await lastLink(me.uid, 'email')) throw new Refuse(409, 'last_link');
      await db.query('update public.users set email = null, email_at = null where id = $1', [me.uid]);
      return { email: null };
    }
    // Coming back to a saved hero from a device with no session: a code goes to the address, and typing it signs in.
    // The answer is the same whether or not the address is known, so the form cannot be used to find out who plays.
    if (path === '/api/email/signin') {
      limit(req, 'signin', 8, 3600);
      const email = String((JSON.parse((await body(req, 500)).toString() || '{}') as { email?: unknown }).email ?? '').trim().toLowerCase();
      if (email.length > 120 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email)) throw new Refuse(400, 'bad_email');
      const owner = (await db.query('select id from public.users where lower(email) = $1', [email])).rows[0]?.id as string | undefined;
      if (owner) {
        if (limits && (await db.query(`select 1 from public.email_codes where email = $1 and sent_at > now() - interval '1 minute'`, [email])).rows.length) throw new Refuse(429, 'too_fast');
        const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
        await db.query(`insert into public.email_codes (email, code, user_id, expires_at) values ($1, $2, $3, now() + interval '10 minutes')
          on conflict (email) do update set code = $2, user_id = $3, expires_at = now() + interval '10 minutes', tries = 0, sent_at = now()`, [email, hash(`${salt}:${email}:${code}`), owner]);
        if (sendMail) await sendMail(email, code).catch(() => { throw new Refuse(502, 'mail_failed'); });
        else console.log(`[mail] sign-in code for ${email}: ${code}`);
      }
      return { ok: true };
    }
    if (path === '/api/email/signin/verify') {
      limit(req, 'signincheck', 30, 3600);
      const given = JSON.parse((await body(req, 500)).toString() || '{}') as { email?: unknown; code?: unknown };
      const email = String(given.email ?? '').trim().toLowerCase(), code = String(given.code ?? '').replace(/\s/g, '');
      const row = (await db.query('select code, user_id, expires_at > now() as live, tries from public.email_codes where email = $1', [email])).rows[0];
      const owner = (await db.query('select id from public.users where lower(email) = $1', [email])).rows[0]?.id as string | undefined;
      // A code that was sent to link an address to a new hero has a different user_id and must not sign anybody in.
      if (!row || !owner || row.user_id !== owner || !row.live || Number(row.tries) >= 5) throw new Refuse(400, 'bad_code');
      if (!timingSafeEqual(Buffer.from(row.code as Uint8Array), hash(`${salt}:${email}:${code}`))) { await db.query('update public.email_codes set tries = tries + 1 where email = $1', [email]); throw new Refuse(400, 'bad_code'); }
      await db.query('delete from public.email_codes where email = $1', [email]);
      const token = cookie(req, 'bb');
      if (token) await db.query('delete from public.sessions where token = $1', [hash(token)]);
      await start(req, res, owner);
      return { ok: true };
    }
    // Leaving this device. A hero without an address would be lost for good, so that needs an explicit `force`.
    if (path === '/api/logout') {
      const me = await who(req);
      const given = JSON.parse((await body(req, 200)).toString() || '{}') as { force?: unknown };
      if (me?.uid && given.force !== true && !(await db.query('select u.email, p.tg_id from public.users u left join public.profiles p on p.user_id = u.id where u.id = $1', [me.uid])).rows.some((r) => r.email || r.tg_id)) throw new Refuse(409, 'save_first');
      const token = cookie(req, 'bb');
      if (token) await db.query('delete from public.sessions where token = $1', [hash(token)]);
      res.setHeader('set-cookie', `bb=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`);
      return { ok: true };
    }
    // Telegram: the page opens t.me/<bot>?start=<code>, the player presses Start in the app, and the login bot finishes the job (server/telegram-link.ts).
    if (path === '/api/telegram/config') return { bot: telegram?.bot ?? null };
    if (path === '/api/telegram/start') {
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      if (!tg) throw new Refuse(503, 'telegram_off');
      limit(req, 'tgstart', 30, 600);
      const kind = (JSON.parse((await body(req, 200)).toString() || '{}') as { kind?: unknown }).kind === 'signin' ? 'signin' : 'link';
      const me = await who(req);
      if (kind === 'link' && !me?.uid) throw new Refuse(401, 'no_auth');
      const { url, code, poll } = tg.issue(kind, kind === 'link' ? me!.uid! : null);
      return { url, code, poll };
    }
    if (path === '/api/telegram/check') {
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      if (!tg) throw new Refuse(503, 'telegram_off');
      limit(req, 'tgcheck', 600, 600);
      const given = JSON.parse((await body(req, 500)).toString() || '{}') as { code?: unknown; poll?: unknown };
      const r = tg.check(String(given.code ?? ''), String(given.poll ?? ''));
      if (r.state !== 'done') return r.state === 'error' ? { state: 'error', error: r.error } : { state: r.state === 'confirm' ? 'wait' : r.state };
      const me = await who(req);
      if (r.kind === 'link') { if (me?.uid !== r.uid) throw new Refuse(401, 'no_auth'); return { state: 'done', profile: await db.call(me, 'my_profile', {}) }; }
      // A sign-in: this device becomes that hero.
      const token = cookie(req, 'bb');
      if (token) await db.query('delete from public.sessions where token = $1', [hash(token)]);
      await start(req, res, r.uid);
      return { state: 'done', switched: true };
    }
    if (path === '/api/telegram/unlink') {
      if (req.method !== 'POST') throw new Refuse(404, 'not_found');
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'tg', 10, 60);
      if (await lastLink(me.uid, 'telegram')) throw new Refuse(409, 'last_link');
      await db.query(`update public.profiles set tg_id = null, tg_username = null, socials = (select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(socials) s where s ->> 'platform' <> 'telegram') where user_id = $1`, [me.uid]);
      return await db.call(me, 'my_profile', {});
    }
    if (path === '/api/voice') { if (!(await who(req))) throw new Refuse(401, 'no_auth'); return await iceServers(); }
    if (path === '/api/admin/login') {
      limit(req, 'login', 10, 900);
      const { password } = JSON.parse((await body(req, 1000)).toString()) as { password?: string };
      if (!(await passwordOk(password))) throw new Refuse(403, (await stored()).password_hash || adminPassword ? 'bad_password' : 'no_admin');
      await start(req, res, null);
      say(adminAlert('password')); await markAdmin(req);
      return { ok: true };
    }
    if (path === '/api/admin/pin') {
      // The door code opens the same admin session as the password. Few tries: 6 per quarter of an hour from one address.
      limit(req, 'pin', 6, 900);
      const { pin } = JSON.parse((await body(req, 200)).toString()) as { pin?: string };
      const have = !!((await stored()).pin_hash || adminPin), ok = PIN.test(String(pin)) && (await pinOk(pin));
      if (!ok) { if (have) say(adminAlert('bad_pin')); throw new Refuse(403, have ? 'bad_pin' : 'no_admin'); }
      await start(req, res, null);
      say(adminAlert('pin')); await markAdmin(req);
      return { ok: true };
    }
    if (path === '/api/admin/me') return { admin: !!(await who(req, true)) };
    if (path === '/api/admin/codes') {
      // The admin changes the door code and the password here. The current password is asked again, so a stolen door code or a left-open tab cannot take the password over.
      if (String(req.method) !== 'POST' || !(await who(req, true))) throw new Refuse(403, 'not_admin');
      limit(req, 'codes', 6, 900);
      const input = JSON.parse((await body(req, 1000)).toString() || '{}') as { current?: string; password?: string; pin?: string };
      if ((await stored()).password_hash || adminPassword) { if (!(await passwordOk(input.current))) throw new Refuse(403, 'bad_password'); }
      const wantPassword = typeof input.password === 'string' && input.password !== '', wantPin = typeof input.pin === 'string' && input.pin !== '';
      if (!wantPassword && !wantPin) throw new Refuse(400, 'nothing_to_change');
      if (wantPassword && (input.password!.length < 10 || input.password!.length > 100)) throw new Refuse(400, 'weak_password');
      if (wantPin && !PIN.test(input.pin!)) throw new Refuse(400, 'bad_pin_format');
      await db.query('insert into public.admin_codes (one) values (true) on conflict do nothing');
      if (wantPassword) await db.query('update public.admin_codes set password_hash = $1, updated_at = now() where one', [seal(input.password!)]);
      if (wantPin) await db.query('update public.admin_codes set pin_hash = $1, updated_at = now() where one', [seal(input.pin!.toUpperCase())]);
      // A new password signs everybody else out of the admin.
      if (wantPassword) { const mine = cookie(req, 'bb_admin'); await db.query('delete from public.sessions where user_id is null and token <> $1', [hash(mine ?? '')]); }
      say(adminAlert([wantPassword && 'пароль', wantPin && 'код дверей'].filter(Boolean) as string[]));
      return { ok: true };
    }
    if (path === '/api/admin/logout') {
      const token = cookie(req, 'bb_admin');
      if (token) await db.query('delete from public.sessions where token = $1', [hash(token)]);
      res.setHeader('set-cookie', 'bb_admin=; Path=/; Max-Age=0');
      return { ok: true };
    }
    if (path === '/api/ads/image') {
      const me = await who(req);
      if (!me) throw new Refuse(401, 'no_auth');
      const data = await body(req, 700_000);
      if (data.length < 100 || data[0] !== 0xff || data[1] !== 0xd8) throw new Refuse(400, 'bad_image');
      const { rows } = await db.query(`insert into public.ad_images (user_id, data) select $1, $2 where (select count(*) from public.ad_images where user_id = $1 and created_at > now() - interval '1 day') < 10 returning id`, [me.uid, data]);
      if (!rows.length) throw new Refuse(429, 'too_fast');
      return { id: rows[0].id };
    }

    const tableCode = /^\/api\/table-card\/([a-z0-9]{6,12})$/.exec(path)?.[1];
    if (tableCode) {
      // The picture of a game link, drawn by the host's browser. Only the host of a link that still works may give one; it lives as long as the link.
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'tablecard', 20, 600);
      const l = linkOf(tableCode);
      if (!l || l.uid !== me.uid) throw new Refuse(404, 'not_found');
      const png = await body(req, 500_000);
      if (!isCard(png)) throw new Refuse(400, 'bad_image');
      const now = Date.now();
      for (const [k, c] of tableCards) if (c.until < now) tableCards.delete(k);
      if (tableCards.size >= 300) tableCards.delete(tableCards.keys().next().value!);
      tableCards.set(tableCode, { png, until: l.until });
      return { ok: true };
    }

    if (path === '/api/invite-card') {
      const me = await who(req);
      if (!me?.uid) throw new Refuse(401, 'no_auth');
      limit(req, 'invitecard', 20, 600);
      const png = await body(req, 500_000);
      if (!isCard(png)) throw new Refuse(400, 'bad_image');
      const { rows } = await db.query(`insert into public.invite_cards (user_id, png) select user_id, $2 from public.profiles where user_id = $1 and invite_code is not null and not blocked on conflict (user_id) do update set png = excluded.png, updated_at = now() returning updated_at`, [me.uid, png]);
      if (!rows.length) throw new Refuse(400, 'no_invite');
      return { ok: true };
    }

    const fn = /^\/api\/rpc\/(\w+)$/.exec(path)?.[1] ?? '', admin = Object.hasOwn(ADMIN, fn), names = admin ? ADMIN[fn] : Object.hasOwn(player, fn) ? player[fn] : null;
    if (!names) throw new Refuse(404, 'not_found');
    const me = await who(req, admin);
    if (!me) throw new Refuse(401, admin ? 'not_admin' : 'no_auth');
    // One door for every database call: a player may make 20 a second (40 in a burst), whatever the call.
    if (limits && !admin && !takeFrom(rpcBuckets, me.uid!, RPC_RATE, RPC_BURST)) throw new Refuse(429, 'too_fast');
    const given = JSON.parse((await body(req, fn === 'admin_plan_set' || fn === 'admin_plan_save' || fn === 'admin_interior_set' || fn === 'room_create' || fn === 'room_save' ? 60_000 : 10_000)).toString() || '{}') as Record<string, unknown>, args = Object.fromEntries(names.map((n) => [n, given[n] ?? null]));
    if (fn === 'admin_interior_set') {
      try { args.config = sanitizeInteriorConfig(args.config); } catch { throw new Refuse(400, 'bad_interior_settings'); }
      // Furniture in a doorway, a sealed room or two things in one place would only be found by the players: say so now.
      const drawn = args.config as ReturnType<typeof sanitizeInteriorConfig>;
      if ((['upper', 'basement'] as const).some((floor) => layoutProblems(floor, drawn.layouts[floor]).length)) throw new Refuse(400, 'blocked_interior');
    }
    // A player's room: the drawing is checked here, and the token of a private room is made here: the browser never chooses it, and only its hash is kept.
    let token: string | null = null;
    if (fn.startsWith('room_')) {
      if (limits && fn !== 'room_delete') limit(req, 'room', 12, 60);
      try {
        if (fn === 'room_create' || fn === 'room_rename') args.name = roomName(args.name);
        if (fn === 'room_create' || fn === 'room_save') { const d = sanitizeRoom(args.layout, args.style); args.layout = d.layout; args.style = d.style; }
      } catch (e) { throw new Refuse(400, (e as Error).message); }
      if (fn === 'room_create' || fn === 'room_access') {
        if (!ROOM_KINDS.includes(args.kind as never)) throw new Refuse(400, 'bad_room');
        token = args.kind === 'private' ? randomBytes(24).toString('base64url') : null;
        args.token_hash = token ? roomTokenHash(token) : null;
      }
    }
    if (fn === 'admin_growth_set') {
      try { const g = sanitizeGrowth({ enabled: args.enabled === true || args.enabled === 'true', rooms: args.rooms }); args.enabled = g.enabled; args.rooms = g.rooms; } catch { throw new Refuse(400, 'bad_growth'); }
    }
    // A plan is tried on the live layout first: if a guest could no longer walk to a seat or a machine, it is refused and the old one comes back.
    let undo: (() => void) | null = null;
    if (fn === 'admin_plan_set') {
      const before = currentPlanConfig();
      try { args.config = sanitizePlan(args.config); } catch { throw new Refuse(400, 'bad_plan'); }
      applyPlan(args.config as ReturnType<typeof sanitizePlan>); undo = () => applyPlan(before);
      if (checkPlan().problems.length) { undo(); throw new Refuse(400, 'blocked_plan'); }
    }
    if (fn === 'admin_plan_save') {
      // The library plan is tried alone on the live layout, like a single plan: nobody may be locked out of a seat or a machine.
      const before = currentPlanConfig(), slot = Number(args.slot);
      if (!Number.isInteger(slot) || slot < 0 || slot >= PLAN_COUNT) throw new Refuse(400, 'bad_plan');
      try { args.config = sanitizePlan(args.config); } catch { throw new Refuse(400, 'bad_plan'); }
      applyPlan(args.config as PlanConfig);
      const problems = checkPlan().problems; applyPlan(before);
      if (problems.length) throw new Refuse(400, 'blocked_plan');
    }
    if (!admin) await prepare(db, halls, me, fn, args);
    let out: unknown;
    try { out = await db.call<unknown>(me, fn, args); } catch (e) { undo?.(); if (fn === 'order_song') halls.release(me.uid!); throw e; }
    if (fn === 'order_song') {
      const { song } = out as { song: number }, n = Number(args.hit), h = n >= lib.LIB_BASE ? await lib.asHit(db, n) : null;
      // The admin removed the song while it was being paid for: the money goes back.
      if (!h) { await db.call(me, 'refund_song', { song }); throw new Refuse(409, 'song_gone'); }
      // The buyer left the hall while paying: nothing is lost, the money goes back.
      if (!halls.enqueue(me.uid!, { id: song, hit: h.n, title: h.title, artist: h.artist, apple: h.apple, url: h.url, sec: h.sec })) { await db.call(me, 'refund_song', { song }); throw new Refuse(409, 'no_hall'); }
    }
    await tell(me, fn, args, out);
    if (!admin) void counted(me, fn, args).catch((e: Error) => console.error('activity', e.message));
    if (fn === 'set_nick' || fn === 'buy_wear' || fn === 'upgrade_gear') for (const m of halls.of(me.uid!)) halls.renew(m, card(out));
    // The smoker's own aura changed: their name tag shows it to the hall at once.
    if (fn === 'drop_butt' || fn === 'return_glass' || fn === 'fine_crossing') { const { aura } = out as { aura: number }; for (const m of halls.of(me.uid!)) halls.renew(m, { ...m.card, aura }); }
    // A new request or an accepted one: the other player's phone hears it at once, if they are in the bar.
    if (fn === 'friend_ask' && (out as { news?: boolean }).news) { const nick = halls.of(me.uid!)[0]?.card.nick ?? 'Гість', state = (out as { state: string }).state; for (const m of halls.of(String(args.target))) m.send(JSON.stringify({ t: 'friend', from: nick, state: state === 'yes' ? 'yes' : 'in' })); }
    if (fn === 'friend_answer' && args.yes === true) { const nick = halls.of(me.uid!)[0]?.card.nick ?? 'Гість'; for (const m of halls.of(String(args.other))) m.send(JSON.stringify({ t: 'friend', from: nick, state: 'yes' })); }
    if ((fn === 'friend_answer' && args.yes === true) || (fn === 'friend_ask' && (out as { state?: string }).state === 'yes' && (out as { news?: boolean }).news)) for (const uid of [me.uid!, String(fn === 'friend_ask' ? args.target : args.other)]) void aura(uid, 'friend_made');
    if (fn === 'leave_review') void aura(me.uid!, 'review_left');
    if (fn === 'claim_invite') void db.query('select invited_by from public.profiles where user_id = $1', [me.uid]).then(({ rows }) => rows[0]?.invited_by && aura(String(rows[0].invited_by), 'invite_joined'));
    if (fn === 'friend_ask') return { state: (out as { state: string }).state };
    // Friends see each other in the bar; requests show no whereabouts.
    if (fn === 'my_friends' || fn === 'friend_answer' || fn === 'friend_remove') { const mine = halls.of(me.uid!)[0]?.hall; return (out as { id: string; state: string }[]).map((f) => { const at = f.state === 'yes' ? halls.of(f.id)[0]?.hall : undefined; return { ...f, online: at !== undefined, here: at !== undefined && at === mine }; }); }
    if (fn === 'give_aura') { const { aura } = out as { aura: number }; for (const m of halls.of(String(args.target))) { halls.renew(m, { ...m.card, aura }); m.send(JSON.stringify({ t: 'aura', aura, delta: 1 })); } }
    if (fn === 'room_save' || fn === 'room_rename') halls.roomChanged({ ...(out as RoomView), owner: me.uid! });
    if (fn === 'room_delete' || fn === 'room_access') halls.roomClosed(me.uid!, fn === 'room_delete');
    if (token) return { ...(out as object), token };
    if (fn === 'admin_overview') return { ...(out as object), halls: halls.list(), online: halls.online() };
    if (fn === 'admin_interior_set') halls.broadcast({ t: 'interior', config: out });
    if (fn === 'admin_plan_set') { effective = EMPTY_PLAN; await refreshPlan(false); halls.broadcast({ t: 'plan' }); }
    if (fn === 'admin_plan_save' || fn === 'admin_growth_set') await refreshPlan(true);
    if (fn === 'admin_theme_set') { halls.winter = args.christmas === true || args.christmas === 'true'; halls.broadcast({ t: 'theme' }); }
    if (fn === 'admin_users') return (out as { id: string }[]).map((u) => ({ ...u, hall: halls.of(u.id)[0]?.hall ?? null }));
    if (fn === 'admin_remove_users') for (const [m, ws] of sockets) if (args.target ? m.uid === String(args.target) : !m.card.admin) ws.close(4005, 'reset');
    if (fn === 'admin_set_nick') for (const m of halls.of(String(args.id))) halls.renew(m, { ...m.card, nick: String(out) });
    if (fn === 'admin_set_vip') for (const m of halls.of(String(args.id))) halls.renew(m, { ...m.card, vip: args.vip === true || args.vip === 'true' });
    if (fn === 'admin_people_bulk' && (args.action === 'vip' || args.action === 'unvip')) for (const id of Array.isArray(args.ids) ? args.ids : []) for (const m of halls.of(String(id))) halls.renew(m, { ...m.card, vip: args.action === 'vip' });
    if (fn === 'admin_people_bulk' && (args.action === 'block' || args.action === 'remove')) for (const id of Array.isArray(args.ids) ? args.ids : []) for (const m of halls.of(String(id))) sockets.get(m)?.close(args.action === 'block' ? 4003 : 4005, args.action === 'block' ? 'blocked' : 'reset');
    if (fn === 'admin_block' && args.off) for (const m of halls.of(String(args.id))) sockets.get(m)?.close(4003, 'blocked');
    return out;
  }

  const sockets = new Map<Member, WebSocket>();
  /** How long one stay in the hall lasted, for the admin's numbers. Stays under five seconds are reloads, not visits. */
  const playTime = async (uid: string, since: number): Promise<void> => {
    const seconds = Math.min(86400, Math.round((Date.now() - since) / 1000));
    if (seconds >= 5) await db.query('insert into public.play_sessions (user_id, seconds) values ($1, $2)', [uid, seconds]);
  };
  async function connect(ws: WebSocket, req: IncomingMessage): Promise<void> {
    // The first message says what the player looks like; it may come before we know who this is.
    const first = new Promise<string>((ok) => ws.once('message', (d) => ok(String(d))));
    const me = await who(req);
    if (!me?.uid) return ws.close(4001, 'no_auth');
    let mine: Member['card'];
    // Only a real block ends the visit; a database that hiccups is a fault, and the browser tries again.
    try { mine = card(await db.call(me, 'my_profile', {})); } catch (e) { if ((e as Error).message === 'blocked') return ws.close(4003, 'blocked'); throw e; }
    let look: object, take = false, hint: unknown;
    try { const hello = JSON.parse(await first) as { a: object; take?: boolean; hall?: unknown }; look = hello.a ?? {}; take = hello.take === true; hint = hello.hall; } catch { return ws.close(4000, 'bad_hello'); }
    if (ws.readyState !== ws.OPEN) return;
    // One hero plays on one device at a time. Another device is refused until the player chooses to take control there.
    if (!take && halls.of(me.uid).length) return ws.close(4006, 'elsewhere');
    const m: Member = { id: randomUUID(), uid: me.uid, look: clothe(look, mine), card: mine, last: null, hall: 0, send: (t) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 200_000) ws.send(t); }, budget: 12, at: Date.now() };
    const back = halls.back(me.uid, hint);
    for (const old of halls.of(me.uid)) sockets.get(old)?.close(4002, 'taken');
    sockets.set(m, ws); halls.join(m, back === undefined ? undefined : { hall: back }); matches.join(m); parties.join(m);
    const joined = Date.now();
    void visited(req, me.uid).catch((e: Error) => console.error('visit', e.message));
    ws.on('message', (d) => {
      const text = String(d);
      const game = text.startsWith('{"t":"g"') ? matches : text.startsWith('{"t":"p"') ? parties : text.startsWith('{"t":"z"') ? puzzles : null;
      if (!game) return halls.receive(m, text);
      try { game.receive(m, JSON.parse(text) as Record<string, unknown>); } catch { /* not a message of ours */ }
    });
    ws.on('close', () => { void playTime(me.uid!, joined).catch((e: Error) => console.error('time', e.message)); sockets.delete(m); matches.leave(m); parties.leave(m); puzzles.leave(m); halls.leave(m); void keepSpot(m).catch((e: Error) => console.error('spot', e.message)); });
  }
  const beat = setInterval(() => {
    for (const ws of wss.clients) { if (!alive.has(ws)) { ws.terminate(); continue; } alive.delete(ws); ws.ping(); }
    for (const [k, l] of tries) if (l[l.length - 1] < Date.now() - DAY * 1000) tries.delete(k);
    for (const [k, b] of rpcBuckets) if (b.at < Date.now() - 60_000) rpcBuckets.delete(k);
  }, 30000);
  beat.unref();
  const grow = setInterval(() => void refreshPlan(true).catch((e: Error) => console.error('plan', e.message)), 60000);
  grow.unref();

  return {
    telegram: tg,
    halls,
    async http(req, res) {
      const path = (req.url ?? '/').split('?')[0];
      if (!path.startsWith('/api/')) return false;
      try {
        const audio = /^\/api\/library\/(\d+)\/audio$/.exec(path);
        if (audio && (req.method === 'GET' || req.method === 'HEAD')) {
          if (!(await who(req)) && !(await who(req, true))) throw new Refuse(401, 'no_auth');
          await lib.stream(db, Number(audio[1]), req, res);
          return true;
        }
        // OSM tile: GET /api/osm/:z/:x
        // City comes from the player's profile row; it is never trusted from the URL.
        // Whole city for the navigator: GET /api/osm/map
        const osmMatch = req.method === 'GET' ? /^\/api\/osm\/(?:map|(-?\d+)\/(-?\d+))$/.exec(path) : null;
        if (osmMatch) {
          const me = await who(req);
          if (!me?.uid) throw new Refuse(401, 'no_auth');
          const tileZ = Number(osmMatch[1]), tileX = Number(osmMatch[2]);
          const { rows: pr } = await db.query('select city from public.profiles where user_id = $1', [me.uid]);
          const rawCity = String(pr[0]?.city ?? '');
          const city = cityUk(rawCity) || DEFAULT_CITY;
          const whole = osmMatch[1] === undefined, buf = whole ? await fetchCityMap(city) : await fetchTile(city, tileZ, tileX);
          if (!buf) throw new Refuse(404, 'tile_not_found');
          res.setHeader('content-type', 'application/octet-stream');
          if (whole) res.setHeader('content-encoding', 'gzip');
          res.setHeader('cache-control', 'private, max-age=3600, stale-while-revalidate=86400');
          res.setHeader('x-content-type-options', 'nosniff');
          res.end(buf);
          return true;
        }
        const out = await answer(req, res, path);
        if (Buffer.isBuffer(out)) { res.setHeader('content-type', 'image/jpeg'); res.setHeader('x-content-type-options', 'nosniff'); res.end(out); } else { res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(out ?? null)); }
      } catch (e) {
        const err = e as Error & { code?: string }, known = err instanceof Refuse || err.code === 'P0001';
        if (!known && !/^(22|23)/.test(err.code ?? '') && !(err instanceof SyntaxError)) { console.error(path, err.message); say(errorAlert(path, err.message)); }
        res.statusCode = err instanceof Refuse ? err.status : 400; res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ error: known ? err.message : 'bad_request' }));
      }
      return true;
    },
    upgrade(req, socket, head) {
      if (req.url !== '/ws') return false;
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== (req.headers['x-forwarded-host'] ?? req.headers.host)) { socket.destroy(); return true; }
      wss.handleUpgrade(req, socket, head, (ws) => { alive.add(ws); ws.on('pong', () => alive.add(ws)); ws.on('error', () => ws.terminate()); void connect(ws, req).catch((e: Error) => { console.error('ws', e.message); ws.close(1011); }); });
      return true;
    },
    tableLink(code) { const l = linkOf(code); if (!l) return null; const { uid: _, ...shown } = l; return shown; },
    tableCard(code) { const c = tableCards.get(code); return c && c.until > Date.now() && linkOf(code) ? c.png : null; },
    close() { tg?.close(); clearInterval(beat); clearInterval(grow); halls.stop(); matches.close(); parties.close(); puzzles.close(); for (const ws of wss.clients) ws.terminate(); wss.close(); },
  };
}
