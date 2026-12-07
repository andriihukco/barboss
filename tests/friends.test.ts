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

async function player(nick: string) {
  let cookie = '';
  const post = async (path: string, data: object = {}): Promise<Any> => {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(data) });
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    const j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j;
  };
  const rpc = (fn: string, args = {}) => post(`rpc/${fn}`, args);
  await post('session'); const id = (await rpc('my_profile')).user_id as string;
  await rpc('set_nick', { nick });
  const enter = async () => {
    const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } }), got: Any[] = [];
    ws.on('message', (d) => got.push(JSON.parse(String(d)))); await new Promise((ok) => ws.once('open', ok));
    ws.send(JSON.stringify({ a: {} }));
    const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 300; i++) { const m = got.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } throw new Error('nothing came'); };
    return { ws, got, wait, me: (await wait((m) => m.t === 'hall')).me as string };
  };
  return { id, post, rpc, enter };
}

test('a friend request is asked in the bar, accepted from the phone, and shows who is online', async () => {
  const a = await player('Druh_A'), b = await player('Druh_B');
  const A = await a.enter(), B = await b.enter();
  await A.wait((m) => m.t === 'in' && m.id === B.me);
  // Before: strangers.
  assert.equal((await a.post('profile/card', { target: B.me })).friend, 'none');
  await assert.rejects(a.rpc('friend_ask', { target: 'nobody' }), /gone/);
  assert.equal((await a.rpc('friend_ask', { target: B.me })).state, 'out');
  // B's phone hears it at once; the card says a request is waiting.
  assert.equal((await B.wait((m) => m.t === 'friend')).from, 'Druh_A');
  assert.equal((await b.post('profile/card', { target: A.me })).friend, 'in');
  // Asking twice changes nothing.
  assert.equal((await a.rpc('friend_ask', { target: B.me })).state, 'out');
  const incoming = await b.rpc('my_friends');
  assert.deepEqual(incoming.map((f: Any) => [f.nick, f.state, f.online]), [['Druh_A', 'in', false]]);
  // Requests never show where somebody is; friends do.
  const list = await b.rpc('friend_answer', { other: a.id, yes: true });
  assert.deepEqual(list.map((f: Any) => [f.nick, f.state, f.online, f.here]), [['Druh_A', 'yes', true, true]]);
  assert.equal((await A.wait((m) => m.t === 'friend' && m.state === 'yes')).from, 'Druh_B');
  assert.equal((await a.post('profile/card', { target: B.me })).friend, 'yes');
  // Either side ends it.
  assert.deepEqual(await a.rpc('friend_remove', { other: b.id }), []);
  assert.deepEqual(await b.rpc('my_friends'), []);
  A.ws.close(); B.ws.close();
});

test('a refused request stays quiet, and nobody can befriend themselves or answer with a made-up id', async () => {
  const a = await player('Nastyrlyvyi'), b = await player('Spokiina');
  const A = await a.enter(), B = await b.enter();
  await A.wait((m) => m.t === 'in' && m.id === B.me);
  await a.rpc('friend_ask', { target: B.me });
  assert.deepEqual(await b.rpc('friend_answer', { other: a.id, yes: false }), []);
  // The asker still sees the request as sent; asking again sends nothing new to B.
  const before = B.got.filter((m) => m.t === 'friend').length;
  assert.equal((await a.rpc('friend_ask', { target: B.me })).state, 'out');
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(B.got.filter((m) => m.t === 'friend').length, before);
  assert.equal((await b.post('profile/card', { target: A.me })).friend, 'none');
  // B can still change their mind by asking back.
  assert.equal((await b.rpc('friend_ask', { target: A.me })).state, 'yes');
  await assert.rejects(a.rpc('friend_answer', { other: 'x', yes: true }), /friend_gone/);
  await assert.rejects(a.rpc('friend_answer', { other: b.id, yes: true }), /friend_gone/);
  await assert.rejects(a.rpc('friend_ask', { target: A.me }), /gone|friend_self/);
  A.ws.close(); B.ws.close();
});
