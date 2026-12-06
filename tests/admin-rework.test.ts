import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { DEFAULT_GROWTH, composePlan, sanitizeGrowth } from '../src/game/growth';
import { BASE, applyPlan, checkPlan, sanitizePlan } from '../src/game/layout';
import { EMPTY_PLAN } from '../src/game/plan-types';
import { randomPlan } from '../src/game/randomize';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb('');
  app = createApp(db, { adminPassword: 'test-only', adminPin: 'ab12', limits: false });
  server = createServer((q, r) => void app.http(q, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

class Browser {
  cookie = '';
  async post(path: string, data: unknown = {}): Promise<Any> {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie: this.cookie }, body: JSON.stringify(data) }), set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j;
  }
  async get(path: string): Promise<Any> { const r = await fetch(`http://${base}/api/${path}`, { headers: { cookie: this.cookie } }), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; }
  rpc(fn: string, args = {}) { return this.post(`rpc/${fn}`, args); }
  static async open(nick?: string) { const b = new Browser(); await b.post('session'); await b.rpc('my_profile'); if (nick) await b.rpc('set_nick', { nick }); return b; }
}

/** Seeded random numbers, so a failing random plan can be reproduced. */
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

test('random plans are valid, walkable and different', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 6; seed++) {
    const plan = randomPlan(seeded(seed));
    assert.deepEqual(sanitizePlan(plan), plan, 'the server would accept it');
    applyPlan(plan); assert.equal(checkPlan().problems.length, 0, `seed ${seed} leaves every seat reachable`); applyPlan(EMPTY_PLAN);
    seen.add(JSON.stringify(plan));
  }
  assert.ok(seen.size > 1, 'not always the same hall');
});

test('rooms take their part of the plan chosen for them, and closed rooms are empty', () => {
  const a = randomPlan(seeded(11)), b = randomPlan(seeded(12)), plans = [a, b, ...Array(8).fill(EMPTY_PLAN)];
  const mixed = composePlan(plans, { enabled: false, rooms: [{ room: 'hall', at: 0, plan: 0 }, { room: 'games', at: 25, plan: 1 }, { room: 'lounge', at: 75, plan: 0 }] }, 0);
  const group = (id: string) => BASE.find((x) => x.id === id)?.group;
  for (const id of Object.keys(mixed.moved)) assert.ok(group(id) !== 'games' || id in b.moved, 'games furniture comes from plan 2');
  const closed = composePlan(plans, { ...DEFAULT_GROWTH, enabled: true }, 10);
  for (const x of BASE.filter((i) => i.group === 'games' && !i.locked)) assert.ok(closed.removed.includes(x.id), 'games room is empty below 25 players');
  assert.ok(BASE.filter((i) => i.group === 'hall' && !i.locked).every((i) => !closed.removed.includes(i.id) || a.removed.includes(i.id)), 'the hall is always open');
  assert.throws(() => sanitizeGrowth({ enabled: true, rooms: [{ room: 'hall', at: 0, plan: 10 }] }), /bad_growth/);
});

test('roles, people and stats', async () => {
  const admin = new Browser(); await admin.post('admin/pin', { pin: 'AB12' });
  const p = await Browser.open('RoleTester');
  await assert.rejects(p.rpc('admin_stats'), /not_admin/);
  const found = (await admin.rpc('admin_people', { search: '', kind: 'all', page: 0 })).rows[0];
  assert.equal(found.is_admin, false); await Browser.open('GuestOne');
  await admin.rpc('admin_set_role', { id: found.id, admin: true });
  assert.equal((await p.rpc('admin_stats')).players >= 2, true, 'the player now opens the panel from their own session');
  assert.equal((await p.post('admin/me')).admin, true);
  assert.equal((await admin.rpc('admin_people', { search: '', kind: 'admin', page: 0 })).total, 1);
  assert.ok((await admin.rpc('admin_people', { search: '', kind: 'guest', page: 0 })).total >= 2, 'nobody has an e-mail yet');
  assert.equal((await admin.rpc('admin_people', { search: '', kind: 'registered', page: 0 })).total, 0);
  await admin.rpc('admin_set_role', { id: found.id, admin: false });
  await assert.rejects(p.rpc('admin_stats'), /not_admin/);
  await assert.rejects(admin.rpc('admin_set_role', { id: '00000000-0000-0000-0000-000000000000', admin: true }), /no_player/);
  const stats = await admin.rpc('admin_stats');
  assert.equal(stats.days.length, 14); assert.ok(stats.new_today >= 2 && stats.visits_week >= 0);
});

test('plan library: save, refuse a blocked plan, open rooms as players grow', async () => {
  const admin = new Browser(); await admin.post('admin/pin', { pin: 'AB12' });
  const got = await admin.rpc('admin_plans_get');
  assert.equal(got.plans.length, 10); assert.equal(got.growth.enabled, false);
  const plan = randomPlan(seeded(5));
  const saved = await admin.rpc('admin_plan_save', { slot: 3, name: 'Весна', config: plan });
  assert.equal(saved.name, 'Весна'); assert.deepEqual(saved.config, plan);
  const wall = Array.from({ length: 9 }, (_, i) => ({ id: `nw${i}`, model: 'grand-piano', x: 4.3 + (i - 4) * 1.4, z: 3.9, yaw: 0 }));
  await assert.rejects(admin.rpc('admin_plan_save', { slot: 4, name: 'x', config: { ...EMPTY_PLAN, added: wall } }), /blocked_plan/);
  await assert.rejects(admin.rpc('admin_plan_save', { slot: 11, name: 'x', config: EMPTY_PLAN }), /bad_plan/);
  const open = await new Browser().get('plan');
  await admin.rpc('admin_growth_set', { enabled: true, rooms: [{ room: 'hall', at: 0, plan: 3 }, { room: 'games', at: 1000, plan: 0 }, { room: 'lounge', at: 1000, plan: 0 }] });
  const shut = await new Browser().get('plan');
  assert.ok(shut.removed.length > open.removed.length, 'rooms that are not open yet are empty');
  await assert.rejects(admin.rpc('admin_growth_set', { enabled: true, rooms: [{ room: 'hall', at: 0, plan: 99 }] }), /bad_growth/);
  await admin.rpc('admin_growth_set', { enabled: false, rooms: [{ room: 'hall', at: 0, plan: 0 }, { room: 'games', at: 25, plan: 0 }, { room: 'lounge', at: 75, plan: 0 }] });
  assert.deepEqual((await new Browser().get('plan')).removed, [], 'growth off and every room on plan 1: the original hall');
});

test('the admin sees what guests did: cocktails, cigarettes, songs', async () => {
  const admin = new Browser(); await admin.post('admin/pin', { pin: 'AB12' });
  const before = (await admin.rpc('admin_activity')).kinds;
  const p = await Browser.open('Barfly');
  await p.rpc('buy_item', { item: 'try-vyshni' }); await p.rpc('buy_item', { item: 'cigs-step' }); await p.rpc('use_item', { stock: 'cigarettes' });
  await new Promise((ok) => setTimeout(ok, 200));
  const a = await admin.rpc('admin_activity'), gain = (k: string, t: 'all' | 'today') => (a.kinds[k]?.[t] ?? 0) - (before[k]?.[t] ?? 0);
  assert.equal(gain('cocktail', 'all'), 1); assert.equal(gain('cocktail', 'today'), 1); assert.equal(gain('cigarette', 'all'), 1); assert.equal(gain('purchase', 'all'), 1);
  assert.ok(typeof a.guests_all === 'number' && typeof a.guests_today === 'number');
  await assert.rejects(p.rpc('admin_activity'), /not_admin/);
  assert.ok(Array.isArray((await admin.rpc('admin_overview')).online), 'who is in the bar now');
});
