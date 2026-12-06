import type { Db } from './db';
import { html, type Keys } from './alerts';

/** The owner's Telegram bot: a button menu over the admin functions of the database, and the alerts the server pushes. Only the configured chat is ever served. */
export interface BotOptions { token: string; chat?: string; api?: string; online: () => number; poll?: boolean }
export interface Bot { notify: (text: string, keys?: Keys) => void; close: () => void; handle: (update: Update) => Promise<void> }
interface Update { update_id: number; message?: { text?: string; chat: { id: number } }; callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } } }
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const esc = html;
const n = async (db: Db, sql: string) => Number((await db.query(sql)).rows[0]?.n ?? 0);
const num = (x: unknown) => Number(x ?? 0).toLocaleString('uk-UA').replace(/ /g, ' ');
const STATUS: Record<string, string> = { pending: '⏳ чекає', approved: '👍 схвалено', paid: '💳 оплачено', live: '📡 у ефірі', ended: '🏁 завершено', rejected: '❌ відхилено' };
const ACTS: Record<string, string> = { cocktail: '🍹 коктейлі', purchase: '🛒 покупки', cigarette: '🚬 цигарки', coffee: '☕ кава', snack: '🍫 снеки', soft_drink: '🥤 напої', bag_item: '🎒 з рюкзака', song_ordered: '🎵 замовлено пісень', song_sung: '🎤 заспівано', dice: '🎲 кості', game_won: '🏆 перемоги', piano_played: '🎹 піаніно', dishes_washed: '🍽 посуд' };
const MENU: Keys = [[['📊 Статистика', 'm:stats'], ['💰 Реклама', 'm:ads']], [['📥 Ставки', 'm:bids'], ['🆕 Гравці', 'm:new']], [['🚪 Візити', 'm:visits'], ['💎 VIP', 'm:vip']], [['🧭 Джерела', 'm:src'], ['🎯 Активність', 'm:act']], [['🚫 Заблоковані', 'm:blocked']]];
const HOME: Keys = [[['🏠 Меню', 'm:menu']]];
const HELP = '🍸 <b>BarBoss</b>\nОбери розділ кнопкою або напиши ім’я гравця, щоб його знайти.\n\n/stats · /ads · /bids · /players · /visits · /vip · /blocked · /sources · /activity · /find ім’я';
const time = (v: unknown) => new Date(String(v)).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const span = (s: unknown) => { const m = Math.round(Number(s ?? 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} год ${m % 60} хв` : `${m} хв`; };
const spark = (xs: number[]) => { const hi = Math.max(1, ...xs); return xs.map((x) => '▁▂▃▄▅▆▇█'[Math.min(7, Math.round((x / hi) * 7))]).join(''); };
/** A row of buttons per two players, so names stay readable on a phone. */
const people = (rows: Row[]): Keys => { const out: Keys = []; for (let i = 0; i < rows.length; i += 2) out.push(rows.slice(i, i + 2).map((r) => [`${r.vip ? '💎 ' : ''}${r.blocked ? '🚫 ' : ''}${String(r.name || 'Без імені').slice(0, 24)}`, `p:${r.id}`] as [string, string])); return out; };

export function createBot(db: Db, { token, chat, api = 'https://api.telegram.org', online, poll = true }: BotOptions): Bot {
  const call = async (method: string, body: object): Promise<unknown> => {
    const r = await fetch(`${api}/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(40000) });
    const j = (await r.json()) as { ok?: boolean; result?: unknown; description?: string };
    if (!j.ok) console.error('bot', method, j.description);
    return j.result;
  };
  const markup = (keys?: Keys) => (keys?.length ? { reply_markup: { inline_keyboard: keys.map((row) => row.map(([text, callback_data]) => ({ text, callback_data }))) } } : {});
  const send = (to: string | number, text: string, keys?: Keys) => call('sendMessage', { chat_id: to, text, parse_mode: 'HTML', disable_web_page_preview: true, ...markup(keys) }).catch((e: Error) => console.error('bot', e.message));
  /** Changes the message under the owner's finger; a message that cannot be edited any more is replaced. */
  const show = async (to: number, id: number | undefined, text: string, keys?: Keys) => {
    if (id === undefined) return void (await send(to, text, keys));
    await call('editMessageText', { chat_id: to, message_id: id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...markup(keys ?? []) }).catch(() => send(to, text, keys));
  };
  const admin = <T>(fn: string, args: Record<string, unknown> = {}) => db.call<T>({ admin: true }, fn, args);

  async function stats(): Promise<string> {
    const s = await admin<Row>('admin_stats');
    const [invited, vip, v, ips] = await Promise.all([
      n(db, 'select count(*) n from public.profiles where invited_by is not null'), n(db, 'select count(*) n from public.profiles where vip'),
      n(db, `select count(*) n from public.visits where created_at > now() - interval '24 hours'`), n(db, `select count(distinct ip_hash) n from public.visits where created_at > now() - interval '24 hours'`),
    ]);
    return `📊 <b>BarBoss</b>\n🟢 Зараз у барі: <b>${online()}</b>\n👥 Гравців усього: <b>${num(s.players)}</b> · ✉️ з поштою ${num(s.registered)}\n🆕 Нових: ${s.new_today} за добу · ${s.new_week} за тиждень\n🔥 Активних: ${s.active_today} за добу · ${s.active_week} за тиждень · 🔁 повернулись ${s.returning_week}\n🎟 Прийшли за запрошенням: ${invited}\n🚪 Візитів за добу: ${v} · різних адрес: ${ips}\n💎 VIP: ${vip} · 🚫 заблоковано: ${s.blocked}\n🪙 Гроші гравців: ${num(s.wallets)} ₴\n\n📈 Нові за 14 днів\n${spark((s.days as Row[]).map((d) => Number(d.joined)))}`;
  }
  async function ads(): Promise<{ text: string; keys: Keys }> {
    const { rows } = await db.query(`select status, count(*) n, coalesce(sum(amount), 0) sum from public.ad_bids group by status`);
    const income = rows.filter((r) => ['paid', 'live', 'ended'].includes(String(r.status))).reduce((a, r) => a + Number(r.sum), 0);
    const t = (await db.query(`select coalesce(sum(views), 0) v, coalesce(sum(opens), 0) o, coalesce(sum(clicks), 0) c from public.ad_bids`)).rows[0];
    const o = await admin<Row>('admin_overview'), waiting = Number(rows.find((r) => r.status === 'pending')?.n ?? 0);
    const slots = (o.slots as Row[] | null ?? []).map((s) => `${s.slot}. ${html(s.title)} · від ${s.next_bid} ₴`).join('\n');
    return {
      text: `💰 <b>Реклама</b>\n${rows.map((r) => `${STATUS[String(r.status)] ?? html(r.status)}: ${r.n}`).join('\n') || '📭 Ставок ще немає'}\n\n🏦 Дохід: <b>${num(income)} ₴</b>\n👀 Бачили ${t.v} · 👆 відкрили ${t.o} · 🔗 перейшли ${t.c}${slots ? `\n\n🧱 Слоти\n${slots}` : ''}`,
      keys: [[[`📥 На модерації${waiting ? ` (${waiting})` : ''}`, 'm:bids']], ...HOME],
    };
  }
  async function bidCard(id: string): Promise<{ text: string; keys: Keys } | null> {
    const b = (await db.query(`select b.id, b.slot, b.title, b.subtitle, b.amount, b.status, b.contact, b.note, b.views, b.opens, b.clicks, b.user_id, coalesce(p.appearance->>'name', '') name from public.ad_bids b left join public.profiles p on p.user_id = b.user_id where b.id = $1`, [id])).rows[0];
    if (!b) return null;
    const next: Record<string, Keys[number]> = { pending: [['✅ Схвалити', `bid:${id}:approved`], ['❌ Відхилити', `bid:${id}:rejected`]], approved: [['💳 Оплачено', `bid:${id}:paid`], ['❌ Відхилити', `bid:${id}:rejected`]], paid: [['⏹ Завершити', `bid:${id}:ended`]], live: [['⏹ Завершити', `bid:${id}:ended`]] };
    return {
      text: `💰 <b>Ставка</b> · слот ${b.slot} · <b>${b.amount} ₴</b>\n📝 ${html(b.title)}${b.subtitle ? `\n${html(b.subtitle)}` : ''}\n👤 ${html(b.name || 'Без імені')} · 📞 ${html(b.contact)}\n📌 ${STATUS[String(b.status)] ?? html(b.status)}${Number(b.views) ? `\n👀 ${b.views} · 👆 ${b.opens} · 🔗 ${b.clicks}` : ''}`,
      keys: [...(next[String(b.status)] ? [next[String(b.status)]] : []), [['👤 Автор', `p:${b.user_id}`], ['🏠 Меню', 'm:menu']]],
    };
  }
  async function bids(to: number): Promise<void> {
    const { rows } = await db.query(`select id from public.ad_bids where status in ('pending', 'approved') order by (status = 'pending') desc, created_at limit 5`);
    if (!rows.length) return void (await send(to, '📭 Ставок на модерацію немає', HOME));
    for (const r of rows) { const c = await bidCard(String(r.id)); if (c) await send(to, c.text, c.keys); }
  }
  async function newPlayers(): Promise<{ text: string; keys: Keys }> {
    const { rows } = await db.query(`select user_id id, coalesce(appearance->>'name','') name, wallet, vip, blocked, created_at from public.profiles order by created_at desc limit 10`);
    return { text: `🆕 <b>Нові гравці</b>\n${rows.map((r) => `${r.vip ? '💎' : '👤'} ${html(r.name || 'Без імені')} · ${num(r.wallet)} ₴ · ${new Date(String(r.created_at)).toLocaleDateString('uk-UA')}`).join('\n') || 'Поки нікого'}`, keys: [...people(rows), ...HOME] };
  }
  async function visits(): Promise<string> {
    const { rows } = await db.query(`select coalesce(p.appearance->>'name','—') name, v.device, v.kind, v.place, v.first, v.created_at from public.visits v left join public.profiles p on p.user_id = v.user_id order by v.created_at desc limit 10`);
    const t = (await db.query(`select count(*)::int v, count(distinct ip_hash)::int ips, count(*) filter (where first)::int fresh from public.visits where created_at > now() - interval '24 hours'`)).rows[0];
    return `🚪 <b>Візити</b>\nЗа добу: ${t.v} візитів · ${t.ips} різних адрес · нових адрес ${t.fresh}\n\n${rows.map((r) => `${r.first ? '🆕' : '↩️'} ${html(r.name)} · ${html(r.device)} · ${html(r.kind)}${r.place ? ` · ${html(r.place)}` : ''} · ${time(r.created_at).slice(-5)}`).join('\n') || '📭 Візитів ще немає'}`;
  }
  async function list(kind: 'vip' | 'blocked' | 'all', title: string, search = ''): Promise<{ text: string; keys: Keys }> {
    const r = await admin<Row>('admin_people', { search, kind, page: 0 }), rows = r.rows as Row[];
    return { text: rows.length ? `${title} · ${r.total}${Number(r.total) > rows.length ? `, показано ${rows.length}` : ''}\nОбери гравця:` : `${title}\n📭 Нікого не знайдено`, keys: [...people(rows.slice(0, 20)), ...HOME] };
  }
  async function sources(): Promise<string> {
    const rows = await admin<Row[]>('admin_sources');
    return `🧭 <b>Звідки приходять</b>\n${rows.map((r) => `<b>${html(r.source)}</b> · 👥 ${r.players} · ✉️ ${r.registered} · 🔁 ${r.returning} · ⏱ ${span(r.avg_seconds)}`).join('\n') || '📭 Даних ще немає'}\n\n✉️ з поштою · 🔁 повернулись · ⏱ середня гра`;
  }
  async function activity(): Promise<string> {
    const a = await admin<Row>('admin_activity'), kinds = Object.entries(a.kinds as Record<string, Row>).sort((x, y) => y[1].all - x[1].all);
    return `🎯 <b>Що роблять гості</b>\n👥 Гостей сьогодні: ${a.guests_today} · всього ${a.guests_all}\n\n${kinds.map(([k, v]) => `${ACTS[k] ?? html(k)}: ${v.today} сьогодні · ${v.all} всього`).join('\n') || '📭 Дій ще немає'}`;
  }
  async function card(id: string): Promise<{ text: string; keys: Keys } | null> {
    const p = await admin<Row>('admin_player', { id }).catch(() => null);
    if (!p) return null;
    const me = p.profile as Row, v = p.visits as Row, pl = p.play as Row, m = p.money as Row, acts = Object.entries(p.acts as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const keys: Keys = [[me.vip ? ['💔 Зняти VIP', `vip:${id}:0`] : ['💎 Зробити VIP', `vip:${id}:1`]], ...(me.is_admin ? [] : [[me.blocked ? ['✅ Розблокувати', `blk:${id}:0`] : ['🚫 Заблокувати', `blk:${id}:1`]] as Keys[number]]), [['🎁 +100 ₴', `w:${id}:100`], ['🎁 +500 ₴', `w:${id}:500`]], [['🔄 Оновити', `r:${id}`], ['🏠 Меню', 'm:menu']]];
    return {
      text: `👤 <b>${html(me.appearance?.name || 'Без імені')}</b>${me.vip ? ' 💎' : ''}${me.is_admin ? ' 🛠' : ''}${me.blocked ? ' 🚫 заблоковано' : ''}\n💰 ${num(me.wallet)} ₴ · 📈 +${num(m.income)} · 📉 −${num(m.spent)}\n⏱ У грі: ${span(pl.total)} · ${pl.sessions} сесій · найдовша ${span(pl.longest)}\n🚪 Візитів ${v.count} за ${v.days} дн.${v.last ? ` · останній ${time(v.last)}` : ''}\n🧭 ${html(p.source || 'невідомо')}${p.invited_by ? ` · 🎟 запросив(ла) ${html(p.invited_by)}` : ''}${Number(p.invited_count) ? ` · привів(ла) ${p.invited_count}` : ''}${p.email ? `\n✉️ ${html(p.email)}` : ''}${acts.length ? `\n${acts.map(([k, c]) => `${ACTS[k] ?? html(k)} ${c}`).join(' · ')}` : ''}\n📅 З нами з ${new Date(String(me.created_at)).toLocaleDateString('uk-UA')}`,
      keys,
    };
  }

  /** What each button does: one admin function, then the refreshed card. Returns the toast text. */
  async function act(data: string, to: number, id?: number): Promise<string> {
    let m = /^bid:([0-9a-f-]{36}):(approved|rejected|paid|ended)$/.exec(data);
    if (m) {
      const done = { approved: 'Схвалено', rejected: 'Відхилено', paid: 'Оплату підтверджено', ended: 'Завершено' }[m[2] as 'approved'];
      const r = await admin('admin_set_bid', { id: m[1], status: m[2], note: null }).then(() => done, (e: Error) => (e.message === 'bad_step' ? 'Вже оброблено' : 'Помилка'));
      const c = await bidCard(m[1]); if (c) await show(to, id, c.text, c.keys);
      return r;
    }
    m = /^(vip|blk):([0-9a-f-]{36}):([01])$/.exec(data);
    if (m) {
      const [, kind, uid, flag] = m, on = flag === '1', r = await (kind === 'vip' ? admin('admin_set_vip', { id: uid, vip: on }) : admin('admin_block', { id: uid, off: on })).then(() => (kind === 'vip' ? (on ? 'Тепер VIP 💎' : 'VIP знято') : on ? 'Заблоковано' : 'Розблоковано'), () => 'Помилка');
      const c = await card(uid); if (c) await show(to, id, c.text, c.keys);
      return r;
    }
    m = /^w:([0-9a-f-]{36}):(\d{1,5})$/.exec(data);
    if (m) {
      const had = Number(((await admin<Row>('admin_player', { id: m[1] }).catch(() => null))?.profile as Row | undefined)?.wallet ?? NaN);
      if (Number.isNaN(had)) return 'Гравця не знайдено';
      const add = Number(m[2]), r = await admin('admin_set_wallet', { id: m[1], wallet: had + add }).then(() => `+${add} ₴ нараховано`, () => 'Помилка');
      const c = await card(m[1]); if (c) await show(to, id, c.text, c.keys);
      return r;
    }
    // p: opens a card under the alert and keeps the alert; r: refreshes the card in place.
    m = /^([pr]):([0-9a-f-]{36})$/.exec(data);
    if (m) { const c = await card(m[2]); if (!c) return 'Гравця не знайдено'; await (m[1] === 'p' ? send(to, c.text, c.keys) : show(to, id, c.text, c.keys)); return ''; }
    m = /^m:(\w+)$/.exec(data);
    if (m) { await screen(m[1], to, id); return ''; }
    return 'Невідома дія';
  }
  async function screen(name: string, to: number, id?: number, arg = ''): Promise<void> {
    if (name === 'stats') return show(to, id, await stats(), [[['🔄 Оновити', 'm:stats'], ['🏠 Меню', 'm:menu']]]);
    if (name === 'ads') { const a = await ads(); return show(to, id, a.text, a.keys); }
    if (name === 'bids') return bids(to);
    if (name === 'new') { const p = await newPlayers(); return show(to, id, p.text, p.keys); }
    if (name === 'visits') return show(to, id, await visits(), [[['🔄 Оновити', 'm:visits'], ['🏠 Меню', 'm:menu']]]);
    if (name === 'vip') { const l = await list('vip', '💎 <b>VIP</b>'); return show(to, id, l.text, l.keys); }
    if (name === 'blocked') { const l = await list('blocked', '🚫 <b>Заблоковані</b>'); return show(to, id, l.text, l.keys); }
    if (name === 'src') return show(to, id, await sources(), HOME);
    if (name === 'act') return show(to, id, await activity(), [[['🔄 Оновити', 'm:act'], ['🏠 Меню', 'm:menu']]]);
    if (name === 'find') { const l = await list('all', `🔍 <b>${html(arg)}</b>`, arg); return show(to, id, l.text, l.keys); }
    return show(to, id, HELP, MENU);
  }

  const COMMANDS: Record<string, string> = { '/stats': 'stats', '/ads': 'ads', '/bids': 'bids', '/players': 'new', '/visits': 'visits', '/vip': 'vip', '/blocked': 'blocked', '/sources': 'src', '/activity': 'act' };
  async function handle(u: Update): Promise<void> {
    const msg = u.message, cb = u.callback_query, from = msg?.chat.id ?? cb?.message?.chat.id;
    if (from === undefined) return;
    const raw = msg?.text?.trim() ?? '', text = raw.split(/[\s@]/)[0].toLowerCase();
    if (!chat || String(from) !== chat) {
      // Strangers get nothing but their own number, which the owner can then put into TELEGRAM_CHAT_ID.
      if (text === '/start' && !chat) await send(from, `🔑 Щоб отримувати сповіщення, додай у Railway змінну TELEGRAM_CHAT_ID=${from}`);
      return;
    }
    if (cb?.data) {
      const toast = await act(cb.data, from, cb.message?.message_id).catch((e: Error) => { console.error('bot', e.message); return 'Помилка'; });
      await call('answerCallbackQuery', { callback_query_id: cb.id, ...(toast ? { text: toast } : {}) }).catch(() => undefined);
      return;
    }
    if (COMMANDS[text]) await screen(COMMANDS[text], from);
    else if (text === '/find' || (raw && !raw.startsWith('/'))) {
      const q = (text === '/find' ? raw.replace(/^\/\S+\s*/, '') : raw).slice(0, 40);
      if (q.length >= 2) await screen('find', from, undefined, q); else await send(from, '🔍 Напиши хоча б дві літери з імені гравця');
    } else await send(from, HELP, MENU);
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
    if (chat && k.slice(11, 13) === '09' && sentDay !== day) { sentDay = day; void stats().then((t) => send(chat, `☀️ <b>Ранковий звіт</b>\n${t}`, MENU)); }
  }, 60000);
  digest.unref();
  if (poll) void call('deleteWebhook', {}).then(loop, loop);
  return { notify: (text, keys) => { if (chat) void send(chat, text, keys); }, close: () => { stop = true; clearInterval(digest); }, handle };
}
