import { randomBytes } from 'node:crypto';
import type { Db } from './db';

/**
 * Telegram linking and sign-in through the login bot. The page gets a one-time link `t.me/<bot>?start=<code>`, which opens the Telegram app.
 * The player presses Start there; the bot reads who they are from Telegram itself, so nothing typed on the page can claim an account.
 * Codes live in the memory of this one process (there is only ever one replica) and last ten minutes.
 */
export type TgKind = 'link' | 'signin';
export type TgState =
  | { state: 'wait' }
  | { state: 'confirm' } // sign-in: the bot asked "is this you?" and waits for the button
  | { state: 'done'; uid: string; kind: TgKind }
  | { state: 'error'; error: string }
  | { state: 'expired' };
interface Entry { kind: TgKind; uid: string | null; poll: string; expires: number; result: TgState; tgId?: number }
interface Update { update_id: number; message?: { text?: string; chat: { id: number }; from?: { id: number; username?: string } }; callback_query?: { id: string; data?: string; from: { id: number }; message?: { chat: { id: number }; message_id: number } } }

export interface TgLinkOptions { token: string; bot: string; api?: string; poll?: boolean; ttl?: number; max?: number }
export interface TgLink {
  /** Makes a fresh code. `uid` is the hero to link (kind 'link'); a sign-in code belongs to nobody until Telegram answers. */
  issue: (kind: TgKind, uid: string | null) => { code: string; poll: string; url: string };
  /** Where a code stands. Only the page that asked for it (it holds `poll`) can read it; a finished sign-in is handed out once. */
  check: (code: string, poll: string) => TgState;
  handle: (u: Update) => Promise<void>;
  close: () => void;
}

const LINK_DONE = 'Telegram підключено до героя. Повертайся в бар.';
const STALE = 'Посилання застаріло. Повернися в бар і натисни кнопку Telegram ще раз.';
const ABOUT = 'Цей бот підключає Telegram до героя в барі BarBoss. Відкрий бар і натисни «Підключити Telegram».';

/** Links a Telegram account to a hero. Telegram goes into the public contacts only when there is room; the link itself never silently fails. */
export async function linkTelegram(db: Db, uid: string, id: number, username: string | null): Promise<void> {
  const name = username && /^[A-Za-z0-9_]{4,32}$/.test(username) ? username : null, url = name ? `https://t.me/${name}` : null;
  try {
    const r = await db.query(`update public.profiles set tg_id = $2, tg_username = $3,
      socials = case
        when $4::text is null then socials
        when jsonb_array_length(socials) >= 4 and not exists (select 1 from jsonb_array_elements(socials) s where s ->> 'platform' = 'telegram') then socials
        else (select coalesce(jsonb_agg(s), '[]'::jsonb) from jsonb_array_elements(socials) s where s ->> 'platform' <> 'telegram') || jsonb_build_array(jsonb_build_object('platform', 'telegram', 'url', $4::text)) end
      where user_id = $1 and not blocked returning user_id`, [uid, id, name, url]);
    if (!r.rows.length) throw Object.assign(new Error('no_profile'), { code: 'no_profile' });
  } catch (e) { if ((e as { code?: string }).code === '23505') throw Object.assign(new Error('telegram_taken'), { code: 'telegram_taken' }); throw e; }
}

export function createTgLink(db: Db, { token, bot, api = 'https://api.telegram.org', poll = true, ttl = 10 * 60_000, max = 5000 }: TgLinkOptions): TgLink {
  const codes = new Map<string, Entry>();
  let stop = false, offset = 0;
  const call = async (method: string, body: object): Promise<unknown> => {
    const r = await fetch(`${api}/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(40000) });
    const j = await r.json() as { ok: boolean; result?: unknown; description?: string };
    if (!j.ok) throw new Error(j.description ?? method);
    return j.result;
  };
  const say = (chat: number, text: string, keys?: [string, string][]) => call('sendMessage', { chat_id: chat, text, ...(keys ? { reply_markup: { inline_keyboard: [keys.map(([t, d]) => ({ text: t, callback_data: d }))] } } : {}) }).catch((e: Error) => console.error('login bot', e.message));
  const prune = () => { const now = Date.now(); for (const [k, e] of codes) if (e.expires < now) codes.delete(k); };
  const live = (code: string) => { const e = codes.get(code); return e && e.expires >= Date.now() ? e : undefined; };

  async function start(code: string, chat: number, from: { id: number; username?: string }): Promise<void> {
    const e = live(code);
    if (!e || e.result.state !== 'wait') { await say(chat, STALE); return; }
    if (e.kind === 'link') {
      try { await linkTelegram(db, e.uid!, from.id, from.username ?? null); e.result = { state: 'done', uid: e.uid!, kind: 'link' }; await say(chat, LINK_DONE); }
      catch (err) {
        const code2 = (err as { code?: string }).code === 'telegram_taken' ? 'telegram_taken' : 'telegram_failed';
        e.result = { state: 'error', error: code2 };
        await say(chat, code2 === 'telegram_taken' ? 'Цей Telegram уже прив’язаний до іншого героя. Спершу відв’яжи його там.' : 'Не вдалося підключити. Повернися в бар і спробуй ще раз.');
      }
      return;
    }
    const owner = (await db.query('select user_id from public.profiles where tg_id = $1 and not blocked', [from.id])).rows[0]?.user_id as string | undefined;
    if (!owner) { e.result = { state: 'error', error: 'telegram_unknown' }; await say(chat, 'До цього Telegram ще не прив’язаний жоден герой. Створи героя в барі й підключи Telegram у ньому.'); return; }
    // Somebody could send this link to another player; the explicit button makes them read whose device is being let in.
    e.tgId = from.id; e.result = { state: 'confirm' };
    await say(chat, 'Хтось входить у бар під твоїм героєм. Натисни кнопку, лише якщо це ти і ти зараз біля екрана бару.', [['Так, це я', `in:${code}`], ['Ні', `no:${code}`]]);
  }

  async function handle(u: Update): Promise<void> {
    const cb = u.callback_query;
    if (cb) {
      const [act, code] = (cb.data ?? '').split(':'), e = code ? live(code) : undefined;
      let note = 'Посилання застаріло';
      if (e && e.kind === 'signin' && e.result.state === 'confirm' && e.tgId === cb.from.id) {
        const owner = (await db.query('select user_id from public.profiles where tg_id = $1 and not blocked', [cb.from.id])).rows[0]?.user_id as string | undefined;
        if (act === 'in' && owner) { e.result = { state: 'done', uid: owner, kind: 'signin' }; note = 'Вхід підтверджено'; }
        else { e.result = { state: 'error', error: 'telegram_denied' }; note = 'Вхід скасовано'; }
      }
      await call('answerCallbackQuery', { callback_query_id: cb.id, text: note }).catch(() => undefined);
      if (cb.message) await call('editMessageText', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, text: note === 'Вхід підтверджено' ? 'Вхід підтверджено. Повертайся в бар.' : note === 'Вхід скасовано' ? 'Вхід скасовано. Ніхто не увійшов.' : STALE }).catch(() => undefined);
      return;
    }
    const m = u.message;
    if (!m?.from || !m.text) return;
    const [cmd, arg] = m.text.trim().split(/\s+/, 2);
    if (cmd !== '/start' || !arg) { await say(m.chat.id, ABOUT); return; }
    await start(arg, m.chat.id, m.from);
  }

  async function loop(): Promise<void> {
    while (!stop) {
      try {
        const list = (await call('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] })) as Update[] | undefined;
        for (const u of list ?? []) { offset = u.update_id + 1; await handle(u).catch((e: Error) => console.error('login bot', e.message)); }
      } catch (e) { if (!stop) { console.error('login bot', (e as Error).message); await new Promise((r) => setTimeout(r, 5000)); } }
    }
  }
  if (poll) void call('deleteWebhook', {}).then(loop, loop);

  return {
    issue(kind, uid) {
      prune();
      if (codes.size >= max) throw Object.assign(new Error('too_fast'), { code: 'too_fast' });
      const code = randomBytes(18).toString('base64url'), secret = randomBytes(18).toString('base64url');
      codes.set(code, { kind, uid, poll: secret, expires: Date.now() + ttl, result: { state: 'wait' } });
      return { code, poll: secret, url: `https://t.me/${bot}?start=${code}` };
    },
    check(code, secret) {
      const e = codes.get(code);
      if (!e || e.poll !== secret) return { state: 'expired' };
      if (e.expires < Date.now()) { codes.delete(code); return { state: 'expired' }; }
      if (e.result.state === 'done' || e.result.state === 'error') codes.delete(code); // read once
      return e.result;
    },
    handle,
    close: () => { stop = true; },
  };
}
