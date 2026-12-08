import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { createBot } from '../server/bot';
import { HALL_TARGET } from '../server/halls';
import { openDb, type Db } from '../server/db';
import { COCKTAILS, MEDICINE, PET_FOOD, REWARDS, SECRETS, SHOP } from '../src/game/content';
import { FIND, findsIn, mazeSeed, type Find } from '../src/game/maze';
import { sanitizeInteriorConfig } from '../src/game/interior-style';
import { STATIONS } from '../src/game/layout';
import { CYCLE_MS, clock } from '../src/game/lights';

/** The real server on a real Postgres, spoken to exactly as a browser does. */
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb('');
  app = createApp(db, { adminPassword: 'test-only', adminPin: 'ab12', limits: false });
  server = createServer((q, r) => void app.http(q, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
  server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

type Any = any; // eslint-disable-line
class Browser {
  cookie = '';
  async post(path: string, data: unknown = {}): Promise<Any> {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie: this.cookie }, body: Buffer.isBuffer(data) ? new Uint8Array(data) : JSON.stringify(data) }), set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const j = await r.json() as Any;
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  async get(path: string): Promise<Any> {
    const r = await fetch(`http://${base}/api/${path}`, { headers: { cookie: this.cookie } }), j = await r.json() as Any;
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  rpc(fn: string, args = {}) { return this.post(`rpc/${fn}`, args); }
  static async open() { const b = new Browser(); await b.post('session'); await b.rpc('my_profile'); return b; }
  async enter(name = 'x') {
    const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie: this.cookie } }), got: Any[] = [];
    ws.on('message', (d) => got.push(JSON.parse(String(d))));
    await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
    ws.send(JSON.stringify({ a: { name } }));
    const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 400; i++) { const m = got.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } throw new Error('nothing came'); };
    return { ws, got, wait, hall: await wait((m) => m.t === 'hall') };
  }
}

test('money only moves by the rules', async () => {
  const b = await Browser.open();
  assert.equal((await b.rpc('buy_item', { item: 'cigs-step' })).wallet, 880);
  // A browser cannot pay itself for a song: the server pays karaoke when it has seen the turn (tests/trust.test.ts).
  await assert.rejects(b.rpc('claim_reward', { kind: 'karaoke' }), /no_reward/);
  await assert.rejects(b.rpc('buy_item', { item: 'nothing' }), /no_item/);
  await assert.rejects(b.rpc('play_dice', { stake: -50 }), /bad_stake/);
  await assert.rejects(b.rpc('use_item', { stock: 'coffee' }), /no_stock/);
  for (const fn of ['settle_ads', 'must_be_admin', 'constructor', 'me']) await assert.rejects(b.rpc(fn), /not_found/);
  for (const fn of ['admin_overview', 'admin_bids', 'admin_users']) await assert.rejects(b.rpc(fn), /not_admin/);
  await assert.rejects(new Browser().rpc('my_profile'), /no_auth/);
});

test('admins save interior styles and active halls receive them', async () => {
  const player = await Browser.open(), game = await player.enter('Interior test');
  const admin = new Browser();
  await admin.post('admin/pin', { pin: 'AB12' });
  // Settings saved before the floor plans existed are read with the built-in plans.
  const current = sanitizeInteriorConfig(await admin.rpc('admin_interior_get')), named = { ...current.layouts.upper, names: { ...current.layouts.upper.names, '3,1': 'Нова назва' } };
  const config = {
    ...current,
    floors: { ...current.floors, upper: { ...current.floors.upper, wall: '#bc9876', wallpaper: 'diamond' } },
    layouts: { ...current.layouts, upper: named },
  };
  const saved = await admin.rpc('admin_interior_set', { config });
  assert.equal(saved.floors.upper.wall, '#bc9876');
  assert.equal(saved.layouts.upper.names['3,1'], 'Нова назва');
  assert.deepEqual((await game.wait((message) => message.t === 'interior')).config, saved);
  assert.deepEqual(await new Browser().get('interior'), saved);
  await assert.rejects(player.rpc('admin_interior_get'), /not_admin/);
  await assert.rejects(admin.rpc('admin_interior_set', { config: { version: 1 } }), /bad_interior_settings/);
  // Furniture standing in a doorway is refused with its own message.
  const inDoor = { ...current.layouts.upper, props: [...current.layouts.upper.props, { id: 'x9', model: 'armchair', col: 4, row: 1, side: 'c', shift: 0, inward: -1.4, turn: 0 }] };
  await assert.rejects(admin.rpc('admin_interior_set', { config: { ...config, layouts: { ...config.layouts, upper: inDoor } } }), /blocked_interior/);
});

test('admins save a hall plan, a plan that shuts guests out is refused, and halls are told', async () => {
  const player = await Browser.open(), game = await player.enter('Plan test');
  const admin = new Browser();
  await admin.post('admin/pin', { pin: 'AB12' });
  const empty = { version: 1, removed: [], moved: {}, swapped: {}, added: [], doors: {} };
  assert.deepEqual(await admin.rpc('admin_plan_get'), empty);
  const plan = { ...empty, added: [{ id: 'nabc123', model: 'grand-piano', x: 1.3, z: 2.1, yaw: 0 }], doors: { games: 'glass', scullery: 'open' } };
  const saved = await admin.rpc('admin_plan_set', { config: plan });
  assert.equal(saved.added[0].model, 'grand-piano');
  assert.deepEqual(saved.doors, { games: 'glass' });
  await game.wait((message) => message.t === 'plan');
  assert.deepEqual(await new Browser().get('plan'), saved);
  await assert.rejects(player.rpc('admin_plan_get'), /not_admin/);
  await assert.rejects(admin.rpc('admin_plan_set', { config: { ...empty, doors: { nowhere: 'wood' } } }), /bad_plan/);
  const wall = Array.from({ length: 9 }, (_, i) => ({ id: `nw${i}`, model: 'grand-piano', x: 4.3 + (i - 4) * 1.4, z: 3.9, yaw: 0 }));
  await assert.rejects(admin.rpc('admin_plan_set', { config: { ...empty, added: wall } }), /blocked_plan/);
  assert.deepEqual(await new Browser().get('plan'), saved, 'the refused plan changed nothing');
  await admin.rpc('admin_plan_set', { config: empty });
});

test('profile details validate on save and same-hall cards respect social sharing', async () => {
  const viewer = await Browser.open(), subject = await Browser.open();
  await viewer.rpc('set_nick', { nick: 'ProfileViewer' });
  await subject.rpc('set_nick', { nick: 'ProfileSubject' });
  const V = await viewer.enter('ProfileViewer'), S = await subject.enter('ProfileSubject');
  assert.equal(V.hall.hall, S.hall.hall);
  await assert.rejects(new Browser().post('profile/card', { target: S.hall.me }), /no_auth/);
  const details = {
    bio: 'Люблю караоке та довгі прогулянки.',
    hobbies: ['music', 'karaoke'],
    socials: [{ platform: 'instagram', url: 'https://instagram.com/profile_subject' }],
    share_socials: false,
  };
  const saved = await subject.rpc('save_profile_details', details);
  assert.deepEqual([saved.bio, saved.hobbies, saved.share_socials], [details.bio, details.hobbies, false]);
  await assert.rejects(subject.rpc('save_profile_details', { ...details, bio: 'x'.repeat(181) }), /bad_profile_bio/);
  await assert.rejects(subject.rpc('save_profile_details', { ...details, hobbies: ['unknown'] }), /bad_profile_hobbies/);
  await assert.rejects(subject.rpc('save_profile_details', { ...details, hobbies: [null] }), /bad_profile_hobbies/);
  await assert.rejects(subject.rpc('save_profile_details', { ...details, socials: [{ platform: 'instagram', url: 'https://user:pass@example.com' }] }), /bad_profile_socials/);
  await assert.rejects(subject.rpc('save_profile_details', { ...details, socials: [{ url: 'https://example.com' }] }), /bad_profile_socials/);

  const privateCard = await viewer.post('profile/card', { target: S.hall.me });
  assert.deepEqual([privateCard.nick, privateCard.bio, privateCard.hobbies, privateCard.socials], ['ProfileSubject', details.bio, details.hobbies, []]);
  await subject.rpc('save_profile_details', { ...details, share_socials: true });
  const sharedCard = await viewer.post('profile/card', { target: S.hall.me });
  assert.deepEqual(sharedCard.socials, details.socials);
  await assert.rejects(viewer.post('profile/card', { target: subject.cookie }), /profile_unavailable/);
  V.ws.close(); S.ws.close();
});

test('pet food: the server sets the price and the stock, and one portion is spent at a time', async () => {
  const b = await Browser.open(), [small, big] = PET_FOOD;
  const bought = await b.rpc('buy_item', { item: small.id });
  assert.deepEqual([bought.wallet, bought.pet_food], [1000 - small.price, small.qty]);
  // The browser names an item and nothing else: it cannot choose the price or the number of portions.
  const sly = await b.rpc('buy_item', { item: small.id, price: 1, qty: 99 }); assert.deepEqual([sly.wallet, sly.pet_food], [1000 - 2 * small.price, 2 * small.qty]);
  for (let i = 0; i < 2 * small.qty; i++) await b.rpc('use_item', { stock: 'pet_food' });
  await assert.rejects(b.rpc('use_item', { stock: 'pet_food' }), /no_stock/);
  assert.equal((await b.rpc('my_profile')).pet_food, 0);
  await db.query('update profiles set wallet = $1 where user_id = (select user_id from profiles order by created_at desc limit 1)', [big.price - 1]);
  await assert.rejects(b.rpc('buy_item', { item: big.id }), /no_money/); assert.equal((await b.rpc('my_profile')).pet_food, 0, 'a refused purchase gives nothing');
  assert.equal((await b.rpc('buy_item', { item: 'snack' })).pet_food, 0, 'other goods leave the pet food alone');
});

test('drinks, snacks and medicine are kept in the bag and used one at a time', async () => {
  const b = await Browser.open(), drink = SHOP.find((x) => x.id === 'red-bull')!, pill = MEDICINE[0];
  await assert.rejects(b.rpc('use_bag', { item: drink.id }), /no_stock/, 'nothing to use before buying');
  const one = await b.rpc('buy_item', { item: drink.id });
  assert.deepEqual([one.wallet, one.bag[drink.id]], [1000 - drink.price, 1], 'the purchase goes into the bag, not into the needs');
  const sly = await b.rpc('buy_item', { item: pill.id, qty: 50 }); assert.equal(sly.bag[pill.id], 1);
  assert.equal((await b.rpc('buy_item', { item: drink.id })).bag[drink.id], 2);
  assert.equal((await b.rpc('use_bag', { item: drink.id })).bag[drink.id], 1);
  const last = await b.rpc('use_bag', { item: drink.id });
  assert.equal(drink.id in last.bag, false, 'an empty slot leaves the bag'); assert.equal(last.bag[pill.id], 1);
  await assert.rejects(b.rpc('use_bag', { item: drink.id }), /no_stock/);
  await assert.rejects(b.rpc('use_bag', { item: 'try-vyshni' }), /no_stock/, 'only what is in the bag can be used');
  assert.equal((await b.rpc('buy_item', { item: 'cigs-nich' })).bag['cigs-nich'], undefined, 'pocket stocks stay in their own columns');
});

test('the bar earns, pays its staff and runs out of clean glasses', async () => {
  const a = await Browser.open(), state = () => a.rpc('house_state'), set = (sql: string) => db.query(`update house set ${sql}`), rich = () => db.query('update profiles set wallet = 5000, last_reward = \'{}\'');
  await set('till = 3000, dirty = 6, sold = 0, wages = 0'); await rich();
  assert.equal((await a.rpc('buy_item', { item: 'try-vyshni' })).wallet, 4905);
  let h = await state(); assert.deepEqual([h.till, h.dirty, h.sold], [3095, 7, 95]);
  await a.rpc('buy_item', { item: 'charcoal' }); assert.equal((await state()).till, 3095, 'the pharmacy keeps its own money');
  // Four glasses at a time, ten each, out of the till.
  await rich(); assert.equal((await a.rpc('claim_reward', { kind: 'dishes' })).wallet, 5040);
  h = await state(); assert.deepEqual([h.till, h.dirty, h.wages], [3055, 3, 40]);
  await assert.rejects(a.rpc('claim_reward', { kind: 'dishes' }), /too_fast/); assert.equal((await state()).dirty, 3, 'a refused wash cleans nothing');
  await rich(); assert.equal((await a.rpc('claim_reward', { kind: 'dishes' })).wallet, 5030);
  await rich(); await assert.rejects(a.rpc('claim_reward', { kind: 'dishes' }), /no_dirty/);
  // A rich bar pays double, an empty one pays what it has.
  await set('till = 12000, dirty = 4'); assert.equal((await a.rpc('claim_reward', { kind: 'dishes' })).wallet, 5080);
  await set('till = 7, dirty = 4'); await rich(); assert.equal((await a.rpc('claim_reward', { kind: 'dishes' })).wallet, 5007); assert.equal((await state()).till, 0);
  // No clean glasses, no cocktails; crisps still sell.
  await set('dirty = 24, touched = now()'); await assert.rejects(a.rpc('buy_item', { item: 'try-vyshni' }), /no_glass/); await a.rpc('buy_item', { item: 'snack' });
  // The barman helps slowly, for money, and leaves six.
  await set(`till = 1000, touched = now() - interval '11 minutes'`); h = await state(); assert.deepEqual([h.dirty, h.till], [22, 980]);
  await set(`touched = now() - interval '9 hours'`); assert.equal((await state()).dirty, 6);
  await assert.rejects(new Browser().rpc('house_state'), /no_auth/);
});

test('the server and the game agree on prices', async () => {
  const table = async (sql: string) => Object.fromEntries((await db.query(sql)).rows.map((r) => [r.id, r.n]));
  assert.deepEqual(await table('select id, price n from catalog'), Object.fromEntries([...COCKTAILS, ...SHOP, ...MEDICINE, ...PET_FOOD].map((x) => [x.id, x.price])));
  assert.deepEqual(await table('select kind id, amount n from rewards'), REWARDS);
});

test('players see each other, cannot pretend to be someone else, and duel', async () => {
  const [a, b, c] = await Promise.all([Browser.open(), Browser.open(), Browser.open()]);
  await b.rpc('set_nick', { nick: 'Ivan_77' });
  const A = await a.enter('Оля'), B = await b.enter('Admin'), C = await c.enter('Ніна');
  assert.equal((await A.wait((m) => m.t === 'in' && m.id === B.hall.me)).a.name, 'Ivan_77');
  assert.ok(C.hall.others.length >= 2);
  B.ws.send(JSON.stringify({ t: 's', id: A.hall.me, x: 1e9, z: 2, tx: 3, tz: 2, yaw: 0, h: 0, pose: 'idle' }));
  const s = await A.wait((m) => m.t === 's'); assert.equal(s.id, B.hall.me); assert.equal(s.x, 60);
  A.ws.send(JSON.stringify({ t: 'd', to: B.hall.me, kind: 'ask', game: 'rps' }));
  assert.equal((await B.wait((m) => m.t === 'd')).from, A.hall.me);
  assert.equal(C.got.some((m) => m.t === 'd'), false);
  // One flooding player is cut short.
  const before = A.got.length; for (let i = 0; i < 200; i++) C.ws.send(JSON.stringify({ t: 's', x: i % 50 }));
  await new Promise((r) => setTimeout(r, 300)); assert.ok(A.got.length - before < 20, `${A.got.length - before}`);
  B.ws.close(); await A.wait((m) => m.t === 'out' && m.id === B.hall.me);
  A.ws.close(); C.ws.close();
});

test('piano notes reach the hall only from somebody standing at a piano', async () => {
  const piano = STATIONS.find((s) => s.id === 'piano0')!;
  const [a, b] = await Promise.all([Browser.open(), Browser.open()]);
  const A = await a.enter('Піаніст'), B = await b.enter('Слухач');
  const stand = (x: number, z: number) => A.ws.send(JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'play' }));
  // Far from any piano nothing is passed on.
  stand(0, 0); await new Promise((r) => setTimeout(r, 100)); B.got.length = 0;
  A.ws.send(JSON.stringify({ t: 'n', m: 60, v: 0.8, on: true })); await new Promise((r) => setTimeout(r, 150));
  assert.equal(B.got.some((m) => m.t === 'n'), false);
  // At the bench the other player hears it, and a note outside the keyboard is dropped.
  stand(piano.spot.x, piano.spot.z); await new Promise((r) => setTimeout(r, 100));
  A.ws.send(JSON.stringify({ t: 'n', m: 200, v: 0.8, on: true }));
  A.ws.send(JSON.stringify({ t: 'n', m: 64, v: 0.7, on: true }));
  const heard = await B.wait((m) => m.t === 'n');
  assert.deepEqual([heard.id, heard.m, heard.v, heard.on], [A.hall.me, 64, 0.7, true]);
  assert.equal(B.got.filter((m) => m.t === 'n').length, 1);
  A.ws.close(); B.ws.close();
});

test('Задзеркалля: a find is paid only at its place and once; a rare one pays everybody in its room and is gone for the hall', async () => {
  const seed = mazeSeed(), near: Find[] = [];
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) near.push(...findsIn(seed, { i, j }));
  const mine = near.find((f) => !FIND[f.kind].shared)!, rare = near.find((f) => f.kind === 'star')!;
  assert.ok(mine && rare, 'the rooms near the entrance hold an ingredient and a star');
  const [a, b] = await Promise.all([Browser.open(), Browser.open()]);
  const A = await a.enter('Шукач'), B = await b.enter('Друг');
  assert.equal(A.hall.maze.seed, seed);
  const stand = (P: typeof A, x: number, z: number) => P.ws.send(JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'idle', floor: 'maze' }));
  const ask = async (P: typeof A, id: string) => { P.got.length = 0; P.ws.send(JSON.stringify({ t: 'mf', id })); return P.wait((m) => m.t === 'mf' || m.t === 'mg'); };
  // Far from it, or a made-up id: nothing.
  stand(A, mine.x + 4, mine.z + 4); await new Promise((r) => setTimeout(r, 80));
  assert.equal((await ask(A, mine.id)).state, 'no');
  assert.equal((await ask(A, '999,999,0')).state, 'no');
  // At it: paid once, a second time changes nothing.
  stand(A, mine.x, mine.z); await new Promise((r) => setTimeout(r, 80));
  const got = await ask(A, mine.id);
  assert.deepEqual([got.state, got.finds[mine.kind], got.today], ['ok', 1, 1]);
  assert.equal((await ask(A, mine.id)).today, 1);
  assert.equal((await a.rpc('my_profile')).finds[mine.kind], 1);
  // A star: both stand in its room, one picks it up, both are paid, and it is gone for the hall.
  stand(A, rare.x, rare.z); stand(B, rare.x + 0.5, rare.z); await new Promise((r) => setTimeout(r, 120));
  B.got.length = 0;
  assert.deepEqual([(await ask(A, rare.id)).got], [1]);
  assert.equal((await B.wait((m) => m.t === 'mf')).got, 1);
  assert.ok(B.got.some((m) => m.t === 'mg' && m.id === rare.id));
  assert.equal((await ask(B, rare.id)).t, 'mg');
  assert.equal((await b.rpc('my_profile')).stars, 1);
  // A secret cocktail wants its ingredient and enough stars.
  await assert.rejects(b.rpc('brew_secret', { item: 'secret-zoriana-nich' }), /no_find|інгредієнт/i);
  await assert.rejects(a.rpc('brew_secret', { item: SECRETS.find((x) => x.need === mine.kind)!.id }), /no_stars|зірок/i);
  // Back after a reload: today's own finds are told at once, so they do not glow again.
  A.ws.close(); await new Promise((r) => setTimeout(r, 100));
  const again = await a.enter('Шукач');
  assert.ok((await again.wait((m) => m.t === 'mine')).ids.includes(mine.id));
  again.ws.close(); B.ws.close();
});

test('invite links: a stable code, the first invite counts, nobody invites themselves', async () => {
  const [a, b, c] = await Promise.all([Browser.open(), Browser.open(), Browser.open()]);
  const mine = await a.rpc('my_invite');
  assert.match(mine.code, /^[0-9a-f]{8}$/); assert.equal(mine.joined, 0);
  assert.equal((await a.rpc('my_invite')).code, mine.code);
  await a.rpc('claim_invite', { code: mine.code }); // self
  await b.rpc('claim_invite', { code: ` ${mine.code.toUpperCase()} ` }); await b.rpc('claim_invite', { code: (await c.rpc('my_invite')).code });
  await c.rpc('claim_invite', { code: 'nonsense' });
  assert.equal((await a.rpc('my_invite')).joined, 1); assert.equal((await c.rpc('my_invite')).joined, 0);
});

test('telegram bot: answers only the owner, reports, moderates bids from buttons', async () => {
  const sent: { method: string; body: Any }[] = [];
  const fake = createServer((q, r) => { const parts: Buffer[] = []; q.on('data', (c: Buffer) => parts.push(c)); q.on('end', () => { sent.push({ method: String(q.url).split('/').pop()!, body: JSON.parse(Buffer.concat(parts).toString() || '{}') }); r.setHeader('content-type', 'application/json'); r.end('{"ok":true,"result":true}'); }); });
  await new Promise<void>((ok) => fake.listen(0, '127.0.0.1', ok));
  const api = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`, texts = () => sent.filter((m) => m.method === 'sendMessage').map((m) => String(m.body.text));
  const bot = createBot(db, { token: 'T', chat: '42', api, online: () => 7, poll: false });
  const say = (chat: number, text: string) => bot.handle({ update_id: 1, message: { text, chat: { id: chat } } });
  await say(99, '/stats'); assert.equal(sent.length, 0); // a stranger gets nothing
  await say(42, '/stats'); assert.match(texts()[0], /Зараз у барі: <b>7<\/b>/);
  await say(42, '/ads'); assert.match(texts()[1], /Реклама/);
  await say(42, '/players'); await say(42, '/bids'); await say(42, 'hello');
  const open = createBot(db, { token: 'T', api, online: () => 0, poll: false });
  await open.handle({ update_id: 2, message: { text: '/start', chat: { id: 555 } } });
  assert.match(texts().at(-1)!, /TELEGRAM_CHAT_ID=555/);
  await open.handle({ update_id: 3, message: { text: '/stats', chat: { id: 555 } } }); assert.equal(texts().filter((t) => t.includes('Зараз')).length, 1);
  // A bid can be approved with a button.
  const a = await Browser.open(); const jpg = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(500, 1)]);
  const { id: image } = await a.post('ads/image', jpg);
  const bid = (await a.rpc('place_bid', { slot: 3, title: 'Тест', subtitle: '', link_url: null, image, contact: 'a@b.co', amount: 400 }))[0].id as string;
  sent.length = 0; await say(42, '/bids');
  assert.match(sent[0].body.reply_markup.inline_keyboard[0][0].callback_data, new RegExp(bid));
  await bot.handle({ update_id: 4, callback_query: { id: 'c', data: `bid:${bid}:approved`, message: { chat: { id: 42 }, message_id: 1 } } });
  assert.equal((await a.rpc('my_bids')).find((b: Any) => b.id === bid).status, 'approved');
  assert.equal(sent.find((m) => m.method === 'answerCallbackQuery')!.body.text, 'Схвалено');
  await bot.handle({ update_id: 5, callback_query: { id: 'd', data: `bid:${bid}:approved`, message: { chat: { id: 42 }, message_id: 1 } } });
  assert.equal(sent.filter((m) => m.method === 'answerCallbackQuery').at(-1)!.body.text, 'Вже оброблено');
  bot.close(); open.close(); fake.close();
});

test('visits: device, first-time address, one record per half hour, admin sees them', async () => {
  const a = await Browser.open(), admin = new Browser(); await a.rpc('set_nick', { nick: 'Visit_1' });
  const e = await a.enter('Visit_1');
  await new Promise((r) => setTimeout(r, 300));
  await admin.post('admin/pin', { pin: 'AB12' });
  const list = await admin.rpc('admin_visits'), mine = list[0];
  assert.ok(mine); assert.equal(typeof mine.first, 'boolean'); assert.match(mine.device, /·/);
  assert.equal(typeof mine.players_on_ip, 'number');
  // The server turns away a second socket while the first is still open ("elsewhere"), so wait until it has gone.
  e.ws.close(); await new Promise((r) => e.ws.once('close', r)); await new Promise((r) => setTimeout(r, 100));
  const again = await a.enter('Visit_1'); await new Promise((r) => setTimeout(r, 300));
  assert.equal((await admin.rpc('admin_visits')).length, list.length); // same half hour: no second record
  again.ws.close();
  const b = await Browser.open(); await b.rpc('set_nick', { nick: 'Visit_2' }); (await b.enter('Visit_2')).ws.close(); await new Promise((r) => setTimeout(r, 300));
  assert.equal((await admin.rpc('admin_visits'))[0].first, false); // the same address came before
  await assert.rejects(a.rpc('admin_visits'), /not_found|not_admin/);
});

test('admin can send one player or everybody back to the start', async () => {
  const [a, b, admin] = [await Browser.open(), await Browser.open(), new Browser()];
  await a.rpc('set_nick', { nick: 'Wipe_A' }); await b.rpc('set_nick', { nick: 'Wipe_B' });
  const e = await a.enter('Wipe_A');
  await assert.rejects(a.rpc('admin_remove_users', { target: null }), /not_admin|not_found/);
  await admin.post('admin/pin', { pin: 'AB12' });
  const bId = (await b.rpc('my_profile')).user_id;
  assert.equal(await admin.rpc('admin_remove_users', { target: bId }), 1);
  await assert.rejects(b.rpc('my_profile'), /no_auth/);
  assert.ok((await a.rpc('my_profile')).nick); // somebody else is untouched
  assert.ok(await admin.rpc('admin_remove_users', { target: null }) >= 1);
  await assert.rejects(a.rpc('my_profile'), /no_auth/);
  e.ws.close();
});

test('every change of the wallet is in the statement and adds up', async () => {
  const a = await Browser.open(); await a.rpc('my_profile');
  await a.rpc('buy_item', { item: SHOP[0].id }); for (let i = 0; i < 4; i++) await a.rpc('play_dice', { stake: 5 });
  const wallet = (await a.rpc('my_profile')).wallet, st = await a.rpc('my_transactions');
  assert.equal(st.items.reduce((s: number, t: Any) => s + t.amount, 0), wallet);
  assert.equal(st.items[st.items.length - 1].kind, 'opening'); assert.ok(st.items.some((t: Any) => t.kind === 'buy_item' && t.note === SHOP[0].id && t.amount === -SHOP[0].price));
  assert.equal(st.items[0].balance, wallet); assert.equal(st.wins + st.losses <= 4, true);
});

test('ad bids: picture, moderation, payment, queue, 24 hours', async () => {
  const [a, b, admin] = [await Browser.open(), await Browser.open(), new Browser()];
  await assert.rejects(admin.post('admin/login', { password: 'wrong' }), /bad_password/);
  await assert.rejects(admin.post('admin/pin', { pin: 'ZZ99' }), /bad_pin/); await assert.rejects(admin.post('admin/pin', { pin: '1234' }), /bad_pin/);
  await admin.post('admin/pin', { pin: 'AB12' }); assert.ok((await admin.rpc('admin_overview')).users >= 0);
  await admin.post('admin/logout'); await assert.rejects(admin.rpc('admin_overview'), /not_admin/);
  await admin.post('admin/login', { password: 'test-only' });
  const bid = (w: Browser, amount: number, more = {}) => w.rpc('place_bid', { slot: 1, title: 'Моя реклама', subtitle: '', link_url: 'https://example.com/a', image: null, contact: 'user@example.com', amount, ...more });
  const set = (id: string, status: string) => admin.rpc('admin_set_bid', { id, status, note: '' }), shown = async () => (await a.rpc('current_ads'))[0];
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500)]);
  await assert.rejects(a.post('ads/image', Buffer.alloc(500, 65)), /bad_image/);
  const { id: image } = await a.post('ads/image', jpg);
  assert.equal((await (await fetch(`http://${base}/api/ads/${image}.jpg`)).arrayBuffer()).byteLength, 503);
  await assert.rejects(bid(a, 199), /low_bid/); await assert.rejects(bid(a, 300, { link_url: 'javascript:alert(1)' })); await assert.rejects(bid(b, 300, { image }), /bad_image/);
  const first = (await bid(a, 200, { image }))[0].id;
  assert.equal((await shown()).image, null); // nothing is shown before a person has checked it
  await assert.rejects(set(first, 'live'), /bad_step/); await set(first, 'approved');
  assert.equal((await shown()).next_bid, 220);
  const second = (await bid(b, 500))[0].id;
  await set(second, 'approved'); await set(first, 'paid'); await set(second, 'paid');
  assert.equal((await shown()).image, image); assert.equal((await b.rpc('my_bids'))[0].status, 'paid');
  // Each person counts once a day: two looks from one person are one view.
  for (const [w, kind] of [[b, 'look'], [b, 'look'], [a, 'look'], [a, 'open']] as const) await w.rpc('ad_look', { ad: 1, kind });
  const mine = (await a.rpc('my_bids')).find((x: { id: string }) => x.id === first); assert.deepEqual([mine.views, mine.opens], [2, 1]);
  await db.query(`update ad_bids set ends_at = now() - interval '1 second' where status = 'live'`);
  await shown(); assert.equal((await b.rpc('my_bids'))[0].status, 'live');
  assert.equal((await admin.rpc('admin_overview')).income, 700);
  // A blocked player is sent out and cannot come back.
  const A = await a.enter('Порушник'); await a.rpc('set_nick', { nick: 'Porushnyk' }); await a.rpc('save_appearance', { look: {} });
  const u = (await admin.rpc('admin_users', { search: 'Porush', page: 0 }))[0]; assert.equal(u.hall, A.hall.hall);
  const closed = new Promise((ok) => A.ws.once('close', ok)); await admin.rpc('admin_block', { id: u.id, off: true });
  assert.equal(await closed, 4003); await assert.rejects(a.rpc('my_profile'), /blocked/); await assert.rejects(bid(a, 900), /blocked/);
  await admin.post('admin/logout'); await assert.rejects(admin.rpc('admin_overview'), /not_admin/);
});

test('a butt in the urn earns aura, on the street costs it, once per cigarette and five times a day', async () => {
  const b = await Browser.open(), A = await b.enter('Курець'), uid = (await db.query(`select user_id from public.sessions where token = sha256(convert_to($1, 'UTF8'))`, [b.cookie.split('=')[1]])).rows[0].user_id;
  const stand = async (x: number, z: number) => { A.ws.send(JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'cig', floor: 'ground' })); await new Promise((r) => setTimeout(r, 60)); };
  const light = async (ago = 60) => { await b.rpc('use_item', { stock: 'cigarettes' }); await db.query(`update public.profiles set cig_lit = now() - make_interval(secs => $2) where user_id = $1`, [uid, ago]); };
  await db.query('update public.profiles set aura = 10 where user_id = $1', [uid]);
  await b.rpc('buy_item', { item: 'cigs-step' });
  await assert.rejects(b.rpc('drop_butt', { place: 'bin' }), /no_butt|far_bin/, 'no cigarette lit yet');
  await stand(8, 7.2); await light();
  await assert.rejects(b.rpc('drop_butt', { place: 'bin' }), /far_bin/, 'the browser cannot claim an urn it is not standing at');
  assert.deepEqual(await b.rpc('drop_butt', { place: 'street' }), { aura: 5, delta: -5, why: 'street' });
  await assert.rejects(b.rpc('drop_butt', { place: 'street' }), /no_butt/, 'one butt per cigarette');
  await stand(2.6, 6.6);
  await light(5); assert.equal((await b.rpc('drop_butt', { place: 'bin' })).why, 'early', 'a cigarette lit and thrown away at once earns nothing');
  for (let i = 0; i < 5; i++) { await light(); assert.equal((await b.rpc('drop_butt', { place: 'bin' })).delta, 2); }
  await light(); assert.deepEqual(await b.rpc('drop_butt', { place: 'bin' }), { aura: 15, delta: 0, why: 'limit' });
  await assert.rejects(b.rpc('drop_butt', { place: 'roof' }), /no_butt/, 'anything but the urn is the street, and this cigarette is already gone');
  A.ws.close();
});

test('the smoking kit: a device is bought once, its refill only with it, and light_up takes one out of the pocket', async () => {
  const b = await Browser.open(), uid = (await db.query(`select user_id from public.sessions where token = sha256(convert_to($1, 'UTF8'))`, [b.cookie.split('=')[1]])).rows[0].user_id;
  await db.query('update public.profiles set wallet = 3000 where user_id = $1', [uid]);
  await assert.rejects(b.rpc('buy_item', { item: 'heat-sticks' }), /no_device/, 'sticks need the heater first');
  await assert.rejects(b.rpc('light_up', { kind: 'stick' }), /no_device/);
  await assert.rejects(b.rpc('light_up', { kind: 'cig' }), /no_stock/);
  // The device in the same cart is enough: the cart buys it first.
  const kit = await b.rpc('buy_cart', { cart: { 'heat-sticks': 1, heater: 1, 'lighter-petrol': 1 } });
  assert.deepEqual([kit.wallet, kit.bag.heater, kit.bag['heat-sticks'], kit.bag['lighter-petrol']], [3000 - 900 - 150 - 450, 1, 20, 1]);
  await assert.rejects(b.rpc('buy_item', { item: 'heater' }), /have_it/, 'a device is bought once');
  await assert.rejects(b.rpc('buy_cart', { cart: { 'lighter-petrol': 1, kvas: 1 } }), /have_it/, 'and the whole cart is refused');
  assert.equal((await b.rpc('my_profile')).wallet, 1500, 'nothing was charged for the refused cart');
  const lit = await b.rpc('light_up', { kind: 'stick' });
  assert.equal(lit.bag['heat-sticks'], 19);
  assert.ok((await db.query('select cig_lit from public.profiles where user_id = $1', [uid])).rows[0].cig_lit, 'a stick leaves a butt to bring to the urn');
  await assert.rejects(b.rpc('use_bag', { item: 'heater' }), /no_stock/, 'a device is not used up from the bag');
  await assert.rejects(b.rpc('use_bag', { item: 'heat-sticks' }), /no_stock/, 'sticks are only lit');
  await assert.rejects(b.rpc('light_up', { kind: 'vape' }), /no_device/);
  await b.rpc('buy_item', { item: 'vape' }); await b.rpc('buy_item', { item: 'vape-liquid' });
  await db.query('update public.profiles set cig_lit = null where user_id = $1', [uid]);
  assert.equal((await b.rpc('light_up', { kind: 'vape' })).bag['vape-liquid'], 19);
  assert.equal((await db.query('select cig_lit from public.profiles where user_id = $1', [uid])).rows[0].cig_lit, null, 'a vape leaves no butt');
  await assert.rejects(b.rpc('light_up', { kind: 'pipe' }), /no_item/);
});

test('a thrown butt counts as in the urn only where it lands by one, within a throw of the player', async () => {
  const b = await Browser.open(), A = await b.enter('Метальник'), uid = (await db.query(`select user_id from public.sessions where token = sha256(convert_to($1, 'UTF8'))`, [b.cookie.split('=')[1]])).rows[0].user_id;
  const stand = async (x: number, z: number) => { A.ws.send(JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'cig', floor: 'ground' })); await new Promise((r) => setTimeout(r, 60)); };
  const light = async () => { await db.query(`update public.profiles set cig_lit = now() - interval '60 seconds' where user_id = $1`, [uid]); };
  await db.query('update public.profiles set aura = 10 where user_id = $1', [uid]);
  await stand(6.5, 6.6); await light();
  await assert.rejects(b.rpc('drop_butt', { place: 'bin', x: 5, z: 6.5 }), /far_bin/, 'a butt that lands off the urn is not in it');
  assert.equal((await b.rpc('drop_butt', { place: 'bin', x: 2.5, z: 5.8 })).delta, 2, 'four metres away, onto the urn');
  await stand(-20, 7); await light();
  await assert.rejects(b.rpc('drop_butt', { place: 'bin', x: 2.5, z: 5.8 }), /far_bin/, 'nobody throws twenty metres');
  A.ws.close();
});

test('an empty glass on the dish table earns aura, left anywhere else costs it, once per glass and five times a day', async () => {
  const b = await Browser.open(), A = await b.enter('Гість'), uid = (await db.query(`select user_id from public.sessions where token = sha256(convert_to($1, 'UTF8'))`, [b.cookie.split('=')[1]])).rows[0].user_id;
  const stand = async (x: number, z: number) => { A.ws.send(JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'idle', floor: 'ground' })); await new Promise((r) => setTimeout(r, 60)); };
  const pour = async (ago = 60) => { await db.query(`update public.profiles set glass_out = now() - make_interval(secs => $2) where user_id = $1`, [uid, ago]); };
  await db.query('update public.profiles set aura = 10 where user_id = $1', [uid]);
  await assert.rejects(b.rpc('return_glass', { place: 'floor' }), /glass_gone/, 'no glass bought yet');
  await b.rpc('buy_item', { item: 'try-vyshni' });
  assert.ok((await db.query('select glass_out from public.profiles where user_id = $1', [uid])).rows[0].glass_out, 'a cocktail in a glass is a glass to bring back');
  await stand(0, 0); await pour();
  await assert.rejects(b.rpc('return_glass', { place: 'tray' }), /far_table/, 'the browser cannot claim the table it is not standing at');
  assert.deepEqual(await b.rpc('return_glass', { place: 'floor' }), { aura: 7, delta: -3, why: 'floor' });
  await assert.rejects(b.rpc('return_glass', { place: 'floor' }), /glass_gone/, 'one glass, put down once');
  await stand(-0.6, -6.9);
  await pour(5); assert.equal((await b.rpc('return_glass', { place: 'tray' })).why, 'early', 'a glass bought and put down at once earns nothing');
  for (let i = 0; i < 5; i++) { await pour(); assert.equal((await b.rpc('return_glass', { place: 'tray' })).delta, 2); }
  await pour(); assert.deepEqual(await b.rpc('return_glass', { place: 'tray' }), { aura: 17, delta: 0, why: 'limit' });
  A.ws.close();
});

test('the officer at the zebra only warns: no aura is taken, and the server still checks the place, the light and the distance', async () => {
  const b = await Browser.open(), A = await b.enter('Порушник'), uid = (await db.query(`select user_id from public.sessions where token = sha256(convert_to($1, 'UTF8'))`, [b.cookie.split('=')[1]])).rows[0].user_id;
  const stand = async (x: number, z: number) => { A.ws.send(JSON.stringify({ t: 's', x, z, tx: x, tz: z, yaw: 0, h: 0, pose: 'idle', floor: 'ground' })); await new Promise((r) => setTimeout(r, 60)); };
  await db.query('update public.profiles set aura = 10 where user_id = $1', [uid]);
  const real = clock.now;
  try {
    clock.now = () => 6 * CYCLE_MS + 36000; // people's light is red, the officer waits at the far kerb
    await stand(9.9, 12);
    assert.deepEqual(await b.rpc('fine_crossing', {}), { aura: 10, delta: 0, why: 'warn' }, 'a warning, no fine');
    await db.query(`update public.profiles set fined_at = now() - interval '2 minutes' where user_id = $1`, [uid]);
    clock.now = () => 6 * CYCLE_MS + 2000; // people may walk
    await assert.rejects(b.rpc('fine_crossing', {}), /no_fine/, 'nobody is fined on green');
    clock.now = () => 6 * CYCLE_MS + 60000; await stand(9.9, 12); await assert.rejects(b.rpc('fine_crossing', {}), /no_fine/, 'the officer is walking the other end of the street');
    clock.now = () => 6 * CYCLE_MS + 36000;
    await stand(5, 12); await assert.rejects(b.rpc('fine_crossing', {}), /no_fine/, 'off the zebra');
    await stand(9.9, 7.5); await assert.rejects(b.rpc('fine_crossing', {}), /no_fine/, 'on the pavement, not on the road');
    await stand(9.9, 12); assert.equal((await b.rpc('fine_crossing', {})).delta, 0);
  } finally { clock.now = real; }
  A.ws.close();
});

for (const total of [10, 100, 1000]) test(`${total} players at once`, async (t) => {
  const { rows } = await db.query(`with u as (insert into users select from generate_series(1, $1) returning id) insert into sessions select sha256(convert_to(rpad(id::text, 43, 'x'), 'UTF8')), id, now() + interval '1 hour' from u returning user_id`, [total]);
  const start = performance.now(), all: Awaited<ReturnType<Browser['enter']>>[] = [];
  for (let i = 0; i < total; i += 50) all.push(...await Promise.all(rows.slice(i, i + 50).map((r) => { const b = new Browser(); b.cookie = `bb=${String(r.user_id).padEnd(43, 'x')}`; return b.enter(`Гравець ${i}`); })));
  const joined = performance.now() - start, halls = app.halls.list();
  assert.equal(halls.reduce((a, h) => a + h.people, 0), total); assert.equal(halls.length, Math.ceil(total / HALL_TARGET)); assert.ok(halls.every((h) => h.people <= HALL_TARGET));
  // Everybody moves once, which is far busier than real players are.
  // Only the moves are counted: a chat line (such as the notice of who came in, told a moment later) may arrive meanwhile.
  const moves = (p: { got: Any[] }) => p.got.filter((m) => m.t === 's').length;
  const sent = app.halls.sent, go = performance.now(), expect = halls.reduce((a, h) => a + h.people * (h.people - 1), 0);
  for (const p of all) { p.got.length = 0; p.ws.send(JSON.stringify({ t: 's', x: 1, z: 1, tx: 2, tz: 2, yaw: 0, h: 0, pose: 'idle' })); }
  while (all.reduce((a, p) => a + moves(p), 0) < expect && performance.now() - go < 15000) await new Promise((r) => setTimeout(r, 5));
  const ms = performance.now() - go;
  assert.equal(app.halls.sent - sent, expect);
  assert.equal(all.reduce((a, p) => a + moves(p), 0), expect);
  t.diagnostic(`${halls.length} halls; ${(joined / total).toFixed(1)} ms per join; ${expect} messages delivered in ${ms.toFixed(0)} ms`);
  await Promise.all(all.map((p) => new Promise((ok) => { p.ws.once('close', ok); p.ws.close(); })));
  for (let i = 0; i < 200 && app.halls.list().length; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(app.halls.list().length, 0);
});

test('ads: bundles of up to five places, frames, details, house rules', async () => {
  const a = await Browser.open(), admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const bid = (slot: number, amount: number, more = {}) => a.rpc('place_bid', { slot, title: 'Пакет', subtitle: '', link_url: 'https://example.com', image: null, contact: 'user@example.com', amount, details: 'Докладний опис', frames: [], ...more });
  const next = async (slot: number) => (await a.rpc('current_ads')).find((x: Any) => x.slot === slot).next_bid;
  assert.equal(await next(2), 200);
  await assert.rejects(bid(2, 200, { title: 'Найкраще казино' }), /banned_text/); await assert.rejects(bid(2, 200, { details: 'Швидкі гроші для всіх' }), /banned_text/);
  await assert.rejects(bid(2, 200, { frames: [1, 2, 3, 4, 5].map((n) => ({ title: `Кадр ${n}`, subtitle: '', image: null })) }), /too_many_frames/);
  await assert.rejects(bid(2, 200, { frames: [{ title: 'Порно', subtitle: '', image: null }] }), /banned_text/);
  const first = (await bid(2, 200, { frames: [{ title: 'Кадр 2', subtitle: 'Текст', image: null }] }))[0];
  assert.equal(await next(4), 180); await assert.rejects(bid(4, 179), /low_bid/);
  await bid(4, 180); assert.equal(await next(6), 170); await bid(6, 170); assert.equal(await next(5), 400); // the karaoke screen costs 500, less a fifth
  await bid(5, 400); assert.equal(await next(3), 440); // an accepted bid in that place still has to be beaten by a tenth
  await bid(3, 440);
  await assert.rejects(bid(1, 1000), /too_many_slots/);
  // After a person has checked it, the ad shows all its frames and its details on the wall.
  await admin.rpc('admin_set_bid', { id: first.id, status: 'approved', note: '' }); await admin.rpc('admin_set_bid', { id: first.id, status: 'paid', note: '' });
  const shown = (await a.rpc('current_ads')).find((x: Any) => x.slot === 2);
  assert.equal(shown.details, 'Докладний опис'); assert.deepEqual(shown.frames.map((f: Any) => f.title), ['Кадр 2']);
  assert.equal((await admin.rpc('admin_bids')).find((b: Any) => b.id === first.id).frames.length, 1);
});

test('ads: the bus shelter (7) and the info pillar (8) are sold like the six in the hall', async () => {
  const a = await Browser.open(), admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const ads = await a.rpc('current_ads');
  assert.deepEqual(ads.map((x: Any) => x.slot), [1, 2, 3, 4, 5, 6, 7, 8]);
  for (const n of [7, 8]) assert.equal(ads.find((x: Any) => x.slot === n).next_bid, 200);
  await assert.rejects(a.rpc('place_bid', { slot: 9, title: 'Нема', subtitle: '', link_url: null, image: null, contact: 'u@e.co', amount: 200 }), /no_slot/);
  for (const n of [7, 8]) {
    const mine = (await a.rpc('place_bid', { slot: n, title: `Вулиця ${n}`, subtitle: '', link_url: 'https://example.com', image: null, contact: 'u@e.co', amount: 200 }))[0];
    await admin.rpc('admin_set_bid', { id: mine.id, status: 'approved', note: '' }); await admin.rpc('admin_set_bid', { id: mine.id, status: 'paid', note: '' });
    assert.equal((await a.rpc('current_ads')).find((x: Any) => x.slot === n).title, `Вулиця ${n}`);
  }
});

test('an e-mail saves the hero and brings it back on another device', async () => {
  const lines: string[] = [], log = console.log; console.log = (...a: unknown[]) => { lines.push(a.join(' ')); };
  const codeFor = (email: string) => { const m = lines.filter((l) => l.includes(email)).at(-1)?.match(/: (\d{6})$/); assert.ok(m, 'a code was written'); return m[1]; };
  try {
    const a = await Browser.open(); await a.rpc('buy_item', { item: 'cigs-step' });
    await assert.rejects(a.post('email/start', { email: 'nope' }), /bad_email/);
    await assert.rejects(new Browser().post('email/start', { email: 'a@b.co' }), /no_auth/);
    await a.post('email/start', { email: 'Hero@Example.com' });
    await assert.rejects(a.post('email/verify', { email: 'hero@example.com', code: '000000' }), /bad_code/);
    await a.post('email/verify', { email: 'hero@example.com', code: codeFor('hero@example.com') });
    assert.equal((await a.post('email/state')).email, 'hero@example.com');
    // A second device with a fresh hero: the address is taken, so it must ask before replacing.
    const b = await Browser.open(); await b.post('email/start', { email: 'hero@example.com' });
    const code = codeFor('hero@example.com');
    assert.deepEqual(await b.post('email/verify', { email: 'hero@example.com', code }), { conflict: true });
    assert.equal((await b.post('email/verify', { email: 'hero@example.com', code, replace: true })).switched, true);
    assert.equal((await b.rpc('my_profile')).wallet, (await a.rpc('my_profile')).wallet);
    // A code is not good for another person's session.
    const c = await Browser.open(), d = await Browser.open(); await c.post('email/start', { email: 'x@example.com' });
    await assert.rejects(d.post('email/verify', { email: 'x@example.com', code: codeFor('x@example.com') }), /bad_code/);
    // A created hero keeps one way back: the only link cannot be taken off.
    const saved = `(select id from users where email = 'hero@example.com')`;
    await db.query(`update profiles set nick = 'Збережений1', tg_id = null where user_id = ${saved}`);
    await assert.rejects(b.post('email/unlink'), /last_link/);
    await db.query(`update profiles set nick = null where user_id = ${saved}`);
    // Without a hero yet the address can be taken off again.
    assert.equal((await b.post('email/unlink')).email, null);
    assert.equal((await b.post('email/state')).email, null);
    await assert.rejects(new Browser().post('email/unlink'), /no_auth/);
  } finally { console.log = log; }
});

test('a saved hero signs in on a device with no session, and leaving needs an address or a force', async () => {
  const lines: string[] = [], log = console.log; console.log = (...a: unknown[]) => { lines.push(a.join(' ')); };
  const codeFor = (email: string) => { const m = lines.filter((l) => l.includes(email)).at(-1)?.match(/: (\d{6})$/); assert.ok(m, 'a code was written'); return m[1]; };
  try {
    const a = await Browser.open(); await a.rpc('buy_item', { item: 'cigs-step' });
    await a.post('email/start', { email: 'back@example.com' }); await a.post('email/verify', { email: 'back@example.com', code: codeFor('back@example.com') });
    // Nobody has a session here. An unknown address looks the same as a known one and sends nothing.
    const fresh = new Browser(), before = lines.length;
    assert.deepEqual(await fresh.post('email/signin', { email: 'nobody@example.com' }), { ok: true });
    assert.equal(lines.length, before, 'no code for an unknown address');
    await assert.rejects(fresh.post('email/signin', { email: 'nope' }), /bad_email/);
    await assert.rejects(fresh.post('email/signin/verify', { email: 'back@example.com', code: '000000' }), /bad_code/);
    await fresh.post('email/signin', { email: 'Back@Example.com' });
    await assert.rejects(fresh.post('email/signin/verify', { email: 'back@example.com', code: '000000' }), /bad_code/);
    await fresh.post('email/signin/verify', { email: 'back@example.com', code: codeFor('back@example.com') });
    assert.equal((await fresh.rpc('my_profile')).wallet, (await a.rpc('my_profile')).wallet);
    // A code sent to link an address to a new hero cannot sign anyone in.
    const g = await Browser.open(); await g.post('email/start', { email: 'new@example.com' });
    await assert.rejects(new Browser().post('email/signin/verify', { email: 'new@example.com', code: codeFor('new@example.com') }), /bad_code/);
    // Leaving: a hero with an address may go; one without must say so.
    await fresh.post('logout');
    await assert.rejects(fresh.rpc('my_profile'), /no_auth|session/);
    await assert.rejects(g.post('logout'), /save_first/);
    await g.post('logout', { force: true });
    await assert.rejects(g.rpc('my_profile'));
  } finally { console.log = log; }
});

test('a new player can come in with only the 18+ confirmation; a saved passport counts too', async () => {
  const a = await Browser.open();
  assert.equal((await a.rpc('my_profile')).adult, false);
  assert.equal((await a.rpc('confirm_adult')).adult, true);
  assert.equal((await a.rpc('my_profile')).age, null);
  const b = await Browser.open();
  await assert.rejects(b.rpc('save_passport', { age: 17, city: 'Київ', trait: 'soul' }), /bad_passport_age/);
  assert.equal((await b.rpc('save_passport', { age: 30, city: 'Київ', trait: 'soul' })).adult, true);
  await assert.rejects(new Browser().rpc('confirm_adult'), /no_auth/);
});

test('the Christmas switch is public to read, admin-only to change, and halls are told', async () => {
  const player = await Browser.open(), game = await player.enter('Theme test');
  assert.deepEqual(await new Browser().get('theme'), { christmas: false });
  await assert.rejects(player.rpc('admin_theme_set', { christmas: true }), /not_found|not_admin/);
  const admin = new Browser();
  await admin.post('admin/pin', { pin: 'AB12' });
  assert.deepEqual(await admin.rpc('admin_theme_set', { christmas: true }), { christmas: true });
  await game.wait((message) => message.t === 'theme');
  assert.deepEqual(await new Browser().get('theme'), { christmas: true });
  await assert.rejects(admin.rpc('admin_theme_set', { christmas: null }), /bad_theme|invalid|error/i);
  assert.deepEqual(await admin.rpc('admin_theme_set', { christmas: false }), { christmas: false });
});

test('the admin changes the password and the door code; the old ones stop working, other admin sessions are closed', async () => {
  const admin = new Browser(), other = new Browser();
  await admin.post('admin/login', { password: 'test-only' });
  await other.post('admin/pin', { pin: 'AB12' });
  await assert.rejects(new Browser().post('admin/codes', { current: 'test-only', password: 'long-enough-1' }), /not_admin/);
  await assert.rejects(admin.post('admin/codes', { current: 'wrong', password: 'long-enough-1' }), /bad_password/);
  await assert.rejects(admin.post('admin/codes', { current: 'test-only', password: 'short' }), /weak_password/);
  await assert.rejects(admin.post('admin/codes', { current: 'test-only', pin: '12AB' }), /bad_pin_format/);
  await assert.rejects(admin.post('admin/codes', { current: 'test-only' }), /nothing_to_change/);
  await admin.post('admin/codes', { current: 'test-only', password: 'new-password-2026', pin: 'zz99' });
  assert.equal((await admin.post('admin/me')).admin, true);
  assert.equal((await other.post('admin/me')).admin, false);
  await assert.rejects(new Browser().post('admin/login', { password: 'test-only' }), /bad_password/);
  await assert.rejects(new Browser().post('admin/pin', { pin: 'AB12' }), /bad_pin/);
  await new Browser().post('admin/login', { password: 'new-password-2026' });
  await new Browser().post('admin/pin', { pin: 'ZZ99' });
  // Put the originals back so the other tests of this file still sign in.
  await db.query('delete from public.admin_codes');
});

test('winter-event clothes can be bought only while the Christmas theme is on', async () => {
  const a = await Browser.open(), admin = new Browser();
  await admin.post('admin/pin', { pin: 'AB12' });
  await assert.rejects(a.rpc('buy_wear', { item: 'extra:santa-hat' }), /no_item/);
  await admin.rpc('admin_theme_set', { christmas: true });
  assert.ok((await a.rpc('buy_wear', { item: 'extra:santa-hat' })).owned.includes('extra:santa-hat'));
  await admin.rpc('admin_theme_set', { christmas: false });
});

test('telegram bot: bid lifecycle, player card, VIP, block, gift, search and every menu screen', async () => {
  const sent: { method: string; body: Any }[] = [];
  const fake = createServer((q, r) => { const parts: Buffer[] = []; q.on('data', (c: Buffer) => parts.push(c)); q.on('end', () => { sent.push({ method: String(q.url).split('/').pop()!, body: JSON.parse(Buffer.concat(parts).toString() || '{}') }); r.setHeader('content-type', 'application/json'); r.end('{"ok":true,"result":true}'); }); });
  await new Promise<void>((ok) => fake.listen(0, '127.0.0.1', ok));
  const api = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`, texts = () => sent.filter((m) => m.method === 'sendMessage').map((m) => String(m.body.text));
  const bot = createBot(db, { token: 'T', chat: '42', api, online: () => 7, poll: false });
  const say = (chat: number, text: string) => bot.handle({ update_id: 1, message: { text, chat: { id: chat } } });
  const a = await Browser.open(); const jpg = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(500, 1)]);
  const { id: image } = await a.post('ads/image', jpg);
  const bid = (await a.rpc('place_bid', { slot: 3, title: 'Тест', subtitle: '', link_url: null, image, contact: 'a@b.co', amount: 900000 }))[0].id as string;
  await bot.handle({ update_id: 4, callback_query: { id: 'c', data: `bid:${bid}:approved`, message: { chat: { id: 42 }, message_id: 1 } } });
  // The bid card moves on to the next step, up to the end of the lifecycle.
  const tap = (data: string) => bot.handle({ update_id: 6, callback_query: { id: 'x', data, message: { chat: { id: 42 }, message_id: 9 } } });
  const toast = () => String(sent.filter((m) => m.method === 'answerCallbackQuery').at(-1)!.body.text);
  const keysOf = () => JSON.stringify(sent.filter((m) => m.method === 'editMessageText').at(-1)!.body.reply_markup);
  assert.match(keysOf(), new RegExp(`bid:${bid}:paid`));
  await tap(`bid:${bid}:paid`); assert.equal(toast(), 'Оплату підтверджено');
  await tap(`bid:${bid}:ended`); assert.equal(toast(), 'Завершено'); assert.doesNotMatch(keysOf(), /bid:/);
  // A player card with quick actions: VIP, block, a gift, and search by name.
  await a.rpc('my_profile');
  const uid = String((await db.query(`select user_id from public.profiles order by created_at desc limit 1`)).rows[0].user_id), wallet = async () => Number((await db.query('select wallet from public.profiles where user_id = $1', [uid])).rows[0].wallet);
  const before = await wallet();
  await tap(`p:${uid}`); assert.match(String(sent.filter((m) => m.method === 'sendMessage').at(-1)!.body.text), /👤/);
  await tap(`vip:${uid}:1`); assert.equal(toast(), 'Тепер VIP 💎'); assert.equal((await db.query('select vip from public.profiles where user_id = $1', [uid])).rows[0].vip, true);
  await tap(`blk:${uid}:1`); assert.equal(toast(), 'Заблоковано'); assert.equal((await db.query('select blocked from public.profiles where user_id = $1', [uid])).rows[0].blocked, true);
  await tap(`blk:${uid}:0`); assert.equal(toast(), 'Розблоковано');
  await tap(`w:${uid}:100`); assert.equal(await wallet(), before + 100);
  await tap(`vip:${uid}:0`); assert.equal(toast(), 'VIP знято');
  for (const screen of ['stats', 'ads', 'new', 'visits', 'vip', 'blocked', 'src', 'act', 'menu']) { sent.length = 0; await tap(`m:${screen}`); assert.ok(sent.some((m) => m.method === 'editMessageText' || m.method === 'sendMessage'), screen); }
  sent.length = 0; await say(42, '/find'); assert.match(texts()[0], /дві літери/);
  await say(42, 'Боto'); await say(42, '/menu'); assert.ok(sent.length >= 2);
  bot.close(); fake.close();
});

test('one hero plays on one device: a second device is refused until it takes control', async () => {
  const phone = await Browser.open();
  assert.equal((await phone.post('elsewhere')).elsewhere, false);
  const first = await phone.enter('Один');
  const laptop = new Browser(); laptop.cookie = phone.cookie;
  assert.equal((await laptop.post('elsewhere')).elsewhere, true);
  const refuse = async (hello: object) => {
    const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie: laptop.cookie } });
    await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
    const closed = new Promise<number>((ok) => ws.once('close', (code) => ok(code)));
    ws.send(JSON.stringify(hello));
    return { ws, closed };
  };
  assert.equal(await (await refuse({ a: { name: 'Два' } })).closed, 4006);
  const firstClosed = new Promise<number>((ok) => first.ws.once('close', (code) => ok(code)));
  const taken = await refuse({ a: { name: 'Два' }, take: true });
  assert.equal(await firstClosed, 4002);
  taken.ws.close(); await taken.closed;
});
