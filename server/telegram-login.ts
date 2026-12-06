import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** What Telegram's Login Widget hands to the page after the player agrees. */
export interface TelegramAuth { id: number; first_name?: string; last_name?: string; username?: string; photo_url?: string; auth_date: number; hash: string }

/**
 * Proves that the data came from Telegram: the hash is an HMAC of every other field, keyed by the bot token. The sign-in must be fresh
 * (a day), so a copied payload cannot be replayed later. Returns the verified account, or null.
 */
export function verifyTelegram(raw: unknown, token: string, now = Date.now()): { id: number; username: string } | null {
  if (typeof raw !== 'object' || raw === null || !token) return null;
  const data = raw as Record<string, unknown>, hash = data.hash;
  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return null;
  const fields = Object.entries(data).filter(([k, v]) => k !== 'hash' && ['string', 'number'].includes(typeof v));
  if (fields.length > 12) return null;
  const check = fields.map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const want = createHmac('sha256', createHash('sha256').update(token).digest()).update(check).digest();
  const got = Buffer.from(hash, 'hex');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const id = Number(data.id), at = Number(data.auth_date);
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(at) || Math.abs(now / 1000 - at) > 86400) return null;
  const username = typeof data.username === 'string' && /^[A-Za-z0-9_]{4,32}$/.test(data.username) ? data.username : '';
  return { id, username };
}
