import type { Db } from './db';

/** The owner's Telegram bot: answers questions about the game and pushes alerts. Only the configured chat is ever served. */
export interface BotOptions { token: string; chat?: string; api?: string; online: () => number; poll?: boolean }
export interface Bot { notify: (text: string, buttons?: [label: string, data: string][]) => void; close: () => void; handle: (update: Update) => Promise<void> }
interface Update { update_id: number; message?: { text?: string; chat: { id: number } }; callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } } }

export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = async (db: Db, sql: string) => Number((await db.query(sql)).rows[0]?.n ?? 0);
const STATUS: Record<string, string> = { pending: 'чекає', approved: 'схвалено', paid: 'оплачено', live: 'у ефірі', ended: 'завершено', rejected: 'відхилено' };

export function createBot(db: Db, { token, chat, api = 'https://api.telegram.org', online, poll = true }: BotOptions): Bot {
  const call = async (method: string, body: object): Promise<unknown> => {
    const r = await fetch(`${api}/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(40000) });
    const j = (await r.json()) as { ok?: boolean; result?: unknown; description?: string };
    if (!j.ok) console.error('bot', method, j.description);
    return j.result;
  };
  const send = (to: string | number, text: string, buttons?: [string, string][]) => call('sendMessage', { chat_id: to, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(buttons ? { reply_markup: { inline_keyboard: [buttons.map(([text, callback_data]) => ({ text, callback_data }))] } } : {}) }).catch((e: Error) => console.error('bot', e.message));

  async function stats(): Promise<string> {
    const [players, today, week, fresh, weekNew, invited] = await Promise.all([
      n(db, 'select count(*) n from public.profiles'), n(db, `select count(*) n from public.profiles where seen_at > now() - interval '24 hours'`), n(db, `select count(*) n from public.profiles where seen_at > now() - interval '7 days'`),
      n(db, `select count(*) n from public.profiles where created_at > now() - interval '24 hours'`), n(db, `select count(*) n from public.profiles where created_at > now() - interval '7 days'`), n(db, 'select count(*) n from public.profiles where invited_by is not null'),
    ]);
    return `<b>BarBoss</b>\nЗараз у барі: <b>${online()}</b>\nГравців усього: <b>${players}</b>\nНових: ${fresh} за добу, ${weekNew} за тиждень\nАктивних: ${today} за добу, ${week} за тиждень\nПришли за запрошенням: ${invited}\nВізитів за добу: ${await n(db, `select count(*) n from public.visits where created_at > now() - interval '24 hours'`)}, різних адрес: ${await n(db, `select count(distinct ip_hash) n from public.visits where created_at > now() - interval '24 hours'`)}`;
  }
  async function ads(): Promise<string> {
    const { rows } = await db.query(`select status, count(*) n, coalesce(sum(amount), 0) sum from public.ad_bids group by status`);
    const income = rows.filter((r) => ['paid', 'live', 'ended'].includes(String(r.status))).reduce((a, r) => a + Number(r.sum), 0);
    const t = (await db.query(`select coalesce(sum(views), 0) v, coalesce(sum(opens), 0) o, coalesce(sum(clicks), 0) c from public.ad_bids`)).rows[0];
    return `<b>Реклама</b>\n${rows.map((r) => `${STATUS[String(r.status)] ?? esc(r.status)}: ${r.n}`).join('\n') || 'Ставок ще немає'}\nДохід: <b>${income} ₴</b>\nБачили ${t.v}, відкрили ${t.o}, перейшли ${t.c}`;
  }
  async function players(): Promise<string> {
    const { rows } = await db.query(`select coalesce(appearance->>'name','—') name, wallet, created_at from public.profiles order by created_at desc limit 10`);
    return `<b>Нові гравці</b>\n${rows.map((r) => `${esc(r.name)} · ${r.wallet} ₴ · ${new Date(String(r.created_at)).toLocaleDateString('uk-UA')}`).join('\n') || 'Поки нікого'}`;
  }
  async function bids(to: string | number): Promise<void> {
    const { rows } = await db.query(`select id, slot, title, amount from public.ad_bids where status = 'pending' order by created_at limit 5`);
    if (!rows.length) return void (await send(to, 'Ставок на модерацію немає'));
    for (const r of rows) await send(to, `<b>Ставка</b> · слот ${r.slot} · ${r.amount} ₴\n${esc(r.title)}`, [['Схвалити', `bid:${r.id}:approved`], ['Відхилити', `bid:${r.id}:rejected`]]);
  }
  async function visits(): Promise<string> {
    const { rows } = await db.query(`select coalesce(p.appearance->>'name','—') name, v.device, v.kind, v.place, v.first, v.created_at from public.visits v left join public.profiles p on p.user_id = v.user_id order by v.created_at desc limit 10`);
    const t = (await db.query(`select count(*)::int v, count(distinct ip_hash)::int ips, count(*) filter (where first)::int fresh from public.visits where created_at > now() - interval '24 hours'`)).rows[0];
    return `<b>Візити</b>\nЗа добу: ${t.v} візитів, ${t.ips} різних адрес, нових адрес ${t.fresh}\n\n${rows.map((r) => `${r.first ? '🆕' : '↩️'} ${esc(r.name)} · ${esc(r.device)} · ${esc(r.kind)}${r.place ? ` · ${esc(r.place)}` : ''} · ${new Date(String(r.created_at)).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' })}`).join('\n') || 'Візитів ще немає'}`;
  }
  const HELP = '/visits — хто заходив, з чого і чи вперше\n/stats — гравці й відвідувачі\n/ads — реклама та дохід\n/players — нові гравці\n/bids — ставки на модерацію';

  async function handle(u: Update): Promise<void> {
    const msg = u.message, cb = u.callback_query, from = msg?.chat.id ?? cb?.message?.chat.id;
    if (from === undefined) return;
    const text = msg?.text?.trim().split(/[\s@]/)[0].toLowerCase();
    if (!chat || String(from) !== chat) {
      // Strangers get nothing but their own number, which the owner can then put into TELEGRAM_CHAT_ID.
      if (text === '/start' && !chat) await send(from, `Щоб отримувати сповіщення, додай у Railway змінну TELEGRAM_CHAT_ID=${from}`);
      return;
    }
    if (cb?.data) {
      const m = /^bid:([0-9a-f-]{36}):(approved|rejected)$/.exec(cb.data);
      let answer = 'Невідома дія';
      if (m) answer = await db.call({ admin: true }, 'admin_set_bid', { id: m[1], status: m[2], note: null }).then(() => (m[2] === 'approved' ? 'Схвалено' : 'Відхилено'), (e: Error) => (e.message === 'bad_step' ? 'Вже оброблено' : 'Помилка'));
      await call('answerCallbackQuery', { callback_query_id: cb.id, text: answer }).catch(() => undefined);
      if (m && cb.message) await call('editMessageReplyMarkup', { chat_id: from, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => undefined);
      return;
    }
    if (text === '/stats') await send(from, await stats());
    else if (text === '/ads') await send(from, await ads());
    else if (text === '/visits') await send(from, await visits());
    else if (text === '/players') await send(from, await players());
    else if (text === '/bids') await bids(from);
    else await send(from, `BarBoss бот\n${HELP}`);
  }

  let offset = 0, stop = false, sentDay = '';
  async function loop(): Promise<void> {
    while (!stop) {
      try {
        const list = (await call('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] })) as Update[] | undefined;
        for (const u of list ?? []) { console.log('bot update', u.message?.text ?? u.callback_query?.data); offset = u.update_id + 1; await handle(u).catch((e: Error) => console.error('bot', e.message)); }
        if (!list) await new Promise((r) => setTimeout(r, 5000));
      } catch { if (!stop) await new Promise((r) => setTimeout(r, 5000)); }
    }
  }
  // One quiet summary a day, at 9 in the morning in Kyiv.
  const digest = setInterval(() => {
    const k = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Kyiv' }), day = k.slice(0, 10);
    if (chat && k.slice(11, 13) === '09' && sentDay !== day) { sentDay = day; void stats().then((t) => send(chat, `Ранковий звіт\n${t}`)); }
  }, 60000);
  digest.unref();
  if (poll) void call('deleteWebhook', {}).then(loop, loop);
  return { notify: (text, buttons) => { if (chat) void send(chat, text, buttons); }, close: () => { stop = true; clearInterval(digest); }, handle };
}
