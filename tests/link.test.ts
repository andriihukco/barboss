import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { HALL_SIZE, HALL_TARGET, Halls, type Member } from '../server/halls';
import { ANSWER, closed, OPENING, Pulse, QUIET } from '../src/net/link';

const member = (id: string, send: (t: string) => void = () => undefined): Member => ({ card: { nick: null, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send, budget: 12, at: Date.now() });
const fill = (h: Halls, n: number, from = 0) => Array.from({ length: n }, (_, i) => { const m = member(`p${from + i}`); h.join(m); return m; });

test('only a decision of the server ends the visit; every other close is tried again', () => {
  for (const code of [1000, 1001, 1006, 1011, 1012, 4000]) assert.equal(closed(code), 'retry', String(code));
  assert.deepEqual([4001, 4002, 4003, 4005, 4006].map(closed), ['expired', 'taken', 'blocked', 'reset', 'elsewhere']);
});

/** Looks every 100 ms, as the page does, and says when the answer changed. */
const watch = (p: Pulse, from: number, to: number) => { for (let t = from; t <= to; t += 100) { const s = p.look(t); if (s !== 'ok') return { s, t }; } return null; };

test('a silent line is asked once, and is dead when nothing answers', () => {
  const p = new Pulse(); p.open(0); p.hear(0);
  const ask = watch(p, 100, 60_000)!; assert.equal(ask.s, 'ask'); assert.ok(ask.t > QUIET && ask.t <= QUIET + 200);
  const dead = watch(p, ask.t + 100, 60_000)!; assert.equal(dead.s, 'dead'); assert.ok(dead.t - ask.t <= ANSWER + 200);
});

test('an answer keeps the line, sleep is not silence, and a connection that never opens is given up', () => {
  const p = new Pulse(); p.open(0); p.hear(0);
  const ask = watch(p, 100, 60_000)!; p.hear(ask.t + 50);
  assert.equal(watch(p, ask.t + 100, ask.t + QUIET), null);
  // The laptop slept for an hour right after a question: it asks again instead of giving up.
  const q = new Pulse(); q.open(0); q.hear(0); const t = watch(q, 100, 60_000)!.t;
  assert.equal(q.look(t + 3_600_000), 'ask');
  const o = new Pulse(); o.open(1); const d = watch(o, 100, 60_000)!; assert.equal(d.s, 'dead'); assert.ok(d.t > OPENING);
  const n = new Pulse(); n.open(1e6); n.hear(1e6); assert.equal(n.look(1e6 + 100), 'ok'); n.doubt(); assert.equal(n.look(1e6 + 200), 'ask', 'the browser said the network is gone');
});

test('a player who dropped out goes back to their own hall, even past the target', () => {
  const h = new Halls(), [a] = fill(h, HALL_TARGET); fill(h, 3, 100);
  h.leave(a); h.join(member('late2')); // hall 2 is emptier, so the place in hall 1 stays free
  assert.equal(h.back('p0', undefined), 1);
  assert.equal(h.back('p0', 2), 1, 'the server remembers better than the browser');
  assert.equal(h.back('p0', undefined, Date.now() + 121_000), undefined, 'two minutes later it is a new visit');
});

test('a full or closed hall is not waited for', () => {
  const h = new Halls(), [a] = fill(h, 1); h.leave(a);
  assert.equal(h.back('p0', undefined), undefined, 'nobody is there any more');
  h.join(a); for (let i = 0; i < HALL_SIZE - 1; i++) h.join(member(`f${i}`), { hall: 1 });
  h.leave(a); h.join(member('in'), { hall: 1 });
  assert.equal(h.back('p0', undefined), undefined, 'the place was taken');
});

test('the browser names its hall only in the first minute after a restart, and only a public one', () => {
  const h = new Halls(), now = Date.now();
  assert.equal(h.back('x', 3, now), 3);
  for (const bad of [0, -1, 1.5, '3', 501, 100000, 200001, null, undefined, NaN]) assert.equal(h.back('x', bad, now), undefined, String(bad));
  assert.equal(h.back('x', 3, now + 61_000), undefined);
});

let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { adminPassword: 'test-only', adminPin: 'ab12', limits: false });
  server = createServer((q, r) => void app.http(q, r)); server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

test('over a real socket: the heartbeat answers, a database fault is not a block, and the hall is kept', async () => {
  const r = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}' }), cookie = r.headers.get('set-cookie')!.split(';')[0];
  const enter = (hello: object) => {
    const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } }), got: { t: string; hall?: number }[] = [];
    ws.on('open', () => ws.send(JSON.stringify(hello))); ws.on('message', (d) => got.push(JSON.parse(String(d))));
    const code = new Promise<number>((ok) => ws.once('close', ok));
    const wait = async (t: string) => { for (let i = 0; i < 300; i++) { const m = got.find((x) => x.t === t); if (m) return m; await new Promise((ok) => setTimeout(ok, 10)); } throw new Error(`no ${t}`); };
    return { ws, code, wait };
  };
  const call = db.call.bind(db);
  db.call = (async (...a: Parameters<Db['call']>) => { if (a[1] === 'my_profile') throw new Error('connection terminated'); return call(...a); }) as Db['call'];
  try { assert.equal(closed(await enter({ a: {} }).code), 'retry'); } finally { db.call = call; }
  const one = enter({ a: {}, hall: 7 }); assert.equal((await one.wait('hall')).hall, 7);
  one.ws.send('{"t":"hb"}'); await one.wait('hb');
  // Its own stale socket is still open: the hero comes back to the same hall.
  const two = enter({ a: {}, take: true }); assert.equal((await two.wait('hall')).hall, 7); assert.equal(await one.code, 4002);
  two.ws.close(); await two.code;
});
