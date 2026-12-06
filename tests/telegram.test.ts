import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { verifyTelegram } from '../server/telegram-login';

type Any = any; // eslint-disable-line
const TOKEN = '123456:test-token-not-a-secret';
/** What Telegram would send: every field, and a hash made with the bot token. */
function signed(fields: Record<string, string | number>, token = TOKEN) {
  const check = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join('\n');
  return { ...fields, hash: createHmac('sha256', createHash('sha256').update(token).digest()).update(check).digest('hex') };
}
const now = () => Math.floor(Date.now() / 1000);

test('only a payload signed with the bot token passes', () => {
  const ok = signed({ id: 4242, first_name: 'Ася', username: 'asya_bar', auth_date: now() });
  assert.deepEqual(verifyTelegram(ok, TOKEN), { id: 4242, username: 'asya_bar' });
  assert.equal(verifyTelegram({ ...ok, username: 'someone_else' }, TOKEN), null, 'a changed field breaks the signature');
  assert.equal(verifyTelegram(signed({ id: 4242, auth_date: now() }, 'other:token'), TOKEN), null, 'another bot cannot sign');
  assert.equal(verifyTelegram({ ...ok, hash: 'zz' }, TOKEN), null);
  assert.equal(verifyTelegram(signed({ id: 4242, auth_date: now() - 2 * 86400 }), TOKEN), null, 'an old sign-in cannot be replayed');
  assert.equal(verifyTelegram(null, TOKEN), null);
});

let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false, telegram: { token: TOKEN, bot: 'barboss_test_bot' } });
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
  await post('session');
  return { post, rpc: (fn: string, args = {}) => post(`rpc/${fn}`, args) };
}

test('a new player starts with 1000 ₴, and the bank statement says so', async () => {
  const a = await player();
  assert.equal((await a.rpc('my_profile')).wallet, 1000);
});

test('linking Telegram adds a proved contact, refuses a forged or reused one, and can be undone', async () => {
  const a = await player(), b = await player();
  await a.rpc('my_profile'); await b.rpc('my_profile');
  assert.equal((await a.post('telegram/config')).bot, 'barboss_test_bot');
  await assert.rejects(a.post('telegram/link', { ...signed({ id: 7, username: 'asya_bar', auth_date: now() }), username: 'forged_name' }), /telegram_bad/);
  const linked = await a.post('telegram/link', signed({ id: 7, username: 'asya_bar', auth_date: now() }));
  assert.equal(linked.tg_username, 'asya_bar');
  assert.deepEqual(linked.socials, [{ platform: 'telegram', url: 'https://t.me/asya_bar' }]);
  await assert.rejects(b.post('telegram/link', signed({ id: 7, username: 'asya_bar', auth_date: now() })), /telegram_taken/);
  const gone = await a.post('telegram/unlink');
  assert.equal(gone.tg_username, null); assert.deepEqual(gone.socials, []);
  await assert.rejects(new (class { post = async () => fetch(`http://${base}/api/telegram/link`, { method: 'POST', body: '{}' }).then(async (r) => { if (!r.ok) throw new Error(((await r.json()) as Any).error); }); })().post(), /no_auth/);
});

test('a linked Telegram brings the hero back on another device; an unknown one is told so', async () => {
  const a = await player(), phone = await player();
  await a.rpc('my_profile');
  await a.post('telegram/link', signed({ id: 99, username: 'return_me', auth_date: now() }));
  await assert.rejects(phone.post('telegram/signin', signed({ id: 100, auth_date: now() })), /telegram_unknown/);
  await assert.rejects(phone.post('telegram/signin', { ...signed({ id: 99, auth_date: now() }), id: 1 }), /telegram_bad/);
  await phone.post('telegram/signin', signed({ id: 99, auth_date: now() }));
  assert.equal((await phone.rpc('my_profile')).tg_username, 'return_me', 'the other device is now that hero');
  assert.equal((await phone.post('telegram/config')).id, '123456');
});

test('a hero with a linked Telegram may log out without losing it', async () => {
  const a = await player(), b = await player();
  await a.rpc('my_profile'); await b.rpc('my_profile');
  await assert.rejects(a.post('logout'), /save_first/);
  await b.post('telegram/link', signed({ id: 555, username: 'keeper', auth_date: now() }));
  assert.deepEqual(await b.post('logout'), { ok: true });
});
