import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { classify } from '../server/source';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb('');
  app = createApp(db, { adminPassword: 'test-only', limits: false });
  server = createServer((q, r) => void app.http(q, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

class Browser {
  cookie = '';
  async post(path: string, data: unknown = {}, headers: Record<string, string> = {}): Promise<Any> {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie: this.cookie, ...headers }, body: JSON.stringify(data) }), set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j;
  }
  rpc(fn: string, args = {}) { return this.post(`rpc/${fn}`, args); }
}

test('the source of a visitor is told from the referrer, a tag, or the app', () => {
  const c = (x: object) => classify(x, 'www.barboss.bar');
  assert.equal(c({ ref: 'https://l.instagram.com/?u=x' }).source, 'instagram');
  assert.equal(c({ ref: 'https://www.threads.net/@x' }).source, 'threads');
  assert.equal(c({ ref: 'https://www.google.com.ua/' }).source, 'google');
  assert.equal(c({ ref: 'https://t.me/x' }).source, 'telegram');
  assert.equal(c({ ref: 'https://some.blog/post?secret=1' }).detail, 'some.blog', 'only the host is kept');
  assert.equal(c({ path: '/i/abcd1234', ref: 'https://t.me/x' }).source, 'invite', 'an invite link beats the referrer');
  assert.deepEqual(c({ query: '?utm_source=Instagram&utm_campaign=Winter' }), { source: 'instagram', detail: 'instagram/winter' });
  assert.equal(c({ ref: 'https://www.barboss.bar/' }).source, 'direct', 'our own pages are not a source');
  assert.equal(c({ agent: 'Mozilla/5.0 Instagram 300.0' }).source, 'instagram');
  assert.equal(c({ agent: 'Mozilla/5.0 Barcelona 300.0 Instagram' }).source, 'threads');
  assert.equal(c({}).source, 'direct');
});

test('admin sets a balance and VIP, sees the whole player and where they came from', async () => {
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const guest = new Browser(); await guest.post('session', { ref: 'https://l.instagram.com/', path: '/', query: '' }); await guest.rpc('my_profile');
  const row = ((await admin.rpc('admin_people', { search: '', kind: 'all', page: 0 })).rows as Any[]).find((r) => !r.is_admin)!;
  assert.equal(row.source, 'instagram'); assert.equal(row.vip, false);

  assert.equal(await admin.rpc('admin_set_wallet', { id: row.id, wallet: 777 }), 777);
  await assert.rejects(() => admin.rpc('admin_set_wallet', { id: row.id, wallet: -5 }), /bad_wallet/);
  assert.equal((await guest.rpc('my_profile')).wallet, 777);
  await admin.rpc('admin_set_vip', { id: row.id, vip: true });
  assert.equal((await guest.rpc('my_profile')).vip, true);
  assert.equal(((await admin.rpc('admin_people', { search: '', kind: 'vip', page: 0 })).rows as Any[]).length, 1);
  await assert.rejects(() => guest.rpc('admin_set_vip', { id: row.id, vip: false }), /not_admin/);

  await db.query('insert into public.play_sessions (user_id, seconds) values ($1, 600), ($1, 200)', [row.id]);
  const d = await admin.rpc('admin_player', { id: row.id });
  assert.equal(d.profile.vip, true); assert.equal(d.source, 'instagram'); assert.equal(d.source_detail, 'l.instagram.com');
  assert.equal(d.play.sessions, 2); assert.equal(d.play.avg, 400); assert.equal(d.play.longest, 600); assert.equal(d.play.total, 800);
  assert.ok(d.money.recent.some((t: Any) => t.kind === 'admin_set_wallet' && t.balance === 777), 'the balance change is in the statement');
  assert.equal(d.profile.tg_id, undefined);

  const sources = await admin.rpc('admin_sources') as Any[];
  assert.equal(sources.find((s) => s.source === 'instagram').players, 1);
  assert.equal(await admin.rpc('admin_people_bulk', { ids: [row.id], action: 'unvip' }), 1);
  assert.equal((await guest.rpc('my_profile')).vip, false);
});

test('a friend invited by a link counts as an invite', async () => {
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const host = new Browser(); await host.post('session'); await host.rpc('my_profile');
  const { code } = await host.rpc('my_invite');
  const friend = new Browser(); await friend.post('session', { path: `/i/${code}` }); await friend.rpc('my_profile'); await friend.rpc('claim_invite', { code });
  const rows = (await admin.rpc('admin_people', { search: '', kind: 'all', page: 0 })).rows as Any[];
  assert.ok(rows.some((r) => r.source === 'invite'));
});

test('the admin gives any short name; profiles by name carry stats; the guest list and aura rules work', async () => {
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const a = new Browser(); await a.post('session'); const id = (await a.rpc('my_profile')).user_id as string;
  const b = new Browser(); await b.post('session'); const other = (await b.rpc('my_profile')).user_id as string;
  await assert.rejects(() => a.rpc('set_nick', { nick: 'A' }), /nick_form/, 'a player cannot pick a one-letter name');
  assert.equal(await admin.rpc('admin_set_nick', { id, nick: ' A ' }), 'A');
  await assert.rejects(() => admin.rpc('admin_set_nick', { id: other, nick: 'a' }), /nick_taken/, 'names stay unique whatever the case');
  await assert.rejects(() => admin.rpc('admin_set_nick', { id: other, nick: '' }), /bad_nick/);
  await assert.rejects(() => a.rpc('admin_set_nick', { id, nick: 'M' }), /not_admin/);
  assert.equal((await a.rpc('my_profile')).nick, 'A');

  await db.query(`insert into public.visits (user_id, ip_hash, device, kind, first) values ($1, 'x', 'Mac', 'desktop', true)`, [id]);
  await db.query(`insert into public.activity (user_id, kind) values ($1, 'floor_upper'), ($1, 'match_played')`, [id]);
  await admin.rpc('admin_set_nick', { id: other, nick: 'J' });
  const card = await b.post('profile/card', { nick: 'a' });
  assert.equal(card.nick, 'A'); assert.equal(card.me, false);
  assert.equal(card.stats.visits, 1); assert.equal(card.stats.acts.floor_upper, 1); assert.equal(card.stats.wallet, undefined, 'no money on a public card');
  await assert.rejects(() => b.post('profile/card', { nick: 'nobody-here' }), /profile_unavailable/);
  const guests = (await db.query('select public.recent_guests() r')).rows[0].r as Any[];
  assert.ok(guests.some((g) => g.nick === 'A' && g.day));

  // A rule with a daily cap, and aura never below zero.
  const ev = async (kind: string, delta: number, cap: number) => (await db.query('select public.aura_event($1, $2, $3, $4) r', [id, kind, delta, cap])).rows[0].r as Any;
  const start = (await a.rpc('my_profile')).aura as number;
  assert.equal((await ev('t_plus', 2, 1)).delta, 2);
  assert.equal((await ev('t_plus', 2, 1)).delta, 0, 'past the cap nothing changes');
  assert.equal((await ev('t_minus', -1000, 5)).aura, 0);
  assert.equal((await ev('t_minus', -1, 5)).delta, 0, 'nothing to take below zero');
  assert.ok(start >= 0);
});
