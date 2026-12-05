import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { OUTFITS } from '../src/models/look';
import { WEAR, freeFirst, has } from '../src/game/wear';
import { normalizePassport, passportReady } from '../src/models/profile';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function player() {
  let cookie = '';
  const post = async (path: string, data: object = {}): Promise<Any> => {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(data) });
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    const j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j;
  };
  const free = async (n: string): Promise<Any> => (await fetch(`http://${base}/api/nick-free?n=${encodeURIComponent(n)}`, { headers: { cookie } })).json();
  await post('session');
  return { rpc: (fn: string, args = {}) => post(`rpc/${fn}`, args), free };
}

test('the nickname check says free, taken, or why not', async () => {
  const a = await player(), b = await player();
  await a.rpc('my_profile'); await b.rpc('my_profile');
  assert.deepEqual(await b.free('ВеселаВишня'), { free: true, why: null });
  await a.rpc('set_nick', { nick: 'ВеселаВишня' });
  assert.deepEqual(await b.free('веселавишня'), { free: false, why: 'nick_taken' });
  assert.deepEqual(await a.free('ВеселаВишня'), { free: true, why: null }, 'your own name is free for you');
  assert.equal((await b.free('ab')).why, 'nick_form');
});

test('a passport is checked by the database, and a new profile still owes the welcome', async () => {
  const p = await player(), first = await p.rpc('my_profile');
  assert.equal(first.welcomed, false);
  await assert.rejects(p.rpc('save_passport', { age: 17, city: 'Київ', trait: 'soul' }), /bad_passport_age/);
  await assert.rejects(p.rpc('save_passport', { age: 30, city: '<b>', trait: 'soul' }), /bad_passport_city/);
  await assert.rejects(p.rpc('save_passport', { age: 30, city: 'Київ', trait: 'god' }), /bad_passport_trait/);
  const saved = await p.rpc('save_passport', { age: 30, city: 'Івано-Франківськ', trait: 'joker' });
  assert.deepEqual([saved.age, saved.city, saved.trait], [30, 'Івано-Франківськ', 'joker']);
  assert.equal((await p.rpc('finish_welcome')).welcomed, true);
});

test('paid things come last in every list, and a passport must be whole', () => {
  const list = freeFirst('outfit', OUTFITS.male, []), paid = list.map(([id]) => !has([], `outfit:${id}`));
  assert.ok(paid.indexOf(true) > 0 && !paid.slice(paid.indexOf(true)).includes(false), 'free first, then paid');
  const prices = list.filter(([id]) => WEAR[`outfit:${id}`]).map(([id]) => WEAR[`outfit:${id}`].price);
  assert.deepEqual(prices, [...prices].sort((x, y) => x - y));
  assert.equal(passportReady({ age: 18, city: 'Львів', trait: 'boss' }), true);
  assert.equal(passportReady({ age: 17, city: 'Львів', trait: 'boss' }), false);
  assert.equal(passportReady({ age: 30, city: '', trait: 'boss' }), false);
  assert.deepEqual(normalizePassport({ age: 'x', city: '<script>', trait: 'nope' }), { age: null, city: '', trait: '' });
});
