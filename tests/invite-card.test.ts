import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

/** A PNG header with the given size, padded: enough for the checks the server makes. */
const png = (w: number, h: number, size = 2000) => { const b = Buffer.alloc(size); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };

async function player() {
  let cookie = '';
  const call = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(`http://${base}/api/${path}`, { ...init, headers: { cookie } });
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return { status: r.status, body: await r.json().catch(() => null) as Any };
  };
  await call('session', { method: 'POST', body: '{}' });
  return { rpc: async (fn: string) => (await call(`rpc/${fn}`, { method: 'POST', body: '{}' })).body, send: (data: Buffer) => call('invite-card', { method: 'POST', body: new Uint8Array(data) }), table: (code: string, data: Buffer) => call(`table-card/${code}`, { method: 'POST', body: new Uint8Array(data) }), get: (path: string) => call(path) };
}

test('a friend link shows its sender, and only a card of the right size is kept', async () => {
  const a = await player(), b = await player();
  const { code } = await a.rpc('my_invite');
  assert.match(code, /^[a-z0-9]{8}$/);
  const seen = await b.get(`invite/${code}`);
  assert.equal(seen.status, 200);
  assert.equal(seen.body.aura, 0);
  assert.equal(seen.body.joined, 0);
  assert.equal((await b.get('invite/nosuchcode')).status, 404);
  assert.equal((await a.send(png(1200, 630))).status, 200);
  assert.equal((await a.send(png(800, 600))).status, 400, 'wrong size');
  assert.equal((await a.send(Buffer.alloc(2000))).status, 400, 'not a PNG');
  const stranger = await player();
  assert.equal((await stranger.send(png(1200, 630))).status, 400, 'no link, no card');
});

test('a game link picture is kept only for a link the sender hosts', async () => {
  const a = await player();
  assert.equal((await a.table('abcdefgh', png(1200, 630))).status, 404, 'no such link');
  assert.equal(app.tableCard('abcdefgh'), null);
  assert.equal(app.tableLink('abcdefgh'), null);
});
