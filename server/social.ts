import { CAROLS } from '../src/game/carols';
import { HITS } from '../src/game/hits';
import { nickProblem } from '../src/game/names';
import { reviewProblem } from '../src/game/guestbook';
import { SONG_PRICE } from '../src/game/queue';
import { WEAR, dress } from '../src/game/wear';
import { NEW_YEAR, sanitizeAppearance } from '../src/models/look';
import type { Db, Who } from './db';
import type { Card, Halls } from './halls';

export const card = (profile: unknown): Card => { const { nick, aura, owned, is_admin } = profile as Card & { is_admin?: boolean }; return { nick, aura, owned, admin: !!is_admin }; };
const SERVER_PAID = new Set(['ttt_win', 'four_win', 'pool_win', 'hockey_win', 'arcade', 'piano_ok', 'piano_good', 'piano_perfect']);
/** Refusals travel like those raised in the database. */
const refuse = (code: string) => Object.assign(new Error(code), { code: 'P0001' });

/** Checks and completes what a browser asked for, before the database does it. */
export async function prepare(db: Db, halls: Halls, me: Who, fn: string, args: Record<string, unknown>): Promise<void> {
  if (fn === 'set_nick') { const p = nickProblem(args.nick); if (p) throw refuse(p); }
  // These are paid by the server itself, when it has seen the game end.
  if (fn === 'claim_reward' && SERVER_PAID.has(String(args.kind))) throw refuse('no_reward');
  if (fn === 'buy_wear') {
    const item = String(args.item);
    if (!Object.hasOwn(WEAR, item)) throw refuse('no_item');
    // The winter-event things are sold only while the Christmas theme is on.
    if (NEW_YEAR.has(item) && !(await db.query('select 1 from public.site_settings where one and christmas')).rows.length) throw refuse('no_item');
    args.price = WEAR[item].price; args.need = WEAR[item].aura ?? 0;
  }
  if (fn === 'order_song') {
    // The price and the song come from the server's own list; the browser only says which number.
    const n = Number(args.hit), hit = n > 100 ? CAROLS.find((c) => c.n === n) : HITS[n - 1];
    // Christmas songs are for sale only while it is Christmas.
    if (!Number.isInteger(n) || !hit || ('apple' in hit && !hit.apple) || (n > 100 && !halls.winter)) throw refuse('no_item');
    args.hit = hit.n; args.price = SONG_PRICE;
    halls.reserve(me.uid!);
  }
  if (fn === 'leave_review') { const p = reviewProblem(args.note); if (p) throw refuse(p); }
  if (fn === 'give_aura') { args.target = halls.beside(me.uid!, String(args.target)); if (!args.target) throw refuse('gone'); }
  if (fn === 'save_appearance' && args.look && typeof args.look === 'object') {
    const c = card(await db.call(me, 'my_profile', {}));
    const { aura: _, ...look } = dress(sanitizeAppearance(args.look), c.owned);
    args.look = { ...look, name: c.nick ?? 'Гість' };
  }
}

/** Browsers use these to find each other. VOICE_TURN="turn:host:3478|user|password" also helps players behind strict networks. */
export function iceServers(turn = process.env.VOICE_TURN): object[] {
  const [urls, username, credential] = turn?.split('|') ?? [];
  return [{ urls: 'stun:stun.l.google.com:19302' }, ...(urls ? [{ urls, username, credential }] : [])];
}
