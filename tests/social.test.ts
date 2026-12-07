import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r)); server.on('upgrade', (q, s, h) => { app.upgrade(q, s, h); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function player(nick?: string) {
  let cookie = '';
  const post = async (path: string, data: object = {}): Promise<Any> => {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(data) });
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    const j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j;
  };
  const rpc = (fn: string, args = {}) => post(`rpc/${fn}`, args);
  await post('session'); const id = (await rpc('my_profile')).user_id as string;
  if (nick) await rpc('set_nick', { nick });
  const enter = async (a: object) => {
    const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } }), got: Any[] = [];
    ws.on('message', (d) => got.push(JSON.parse(String(d)))); await new Promise((ok) => ws.once('open', ok));
    ws.send(JSON.stringify({ a }));
    const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 300; i++) { const m = got.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } throw new Error('nothing came'); };
    return { ws, got, wait, me: (await wait((m) => m.t === 'hall')).me as string };
  };
  return { id, post, rpc, enter };
}
const old = () => db.query(`update profiles set created_at = now() - interval '1 hour'`);

test('a nickname belongs to one player', async () => {
  const a = await player(), b = await player();
  assert.equal((await a.rpc('set_nick', { nick: 'Vyshnia' })).nick, 'Vyshnia');
  await assert.rejects(b.rpc('set_nick', { nick: 'vyshnia' }), /nick_taken/);
  await assert.rejects(b.rpc('set_nick', { nick: 'suka_77' }), /nick_rude/);
  await assert.rejects(b.rpc('set_nick', { nick: 'два слова' }), /nick_form/);
  // Cyrillic works, and "Тарас" and "тарас" are one name.
  assert.equal((await a.rpc('set_nick', { nick: 'Vyshnia' })).nick, 'Vyshnia');
  const c = await player(), d = await player();
  assert.equal((await c.rpc('set_nick', { nick: 'ВеселийБорщ' })).nick, 'ВеселийБорщ');
  await assert.rejects(d.rpc('set_nick', { nick: 'веселийборщ' }), /nick_taken/);
  await assert.rejects(d.rpc('set_nick', { nick: 'ВЕСЕЛИЙБОРЩ' }), /nick_taken/);
  assert.equal((await d.rpc('set_nick', { nick: 'Їжак_77' })).nick, 'Їжак_77');
  assert.equal((await a.rpc('set_nick', { nick: 'VYSHNIA' })).nick, 'VYSHNIA');
  await assert.rejects(a.rpc('set_nick', { nick: 'Another' }), /nick_wait/);
});

test('clothes must be bought, and the browser cannot pretend', async () => {
  const a = await player('modnytsia'), b = await player('hliadach'), look = { gender: 'female', outfit: 'power-suit-f', extra: 'crown', name: 'Admin', aura: 999 };
  const B = await b.enter({}), A = await a.enter(look), seen = await B.wait((m) => m.t === 'in' && m.id === A.me);
  assert.deepEqual([seen.a.outfit, seen.a.extra, seen.a.name, seen.a.aura], ['suburban-mom', '', 'modnytsia', 0]);
  assert.equal((await a.rpc('save_appearance', { look })).appearance.outfit, 'suburban-mom');
  const p = await a.rpc('buy_wear', { item: 'outfit:power-suit-f', price: 1 });
  assert.equal(p.wallet, 550); assert.deepEqual(p.owned, ['outfit:power-suit-f']);
  assert.equal((await a.rpc('buy_wear', { item: 'outfit:power-suit-f' })).wallet, 550);
  await db.query('update profiles set wallet = 50 where user_id = $1', [a.id]);
  await assert.rejects(a.rpc('buy_wear', { item: 'hat:jazz-elder' }), /no_money/); await assert.rejects(a.rpc('buy_wear', { item: 'constructor' }), /no_item/);
  await db.query('update profiles set wallet = 5000 where user_id = $1', [a.id]);
  await assert.rejects(a.rpc('buy_wear', { item: 'extra:crown' }), /low_aura/);
  assert.equal((await a.rpc('save_appearance', { look })).appearance.outfit, 'power-suit-f');
  A.ws.send(JSON.stringify({ t: 'look', a: look }));
  assert.equal((await B.wait((m) => m.t === 'look' && m.a.outfit === 'power-suit-f')).a.extra, '');
  A.ws.close(); B.ws.close();
});

test('microphone and speakers: the hall hears every change, and a newcomer sees the current state', async () => {
  const [a, b] = await Promise.all(['Mikhail', 'Nastia'].map((n) => player(n)));
  const A = await a.enter({}), B = await b.enter({});
  A.ws.send(JSON.stringify({ t: 'av', mic: true, ear: false }));
  const seen = await B.wait((m) => m.t === 'av' && m.id === A.me);
  assert.deepEqual([seen.mic, seen.ear], [true, false]);
  A.ws.send(JSON.stringify({ t: 'av', mic: 'yes', ear: 0 }));
  assert.deepEqual([(await B.wait((m) => m.t === 'av' && m.mic === false)).ear], [true], 'only a real true counts for the mic, only a real false turns the speakers off');
  const c = await (await player('Olena')).enter({}), hall = await c.wait((m) => m.t === 'hall');
  assert.deepEqual(hall.others.find((o: { id: string }) => o.id === A.me).av, { mic: false, ear: true });
  A.ws.close(); B.ws.close(); c.ws.close();
});

test('aura: +1 to people nearby, with limits', async () => {
  const [a, b, c, d, e] = await Promise.all(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echoo'].map((n) => player(n)));
  const B = await b.enter({}), C = await c.enter({}), D = await d.enter({}), E = await e.enter({});
  await assert.rejects(a.rpc('give_aura', { target: B.me }), /gone/); // not in the hall
  const A = await a.enter({});
  await assert.rejects(a.rpc('give_aura', { target: B.me }), /aura_new/);
  await old();
  // The first visit of the day already gave some aura (src/game/ranks.ts): a gift adds one to whatever is there.
  const had = (await b.rpc('my_profile')).aura, now = had + 1;
  assert.equal((await a.rpc('give_aura', { target: B.me })).aura, now);
  assert.equal((await B.wait((m) => m.t === 'aura' && m.aura === now)).delta, 1);
  assert.equal((await C.wait((m) => m.t === 'look' && m.id === B.me && m.a.aura === now)).a.aura, now);
  await assert.rejects(a.rpc('give_aura', { target: B.me }), /aura_again/);
  await assert.rejects(a.rpc('give_aura', { target: A.me }), /aura_self/);
  await assert.rejects(a.rpc('give_aura', { target: b.id }), /gone/); // a player id is not a figure
  await a.rpc('give_aura', { target: C.me }); await a.rpc('give_aura', { target: D.me });
  await assert.rejects(a.rpc('give_aura', { target: E.me }), /aura_limit/);
  for (const x of [A, B, C, D, E]) x.ws.close();
});

test('voice introductions reach one person only', async () => {
  const a = await player('Mykola'), b = await player('Halyna'), c = await player('Petro');
  const A = await a.enter({}), B = await b.enter({}), C = await c.enter({}), sdp = 'v=0'.padEnd(5000, 'x');
  A.ws.send(JSON.stringify({ t: 'v', to: B.me, kind: 'offer', dir: 'out', sdp, from: C.me }));
  const m = await B.wait((x) => x.t === 'v'); assert.equal(m.from, A.me); assert.equal(m.sdp.length, 5000);
  assert.ok(!C.got.some((x) => x.t === 'v')); assert.ok(Array.isArray(await a.post('voice')));
  await assert.rejects((async () => { const r = await fetch(`http://${base}/api/voice`, { method: 'POST' }); if (!r.ok) throw new Error(String(r.status)); })(), /401/);
  for (const x of [A, B, C]) x.ws.close();
});

test('the server remembers where a player stood when they left, and gives it back', async () => {
  const a = await player(), look = { name: 'Тарас' };
  const e = await a.enter(look);
  e.ws.send(JSON.stringify({ t: 's', x: 3.5, z: 7.25, tx: 3.5, tz: 7.25, yaw: 1.5, pose: 'idle', h: 0, floor: 'ground' }));
  await new Promise((r) => setTimeout(r, 100));
  e.ws.close();
  let spot: Any = null;
  for (let i = 0; i < 100 && !spot; i++) { await new Promise((r) => setTimeout(r, 20)); spot = (await a.rpc('my_profile')).last_spot; }
  assert.deepEqual(spot, { x: 3.5, z: 7.25, yaw: 1.5 });
  // Upstairs is not remembered: the next visit starts in the street, not in a room that may be closed.
  const b = await a.enter(look);
  b.ws.send(JSON.stringify({ t: 's', x: 1, z: 1, tx: 1, tz: 1, yaw: 0, pose: 'idle', h: 0, floor: 'upper' }));
  await new Promise((r) => setTimeout(r, 100));
  b.ws.close(); await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual((await a.rpc('my_profile')).last_spot, { x: 3.5, z: 7.25, yaw: 1.5 });
});

test('Cloudflare relay: credentials are asked for once, kept, and a failure falls back to STUN', async () => {
  const { iceServers, forgetTurn } = await import('../server/social');
  forgetTurn();
  let calls = 0, ok = true;
  const fake = async (url: string, init: { headers: Record<string, string>; body: string }) => {
    calls++; assert.match(url, /\/turn\/keys\/KEY\/credentials\/generate-ice-servers$/); assert.equal(init.headers.authorization, 'Bearer SECRET'); assert.equal(JSON.parse(init.body).ttl, 43200);
    return { ok, status: ok ? 201 : 500, json: async () => ({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }, { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }, { urls: ['http://evil.example'], username: 'x', credential: 'y' }] }) };
  };
  const env = { CF_TURN_KEY_ID: 'KEY', CF_TURN_API_TOKEN: 'SECRET' }, t0 = 1_000_000;
  const first = await iceServers(env, fake, t0) as { urls: unknown; username?: string }[];
  assert.ok(first.some((s) => s.username === 'u'), 'a relay with credentials'); assert.ok(!JSON.stringify(first).includes('evil'), 'odd addresses are dropped');
  await iceServers(env, fake, t0 + 3600_000); assert.equal(calls, 1, 'kept for hours');
  await iceServers(env, fake, t0 + 7 * 3600_000); assert.equal(calls, 2, 'renewed after six hours');
  forgetTurn(); ok = false;
  assert.deepEqual(await iceServers(env, fake, t0), [{ urls: 'stun:stun.l.google.com:19302' }], 'Cloudflare down: STUN only');
  forgetTurn(); assert.deepEqual(await iceServers({}, fake), [{ urls: 'stun:stun.l.google.com:19302' }]);
});
