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
  server = createServer((q, r) => void app.http(q, r)); server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function player(nick: string) {
  const res = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}' }), cookie = res.headers.get('set-cookie')!.split(';')[0], got: Any[] = [];
  const rpc = async (fn: string, args = {}) => { const r = await fetch(`http://${base}/api/rpc/${fn}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(args) }), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; };
  await rpc('my_profile'); await rpc('set_nick', { nick });
  const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } });
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok) => ws.once('open', ok)); ws.send('{"a":{}}');
  const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 500; i++) { const k = got.findIndex(f); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`nothing came: ${f}`); };
  const me = (await wait((m) => m.t === 'hall')).me as string;
  return { rpc, ws, wait, me, got, say: (m: object) => ws.send(JSON.stringify({ t: 'p', ...m })), is: (k: string) => wait((m) => m.t === 'p' && m.is === k) };
}

test('a company table runs over the hall socket, and the browser cannot pay itself', async () => {
  const a = await player('Оксана1'), b = await player('Тарас01');
  await assert.rejects(a.rpc('claim_reward', { kind: 'durak_win' }), /no_reward/);
  a.say({ do: 'open', game: 'durak' });
  const t = (await a.is('table')).table;
  assert.equal(t.phase, 'lobby');
  assert.match(t.code, /^p[a-z0-9]{8}$/);
  assert.equal((await b.is('call')).name, 'Оксана1');
  b.say({ do: 'code', code: t.code });
  assert.equal((await b.is('table')).table.people.length, 2);
  a.say({ do: 'start' });
  const sa = await a.is('state'), sb = await b.is('state');
  assert.equal(sa.view.hand.length, 6); assert.equal(sb.view.hand.length, 6);
  assert.notDeepEqual(sa.view.hand, sb.view.hand);
  // A game for two refuses someone who sits at a table.
  a.ws.send(JSON.stringify({ t: 'g', do: 'seek', game: 'ttt' }));
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(!a.got.some((m) => m.t === 'g'), 'no game for two while at a table');
  // Leaving at once ends it without a prize.
  b.ws.close();
  const end = await a.wait((m) => m.t === 'p' && m.is === 'table' && m.table.phase === 'end');
  assert.deepEqual(end.table.result.winners, []);
  assert.equal((await a.rpc('my_profile')).wallet, 1000);
  a.ws.close();
});
