import { isRude, nickProblem } from '../src/game/names';
import { reviewProblem } from '../src/game/guestbook';
import { SONG_PRICE } from '../src/game/queue';
import { WEAR, dress } from '../src/game/wear';
import { BIN_LAND, BIN_REACH, THROW_MAX, nearDishTable, nearestBin, onZebra } from '../src/game/layout';
import { clock, redFor } from '../src/game/lights';
import { COP_SIGHT, copAt } from '../src/game/patrol';
import { NEW_YEAR, sanitizeAppearance } from '../src/models/look';
import { placeById } from './places';
import type { Db, Who } from './db';
import type { Card, Halls } from './halls';
import { isBeer } from '../src/game/pump';
import { LIB_BASE, asHit } from './library';

export const card = (profile: unknown): Card => { const { nick, aura, owned, is_admin, vip, gear } = profile as Card & { is_admin?: boolean; vip?: boolean }; return { nick, aura, owned, gear, admin: !!is_admin, vip: !!vip }; };
/** The only reward a browser may claim by itself. Everything else the server pays when it has seen the act, so a new
 *  game's prize is refused here without anybody having to remember to list it. */
export const BROWSER_PAID = new Set<unknown>(['dishes']);
/** Refusals travel like those raised in the database. */
const refuse = (code: string) => Object.assign(new Error(code), { code: 'P0001' });

/** Checks and completes what a browser asked for, before the database does it. */
export async function prepare(db: Db, halls: Halls, me: Who, fn: string, args: Record<string, unknown>): Promise<void> {
  if (fn === 'set_nick') { const p = nickProblem(args.nick); if (p) throw refuse(p); }
  // Hobbies the player wrote himself (`~Текст`) are public text: the form is checked in the database, rude words here.
  if (fn === 'save_profile_details' && Array.isArray(args.hobbies) && args.hobbies.some((h) => typeof h === 'string' && h.startsWith('~') && isRude(h.slice(1)))) throw refuse('bad_profile_hobbies');
  // A city picked from the list is stored by its id, and its name is the one on file, whatever the browser wrote.
  if (fn === 'save_passport' && args.place_id != null) {
    const found = Number.isInteger(args.place_id) ? placeById(args.place_id as number) : null;
    if (!found) throw refuse('bad_passport_city');
    args.city = found.name;
  }
  if (fn === 'claim_reward' && !BROWSER_PAID.has(args.kind)) throw refuse('no_reward');
  if (fn === 'buy_cart') {
    // No more kinds of thing in one cart than the shop has.
    const cart = args.cart, kinds = Number((await db.query('select count(*)::int n from public.catalog')).rows[0]?.n ?? 0);
    if (!cart || typeof cart !== 'object' || Array.isArray(cart) || Object.keys(cart).length > kinds) throw refuse('no_item');
  }
  // A broken pump pours no beer (game/pump).
  const wanted = fn === 'buy_item' ? [args.item] : fn === 'buy_cart' ? Object.keys(args.cart as object) : [];
  if (wanted.some(isBeer) && halls.dry(me.uid!)) throw refuse('no_beer');
  if (fn === 'buy_wear') {
    const item = String(args.item);
    if (!Object.hasOwn(WEAR, item)) throw refuse('no_item');
    // The winter-event things are sold only while the Christmas theme is on.
    if (NEW_YEAR.has(item) && !(await db.query('select 1 from public.site_settings where one and christmas')).rows.length) throw refuse('no_item');
    args.price = WEAR[item].price; args.need = WEAR[item].aura ?? 0; args.stars = WEAR[item].stars ?? 0;
  }
  if (fn === 'order_song') {
    // The price and the song come from the server's own list; the browser only says which number.
    const n = Number(args.hit);
    if (Number.isInteger(n) && n >= LIB_BASE) {
      if (!(await asHit(db, n))) throw refuse('song_gone');
      args.hit = n; args.price = SONG_PRICE; halls.reserve(me.uid!);
      return;
    }
    // Only the admin's library can be ordered: the built-in hits and carols are gone.
    throw refuse('song_gone');
  }
  if (fn === 'leave_review') { const p = reviewProblem(args.note); if (p) throw refuse(p); }
  if (fn === 'drop_butt') {
    // An urn only counts when the hall saw the player near enough: standing by one, or (a thrown butt) within a throw of where it came down, and that spot by an urn.
    const at = halls.of(me.uid!)[0]?.last as { x?: number; z?: number; tx?: number; tz?: number; floor?: string } | null | undefined;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined), lx = num(args.x), lz = num(args.z);
    delete args.x; delete args.z;
    const ground = !!at && (at.floor ?? 'ground') === 'ground', by = (x?: number, z?: number) => typeof x === 'number' && typeof z === 'number' && nearestBin({ x, z }).d <= BIN_REACH;
    // The hall's view of the player is a little late: a step and a half of slack on the throw.
    const thrown = lx !== undefined && lz !== undefined && nearestBin({ x: lx, z: lz }).d <= BIN_LAND + 0.2 && ground && [[at!.x, at!.z], [at!.tx, at!.tz]].some(([x, z]) => typeof x === 'number' && typeof z === 'number' && Math.hypot(x - lx, z - lz) <= THROW_MAX + 1.5);
    if (args.place === 'bin' && !thrown && !(ground && (by(at.x, at.z) || by(at.tx, at.tz)))) throw refuse('far_bin');
    if (args.place !== 'bin') args.place = 'street';
  }
  if (fn === 'return_glass') {
    // The dish table counts only when the hall last saw the player standing at it, or walking up to it.
    const at = halls.of(me.uid!)[0]?.last as { x?: number; z?: number; tx?: number; tz?: number; floor?: string } | null | undefined;
    const by = (x?: number, z?: number) => typeof x === 'number' && typeof z === 'number' && nearDishTable({ x, z });
    if (args.place === 'tray' && !(at && (at.floor ?? 'ground') === 'ground' && (by(at.x, at.z) || by(at.tx, at.tz)))) throw refuse('far_table');
    if (args.place !== 'tray') args.place = 'floor';
  }
  if (fn === 'fine_crossing') {
    // The browser only says "the officer fined me". The hall knows where the player stands, and the clock decides the colour.
    const at = halls.of(me.uid!)[0]?.last as { x?: number; z?: number; floor?: string } | null | undefined;
    const ok = !!at && (at.floor ?? 'ground') === 'ground' && typeof at.x === 'number' && typeof at.z === 'number' && onZebra({ x: at.x, z: at.z }) && Math.hypot(at.x - copAt(clock.now()).x, at.z - copAt(clock.now()).z) <= COP_SIGHT && redFor(clock.now());
    if (!ok) throw refuse('no_fine');
  }
  if (fn === 'give_aura' || fn === 'friend_ask') { args.target = halls.beside(me.uid!, String(args.target)); if (!args.target) throw refuse('gone'); }
  // Requests are answered and friends removed from the phone, where the other player may be anywhere: by account id, which only the list hands out.
  if ((fn === 'friend_answer' || fn === 'friend_remove') && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(args.other))) throw refuse('friend_gone');
  if (fn === 'friend_answer') args.yes = args.yes === true;
  if (fn === 'save_appearance' && args.look && typeof args.look === 'object') {
    const c = card(await db.call(me, 'my_profile', {}));
    const { aura: _, gear: __, ...look } = dress(sanitizeAppearance(args.look), c.owned);
    args.look = { ...look, name: c.nick ?? 'Гість' };
  }
}

/** Browsers use these to find each other. VOICE_TURN="turn:host:3478|user|password" also helps players behind strict networks. */
export function staticServers(turn = process.env.VOICE_TURN): object[] {
  const [urls, username, credential] = turn?.split('|') ?? [];
  return [{ urls: 'stun:stun.l.google.com:19302' }, ...(urls ? [{ urls, username, credential }] : [])];
}

/** Credentials from Cloudflare last this long, and are renewed after the shorter time so no player gets one about to expire. */
const TTL = 12 * 3600, RENEW = 6 * 3600;
let minted: { at: number; servers: object[] } | null = null;
type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

/**
 * The servers a browser should use. With CF_TURN_KEY_ID and CF_TURN_API_TOKEN (a Cloudflare Realtime TURN key) the relay is Cloudflare's:
 * the server asks for short-lived credentials, so no password is ever stored in a page or a file. Without them, only STUN and VOICE_TURN.
 * A failure of Cloudflare never stops the game: voice then falls back to what worked before.
 */
export async function iceServers(env: Record<string, string | undefined> = process.env, fetcher: Fetch = fetch as unknown as Fetch, now = Date.now()): Promise<object[]> {
  const base = staticServers(env.VOICE_TURN), id = env.CF_TURN_KEY_ID, token = env.CF_TURN_API_TOKEN;
  if (!id || !token) return base;
  if (minted && now - minted.at < RENEW * 1000) return minted.servers;
  try {
    const r = await fetcher(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: TTL }), signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`Cloudflare answered ${r.status}`);
    const got = (await r.json() as { iceServers?: unknown }).iceServers, list = (Array.isArray(got) ? got : got ? [got] : []) as { urls?: unknown; username?: string; credential?: string }[];
    // Only well-formed entries go to browsers: STUN and TURN addresses, nothing else.
    const ok = list.filter((x) => (Array.isArray(x.urls) ? x.urls : [x.urls]).every((u) => typeof u === 'string' && /^(stun|turns?):/.test(u)));
    if (!ok.some((x) => x.username && x.credential)) throw new Error('Cloudflare sent no relay');
    minted = { at: now, servers: [...base.slice(0, 1), ...ok] };
    return minted.servers;
  } catch (e) {
    console.error('turn', (e as Error).message);
    return base;
  }
}
/** For tests: forget the credentials kept in memory. */
export const forgetTurn = (): void => { minted = null; };
