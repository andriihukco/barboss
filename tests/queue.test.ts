import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { Halls, type Member } from '../server/halls';
import { Playlist, SingLine, type Song } from '../server/songs';
import { CAROLS, carolLength } from '../src/game/carols';
import { ASK_SECONDS, SONG_LIMIT, SONG_PRICE, TURN_SECONDS } from '../src/game/queue';

type Any = any; // eslint-disable-line
const S = 1000;
const song = (id: number, uid: string): Song => ({ id, uid, by: uid, hit: id, title: `t${id}`, artist: 'x', apple: 1 });

test('with no paid song the machine plays a random track of our own library, never the same one twice running', () => {
  const p = new Playlist(() => 0.5);
  assert.ok(p.tick(0));
  assert.equal(p.now!.track.src, 'own');
  const first = p.now!.track.key;
  assert.equal(p.tick(10 * S), false, 'the track is still playing');
  p.tick(p.now!.end);
  assert.notEqual(p.now!.track.key, first);
});

test('a paid song cuts in at once over the filler, and the next paid one follows it', () => {
  const p = new Playlist(); p.tick(0);
  p.add(song(1, 'a'), 5 * S); p.add(song(2, 'b'), 6 * S);
  assert.equal(p.now!.track.key, 'paid-1');
  assert.deepEqual(p.queue.map((s) => s.id), [2]);
  p.tick(5 * S + 31 * S);
  assert.equal(p.now!.track.key, 'paid-2');
  p.tick(p.now!.end);
  assert.equal(p.now!.track.src, 'own', 'back to the library when nothing is paid');
});

test('fair shares: a second song of one player waits behind the first songs of everybody else', () => {
  const p = new Playlist(); p.add(song(1, 'a'), 0);
  p.add(song(2, 'a'), 1); p.add(song(3, 'b'), 2); p.add(song(4, 'c'), 3);
  assert.deepEqual(p.queue.map((s) => s.id), [3, 4, 2]);
  assert.equal(p.count('a'), 2, 'the one playing counts too');
  assert.equal(p.view(3, 'b').mine, 1);
  assert.deepEqual(p.view(3, 'b').queue.map((s) => s.mine), [true, false, false]);
});

test('the karaoke line: the first takes the microphone, the others wait, and the turn ends after three minutes', () => {
  const l = new SingLine();
  assert.ok(l.join('a', 'A', 0)); assert.ok(l.join('b', 'B', 1)); assert.ok(l.join('c', 'C', 2));
  assert.equal(l.join('b', 'B', 3), false, 'one place per player');
  assert.equal(l.singer!.id, 'a'); assert.deepEqual(l.line.map((p) => p.id), ['b', 'c']);
  assert.equal(l.tick(TURN_SECONDS * S - 1), false);
  assert.ok(l.tick(TURN_SECONDS * S));
  assert.equal(l.singer, null); assert.equal(l.asking!.id, 'b', 'the next one is asked, not given the microphone');
  assert.equal(l.view(TURN_SECONDS * S, 'b').you, 'asking');
  assert.equal(l.confirm('c', 0), false, 'only the one who is asked can say yes');
  assert.ok(l.confirm('b', TURN_SECONDS * S + 5 * S));
  assert.equal(l.singer!.id, 'b');
});

test('every place holds one song, and the one asked has ten seconds to start', () => {
  const l = new SingLine(); assert.equal(ASK_SECONDS, 10);
  l.join('a', 'A', 0, 'S1 — X'); l.join('b', 'B', 0, 'S2 — Y');
  assert.equal(l.view(0, 'x').singer!.song, 'S1 — X'); assert.equal(l.view(0, 'x').line[0].song, 'S2 — Y');
  l.leave('a', 5 * S);
  assert.equal(l.view(5 * S, 'b').asking!.left, ASK_SECONDS); assert.equal(l.view(5 * S, 'b').asking!.song, 'S2 — Y');
  assert.ok(l.confirm('b', 8 * S)); assert.equal(l.singer!.song, 'S2 — Y');
});

test('somebody who does not answer loses their place; leaving hands the microphone on', () => {
  const l = new SingLine(); l.join('a', 'A', 0); l.join('b', 'B', 0); l.join('c', 'C', 0);
  l.leave('a', 10 * S);
  assert.equal(l.asking!.id, 'b');
  assert.ok(l.tick(10 * S + ASK_SECONDS * S));
  assert.equal(l.asking!.id, 'c'); assert.equal(l.has('b'), false);
  l.leave('c', 40 * S);
  assert.deepEqual([l.singer, l.asking, l.line], [null, null, []]);
});

const member = (id: string, got: unknown[]): Member => ({ card: { nick: id.toUpperCase(), aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: (t) => got.push(JSON.parse(t)), budget: 12, at: Date.now() });
const of = (got: unknown[], t: string): Any[] => (got as { t: string }[]).filter((m) => m.t === t);
const url = 'https://audio-ssl.itunes.apple.com/x.m4a';
const sing = (h: Halls, m: Member, on: boolean) => h.receive(m, JSON.stringify({ t: 'k', on, title: 'S', artist: 'B', url, off: 0, sec: 30 }));
const q = (h: Halls, m: Member, d: string) => h.receive(m, JSON.stringify({ t: 'q', do: d }));

test('in a hall only the singer whose turn it is reaches the others, and the turn ending silences them', () => {
  const h = new Halls(), a: unknown[] = [], b: unknown[] = [], A = member('a', a), B = member('b', b);
  h.join(A); h.join(B);
  sing(h, A, true);
  assert.equal(of(b, 'k').length, 0, 'not in the line, so not heard');
  const t0 = Date.now();
  q(h, A, 'join'); q(h, B, 'join');
  assert.equal(of(a, 'q').at(-1).you, 'singing'); assert.equal(of(b, 'q').at(-1).you, 'line'); assert.equal(of(b, 'q').at(-1).place, 1);
  sing(h, B, true); assert.equal(of(a, 'k').length, 0, 'B waits for their turn');
  sing(h, A, true); assert.equal(of(b, 'k').length, 1);
  h.tick(t0 + TURN_SECONDS * S + 100);
  assert.equal(of(b, 'k').at(-1).on, false, 'the song stops for everybody');
  assert.equal(of(b, 'q').at(-1).you, 'asking');
  q(h, B, 'confirm'); assert.equal(of(b, 'q').at(-1).you, 'singing');
  sing(h, B, true); assert.equal(of(a, 'k').at(-1).on, true);
});

test('a song with a count-in reaches the others as "starts in N seconds" (a negative age), and late arrivals get the same', () => {
  const h = new Halls(), a: unknown[] = [], b: unknown[] = [], A = member('a', a), B = member('b', b);
  h.join(A); h.join(B); q(h, A, 'join');
  h.receive(A, JSON.stringify({ t: 'k', on: true, title: 'S', artist: 'B', url, off: 0, sec: 30, lead: 3 }));
  const k = of(b, 'k').at(-1); assert.ok(k.ago < -2 && k.ago > -3.5, `ago was ${k.ago}`);
  const c: unknown[] = []; h.join(member('c', c));
  assert.ok(of(c, 'k').at(-1).ago < 0, 'somebody who comes in during the count-in waits for it too');
});

test('a newcomer is told what is playing and who is in the line', () => {
  const h = new Halls(), a: unknown[] = [], b: unknown[] = []; h.join(member('a', a));
  h.join(member('b', b));
  assert.equal(of(b, 'j').length, 1); assert.ok(of(b, 'j')[0].now); assert.equal(of(b, 'q').length, 1);
});

test('songs still waiting when the last person leaves are refunded', () => {
  const h = new Halls(), a: unknown[] = [], A = member('a', a), back: [string, number][] = [];
  h.refund = (u, s) => back.push([u, s]);
  h.join(A); h.reserve('a'); h.enqueue('a', { id: 1, hit: 1, title: 't', artist: 'x', apple: 1 }); h.reserve('a'); h.enqueue('a', { id: 2, hit: 2, title: 't', artist: 'x', apple: 1 });
  h.leave(A);
  assert.deepEqual(back, [['a', 2]], 'the first one was already playing, the second never got its turn');
});

let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb('');
  app = createApp(db, { limits: false });
  server = createServer((q2, r) => void app.http(q2, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
  server.on('upgrade', (q2, s, hd) => { if (!app.upgrade(q2, s, hd)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

class Browser {
  cookie = ''; ws: WebSocket | null = null; got: Any[] = [];
  async rpc(fn: string, data: unknown = {}): Promise<Any> {
    const r = await fetch(`http://${base}/api/${fn === 'session' ? '' : 'rpc/'}${fn}`, { method: 'POST', headers: { cookie: this.cookie }, body: JSON.stringify(data) }), set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const j = await r.json() as Any;
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  static async open() { const b = new Browser(); await b.rpc('session'); await b.rpc('my_profile'); return b; }
  async enter() {
    this.ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie: this.cookie } });
    this.ws.on('message', (d) => this.got.push(JSON.parse(String(d))));
    await new Promise((ok, no) => { this.ws!.once('open', ok); this.ws!.once('error', no); });
    this.ws.send(JSON.stringify({ a: { name: 'x' } }));
    for (let i = 0; i < 400 && !this.got.some((m) => m.t === 'j'); i++) await new Promise((r) => setTimeout(r, 10));
  }
}

test('ordering a song takes the price from the wallet and puts the song in the hall\'s playlist', async () => {
  const b = await Browser.open(); await b.enter();
  const before = (await b.rpc('my_profile')).wallet;
  const out = await b.rpc('order_song', { hit: 1, price: 1 });
  assert.equal(out.wallet, before - SONG_PRICE, 'the price comes from the server, not from the browser');
  for (let i = 0; i < 200 && !b.got.some((m) => m.t === 'j' && m.now?.src === 'paid'); i++) await new Promise((r) => setTimeout(r, 10));
  const j = b.got.filter((m) => m.t === 'j').at(-1);
  assert.equal(j.now.src, 'paid'); assert.equal(j.now.title, 'Україна'); assert.equal(j.mine, 1);
  const statement = await b.rpc('my_transactions');
  assert.equal(statement.items[0].kind, 'order_song'); assert.equal(statement.items[0].amount, -SONG_PRICE);
  b.ws!.close();
});

test('the limit holds, a song with no hit is refused, and nothing is charged for a refusal', async () => {
  const b = await Browser.open(); await b.enter();
  const start = (await b.rpc('my_profile')).wallet;
  for (let i = 0; i < SONG_LIMIT; i++) await b.rpc('order_song', { hit: 1 + i });
  await assert.rejects(b.rpc('order_song', { hit: 5 }), /queue_full/);
  await assert.rejects(b.rpc('order_song', { hit: 4 }), /no_preview/, 'a hit with no preview cannot be sold');
  assert.equal((await b.rpc('my_profile')).wallet, start - SONG_LIMIT * SONG_PRICE);
  await assert.rejects(b.rpc('order_song', { hit: 4000 }), /song_gone/);
  await assert.rejects(b.rpc('order_song', { hit: 'x' }), /song_gone/);
  b.ws!.close();
});

test('no money, no song, and the place is given back; outside a hall nothing is sold', async () => {
  const b = await Browser.open();
  await assert.rejects(b.rpc('order_song', { hit: 1 }), /no_hall/);
  await b.enter();
  await db.query('update public.profiles set wallet = 5 where user_id = (select user_id from public.sessions where user_id is not null order by expires_at desc limit 1)');
  await assert.rejects(b.rpc('order_song', { hit: 1 }), /no_money/);
  await db.query('update public.profiles set wallet = 100');
  await b.rpc('order_song', { hit: 1 }); await b.rpc('order_song', { hit: 2 });
  assert.equal((await b.rpc('my_profile')).wallet, 60, 'the failed attempt used up no place');
  b.ws!.close();
});

test('the browser cannot call the refund', async () => {
  const b = await Browser.open();
  await assert.rejects(b.rpc('refund_song', { song: 1 }), /not_found/);
});

test('at Christmas the bar\'s own music is carols, never the same one twice running; otherwise it is the library', () => {
  const p = new Playlist(); p.xmas = () => true; p.tick(0);
  const first = p.now!.track; assert.ok(first.carol && CAROLS.some((c) => c.id === first.carol) && !first.url && first.src === 'own');
  p.tick(p.now!.end); assert.notEqual(p.now!.track.key, first.key);
  p.xmas = () => false; p.tick(p.now!.end); assert.ok(!p.now!.track.carol && p.now!.track.url);
});

test('every carol has notes, a tune of a sensible length and a number after the hits', () => {
  assert.equal(new Set(CAROLS.map((c) => c.n)).size, CAROLS.length);
  for (const c of CAROLS) { assert.ok(c.n > 100 && c.n < 200 && c.notes.length > 8 && /[а-яa-z]/i.test(c.title)); assert.ok(carolLength(c) > 4 && carolLength(c) < 90, c.id); assert.ok(c.notes.every(([m, b]) => m >= 40 && m <= 100 && b > 0)); }
});

test('a carol can be ordered like a hit, only while it is Christmas', async () => {
  const b = await Browser.open(); await b.enter();
  await assert.rejects(b.rpc('order_song', { hit: 101 }), /no_season/);
  app.halls.winter = true;
  const before = (await b.rpc('my_profile')).wallet, out = await b.rpc('order_song', { hit: 101 });
  assert.equal(out.wallet, before - SONG_PRICE);
  for (let i = 0; i < 200 && !b.got.some((m) => m.t === 'j' && m.now?.carol); i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(b.got.filter((m) => m.t === 'j').at(-1).now.carol, 'xmas-shchedryk');
  await assert.rejects(b.rpc('order_song', { hit: 150 }), /song_gone/);
  app.halls.winter = false;
  b.ws!.close();
});

test('the bar\'s own music is one live clock: an empty hall loses nothing, and a reload picks the song up where it is', () => {
  const h = new Halls(), a: Any[] = [], A = member('a', a);
  h.join(A, undefined, true); h.tick(0);
  const first = h.radio.now!; assert.ok(first, 'something plays');
  h.leave(A, true); h.tick(first.start + 5 * S);
  const b: Any[] = [], B = member('b', b); h.join(B, undefined, true);
  const seen = b.filter((m) => m.t === 'j').at(-1);
  assert.equal(seen.now.key, first.track.key, 'the same song after the hall emptied');
  assert.ok(seen.now.ago >= 0 && seen.now.start === undefined, 'told how far in it is');
  const c: Any[] = [], C = member('c', c); h.join(C, undefined, true);
  for (const [, room] of (h as Any).rooms as Map<number, Any>) assert.equal(room.play.now?.track.key, first.track.key, 'every hall hears the same song');
});
