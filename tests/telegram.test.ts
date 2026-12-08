import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';

type Any = any; // eslint-disable-line
const TOKEN = '123456:test-token-not-a-secret';

let app: App, db: Db, server: Server, base = '', fake: Server, sent: { method: string; body: Any }[] = [], upd = 1;
before(async () => {
  // A stand-in for api.telegram.org: it records what the bot says and answers ok.
  fake = createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; sent.push({ method: q.url!.split('/').pop()!, body: JSON.parse(b || '{}') }); r.end(JSON.stringify({ ok: true, result: true })); });
  await new Promise<void>((ok) => fake.listen(0, '127.0.0.1', ok));
  db = await openDb(''); app = createApp(db, { limits: false, telegram: { token: TOKEN, bot: 'barboss_test_bot', poll: false, api: `http://127.0.0.1:${(fake.address() as AddressInfo).port}` } });
  server = createServer((q, r) => void app.http(q, r));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); fake.close(); await db.close(); });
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
/** The player presses Start in the chat that the link opened. */
const press = (code: string, from: { id: number; username?: string }) => app.telegram!.handle({ update_id: upd++, message: { text: `/start ${code}`, chat: { id: from.id }, from } });
const tap = (data: string, from: number) => app.telegram!.handle({ update_id: upd++, callback_query: { id: 'cb', data, from: { id: from }, message: { chat: { id: from }, message_id: 1 } } });
const lastText = () => [...sent].reverse().find((s) => s.method === 'sendMessage')?.body.text as string;

test('a new player starts with 1000 ₴, and the bank statement says so', async () => {
  const a = await player();
  assert.equal((await a.rpc('my_profile')).wallet, 1000);
});

test('linking: the link opens the bot, Start links the hero, the page sees it once, and it can be undone', async () => {
  const a = await player(), b = await player();
  await a.rpc('my_profile'); await b.rpc('my_profile');
  assert.equal((await a.post('telegram/config')).bot, 'barboss_test_bot');
  const t = await a.post('telegram/start', { kind: 'link' });
  assert.match(t.url, /^https:\/\/t\.me\/barboss_test_bot\?start=[\w-]{24}$/);
  assert.deepEqual(await a.post('telegram/check', { code: t.code, poll: t.poll }), { state: 'wait' });
  assert.deepEqual(await a.post('telegram/check', { code: t.code, poll: 'guess' }), { state: 'expired' }, 'only the page that asked can read it');
  await press(t.code, { id: 7, username: 'asya_bar' });
  assert.match(lastText(), /підключено/);
  const done = await a.post('telegram/check', { code: t.code, poll: t.poll });
  assert.equal(done.state, 'done'); assert.equal(done.profile.tg_username, 'asya_bar');
  assert.deepEqual(done.profile.socials, [{ platform: 'telegram', url: 'https://t.me/asya_bar' }]);
  assert.deepEqual(await a.post('telegram/check', { code: t.code, poll: t.poll }), { state: 'expired' }, 'read once');
  await press(t.code, { id: 8 }); assert.match(lastText(), /застаріло/, 'a used code cannot link another account');

  const t2 = await b.post('telegram/start', { kind: 'link' });
  await press(t2.code, { id: 7, username: 'asya_bar' });
  assert.deepEqual(await b.post('telegram/check', { code: t2.code, poll: t2.poll }), { state: 'error', error: 'telegram_taken' });
  const gone = await a.post('telegram/unlink');
  assert.equal(gone.tg_username, null); assert.deepEqual(gone.socials, []);
  await assert.rejects(fetch(`http://${base}/api/telegram/start`, { method: 'POST', body: '{"kind":"link"}' }).then(async (r) => { if (!r.ok) throw new Error(((await r.json()) as Any).error); }), /no_auth/);
});

test('an account without a username and a profile with full contacts are still linked', async () => {
  const a = await player();
  const me = await a.rpc('my_profile');
  const four = JSON.stringify(['a', 'b', 'c', 'd'].map((n) => ({ platform: 'instagram', url: `https://instagram.com/${n}` })));
  await db.query('update public.profiles set socials = $2::jsonb where user_id = $1', [me.user_id, four]);
  const t = await a.post('telegram/start', { kind: 'link' });
  await press(t.code, { id: 31 });
  const done = await a.post('telegram/check', { code: t.code, poll: t.poll });
  assert.equal(done.state, 'done'); assert.equal(Number(done.profile.tg_id), 31); assert.equal(done.profile.tg_username, null);
  assert.equal(done.profile.socials.length, 4, 'contacts stay as they were');
});

test('signing in: Start, then "this is me" brings the hero to the new device; "no" and unknown accounts do not', async () => {
  const a = await player(), phone = await player();
  await a.rpc('my_profile');
  const l = await a.post('telegram/start', { kind: 'link' }); await press(l.code, { id: 99, username: 'return_me' }); await a.post('telegram/check', { code: l.code, poll: l.poll });

  const unknown = await phone.post('telegram/start', { kind: 'signin' });
  await press(unknown.code, { id: 100 });
  assert.deepEqual(await phone.post('telegram/check', { code: unknown.code, poll: unknown.poll }), { state: 'error', error: 'telegram_unknown' });

  const no = await phone.post('telegram/start', { kind: 'signin' });
  await press(no.code, { id: 99 });
  assert.deepEqual(await phone.post('telegram/check', { code: no.code, poll: no.poll }), { state: 'wait' }, 'waits for the button');
  await tap(`no:${no.code}`, 99);
  assert.deepEqual(await phone.post('telegram/check', { code: no.code, poll: no.poll }), { state: 'error', error: 'telegram_denied' });

  const yes = await phone.post('telegram/start', { kind: 'signin' });
  await press(yes.code, { id: 99 });
  await tap(`in:${yes.code}`, 12345); // somebody else's tap does nothing
  assert.deepEqual(await phone.post('telegram/check', { code: yes.code, poll: yes.poll }), { state: 'wait' });
  await tap(`in:${yes.code}`, 99);
  assert.deepEqual(await phone.post('telegram/check', { code: yes.code, poll: yes.poll }), { state: 'done', switched: true });
  assert.equal((await phone.rpc('my_profile')).tg_username, 'return_me', 'the other device is now that hero');
});

test('a hero with a linked Telegram may log out without losing it', async () => {
  const a = await player(), b = await player();
  await a.rpc('my_profile'); await b.rpc('my_profile');
  await assert.rejects(a.post('logout'), /save_first/);
  const t = await b.post('telegram/start', { kind: 'link' }); await press(t.code, { id: 555, username: 'keeper' });
  assert.deepEqual(await b.post('logout'), { ok: true });
});
