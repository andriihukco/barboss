import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { reviewProblem } from '../src/game/guestbook';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r));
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
  await post('session'); await post('rpc/my_profile'); await post('rpc/set_nick', { nick });
  return (fn: string, args = {}) => post(`rpc/${fn}`, args);
}
const old = () => db.query(`update profiles set created_at = now() - interval '1 hour'`);

test('notes are checked for length, links and rude words', () => {
  assert.equal(reviewProblem(''), null);
  assert.equal(reviewProblem('Гарне місце, смачні вишні'), null);
  assert.equal(reviewProblem('x'.repeat(141)), 'bad_review');
  assert.equal(reviewProblem('пишіть на t.me/promo'), 'review_link');
  assert.equal(reviewProblem('https://spam.example'), 'review_link');
  assert.equal(reviewProblem(7), 'bad_review');
});

test('the guest book keeps one entry per player, averages the ratings and hides nothing it should show', async () => {
  const a = await player('Оксана1'), b = await player('Левко01');
  assert.deepEqual(await a('guest_reviews'), { count: 0, avg: 0, entries: [], mine: null });
  await assert.rejects(a('leave_review', { scale: 'star', rating: 5, note: '' }), /review_new/, 'a new account waits');
  await old();
  await assert.rejects(a('leave_review', { scale: 'banana', rating: 5, note: '' }), /bad_review/);
  await assert.rejects(a('leave_review', { scale: 'star', rating: 6, note: '' }), /bad_review/);
  await assert.rejects(a('leave_review', { scale: 'star', rating: 5, note: 'x'.repeat(141) }), /bad_review/);
  await assert.rejects(a('leave_review', { scale: 'star', rating: 5, note: 'дивіться www.spam.ua' }), /review_link/);

  let book = await a('leave_review', { scale: 'cherry', rating: 5, note: '  Три вишні  ' });
  assert.equal(book.count, 1); assert.deepEqual(book.mine, { scale: 'cherry', rating: 5, note: 'Три вишні' });
  book = await b('leave_review', { scale: 'glass', rating: 2, note: '' });
  assert.deepEqual([book.count, book.avg], [2, 3.5]);
  book = await a('leave_review', { scale: 'lime', rating: 4, note: '' });
  assert.deepEqual([book.count, book.avg, book.mine.scale], [2, 3, 'lime'], 'a second review replaces the first');
  assert.deepEqual(book.entries.map((e: Any) => [e.nick, e.me]).sort(), [['Левко01', false], ['Оксана1', true]]);

  await db.query(`update profiles set blocked = true where nick = 'Левко01'`);
  assert.equal((await a('guest_reviews')).count, 1, 'a blocked player is not shown');
  book = await a('withdraw_review');
  assert.deepEqual([book.count, book.mine], [0, null]);
});
