import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { SHOP } from '../src/game/content';
import { CIGCASE_BASE, MAX_LEVEL, UPGRADABLE, sanitizeGear, upgradePrice } from '../src/game/upgrades';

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
  const enter = async (a: object) => {
    const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } }), got: Any[] = [];
    ws.on('message', (d) => got.push(JSON.parse(String(d)))); await new Promise((ok) => ws.once('open', ok));
    ws.send(JSON.stringify({ a }));
    const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 300; i++) { const m = got.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 10)); } throw new Error('nothing came'); };
    return { ws, got, wait, me: (await wait((m) => m.t === 'hall')).me as string };
  };
  const rich = (wallet: number) => db.query('update profiles set wallet = $2 where user_id = $1', [id, wallet]);
  return { id, rpc, enter, rich };
}

test('every upgradable thing costs in the database what the button says', async () => {
  const a = await player('maister');
  await a.rich(100000);
  for (const item of UPGRADABLE) {
    const price = item === 'cigcase' ? CIGCASE_BASE : SHOP.find((s) => s.id === item)!.price;
    if (item !== 'cigcase') await a.rpc('buy_item', { item });
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const before = (await a.rpc('my_profile')).wallet as number, after = await a.rpc('upgrade_gear', { item, level });
      assert.deepEqual([before - after.wallet, after.gear[item]], [upgradePrice(price, level), level], `${item} ${level}`);
    }
  }
});

test('a level is bought once, in order, with the thing in the pocket and money for it', async () => {
  const a = await player('pokupets');
  await a.rich(100);
  await assert.rejects(a.rpc('upgrade_gear', { item: 'vape', level: 1 }), /no_device/);
  await assert.rejects(a.rpc('upgrade_gear', { item: 'snack', level: 1 }), /no_item/);
  await assert.rejects(a.rpc('upgrade_gear', { item: 'cigcase', level: 2 }), /have_it/, 'no skipping');
  await assert.rejects(a.rpc('upgrade_gear', { item: 'cigcase', level: 0 }), /have_it/);
  assert.equal((await a.rpc('upgrade_gear', { item: 'cigcase', level: 1 })).wallet, 40);
  await assert.rejects(a.rpc('upgrade_gear', { item: 'cigcase', level: 1 }), /have_it/, 'a second press buys nothing');
  await assert.rejects(a.rpc('upgrade_gear', { item: 'cigcase', level: 2 }), /no_money/);
  assert.equal((await a.rpc('my_profile')).wallet, 40);
});

test('others see the level the server knows, whatever the browser claims', async () => {
  const a = await player('kurets'), b = await player('susid'), claim = { gear: { vape: 3, heater: 3 } };
  const B = await b.enter({}), A = await a.enter(claim), seen = await B.wait((m) => m.t === 'in' && m.id === A.me);
  assert.equal(seen.a.gear, undefined);
  assert.equal((await a.rpc('save_appearance', { look: claim })).appearance.gear, undefined);
  await a.rich(5000); await a.rpc('buy_item', { item: 'vape' }); await a.rpc('upgrade_gear', { item: 'vape', level: 1 });
  assert.deepEqual((await B.wait((m) => m.t === 'look' && m.id === A.me && m.a.gear)).a.gear, { vape: 1 });
  A.ws.close(); B.ws.close();
});

test('levels from outside are checked one by one', () => {
  assert.deepEqual(sanitizeGear({ vape: 2, heater: 9, lighter: '1', crown: 1 }), { vape: 2 });
  assert.equal(sanitizeGear({}), undefined);
  assert.equal(sanitizeGear('vape'), undefined);
});

test('the raid workbench: scrap is added by the server side only, levels cost what the table says, in order', async () => {
  const { BENCH_COST, BENCH_ITEMS } = await import('../src/game/raid/bench');
  const a = await player('verstat');
  assert.deepEqual(await a.rpc('my_raid'), { scrap: 0, gear: {} });
  await assert.rejects(a.rpc('raid_upgrade', { item: 'pistol', level: 1 }), /no_scrap/);
  await assert.rejects(a.rpc('raid_bank_add', { scrap: 500 }), /not_found/, 'the browser cannot add scrap');
  await assert.rejects(db.call({ uid: a.id }, 'raid_bank_add', { scrap: 0 }), /bad_scrap/);
  assert.equal(await db.call({ uid: a.id }, 'raid_bank_add', { scrap: 500 }), 500);
  assert.equal(await db.call({ uid: a.id }, 'raid_bank_add', { scrap: 500 }), 1000);
  let left = 1000;
  for (const item of BENCH_ITEMS) for (let level = 1; level <= 3; level++) {
    const r = await a.rpc('raid_upgrade', { item, level }); left -= BENCH_COST[item][level - 1];
    assert.deepEqual([r.scrap, r.gear[item]], [left, level], `${item} ${level}`);
  }
  await assert.rejects(a.rpc('raid_upgrade', { item: 'pistol', level: 3 }), /have_it/);
  await assert.rejects(a.rpc('raid_upgrade', { item: 'hack', level: 1 }), /no_item/);
});

test('the raid role: only the game server sets it, only the four roles are kept, and null clears it', async () => {
  const a = await player('roleplayer');
  await assert.rejects(a.rpc('set_raid_role', { role: 'singer' }), /not_found/, 'the browser cannot set it');
  assert.equal(await db.call({ uid: a.id }, 'my_raid_role', {}), null);
  assert.equal(await db.call({ uid: a.id }, 'set_raid_role', { role: 'card' }), 'card');
  assert.equal(await db.call({ uid: a.id }, 'my_raid_role', {}), 'card');
  await assert.rejects(db.call({ uid: a.id }, 'set_raid_role', { role: 'wizard' }), /bad_role/);
  assert.equal(await db.call({ uid: a.id }, 'set_raid_role', { role: null }), null);
  assert.equal(await db.call({ uid: a.id }, 'my_raid_role', {}), null);
});
