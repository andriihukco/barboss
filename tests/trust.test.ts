import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, mock, test } from 'node:test';
import { WebSocket } from 'ws';
import { clientAddress, createApp, takeFrom, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { CHAT_BURST, Halls, ORDER_MIN_AGE, SING_MIN, type Member } from '../server/halls';
import { Matches } from '../server/matches';
import { COCKTAILS } from '../src/game/content';
import { KEEPER } from '../src/game/layout';

/** The real server on a real Postgres. `limits: true` and a fake proxy in front, as in production. */
type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb('');
  // Game prizes are off in the product; these tests are about the limits on them, so they switch them on in their own database.
  await db.query('create or replace function public.prizes_on() returns boolean language sql as $$ select true $$');
  app = createApp(db, { limits: true });
  server = createServer((q, r) => void app.http(q, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
  server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

let proxied = 0;
/** One player. Every player comes from their own address, as through a proxy that sets x-real-ip. */
async function player(nick: string) {
  const ip = `10.1.${Math.floor(++proxied / 250)}.${proxied % 250}`, headers = { 'x-real-ip': ip };
  const res = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}', headers }), cookie = res.headers.get('set-cookie')!.split(';')[0], got: Any[] = [];
  const rpc = async (fn: string, args = {}) => { const r = await fetch(`http://${base}/api/rpc/${fn}`, { method: 'POST', headers: { ...headers, cookie }, body: JSON.stringify(args) }), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; };
  const profile = await rpc('my_profile'); await rpc('set_nick', { nick });
  const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie, ...headers } });
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok) => ws.once('open', ok)); ws.send('{"a":{}}');
  const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 500; i++) { const k = got.findIndex(f); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 10)); } throw new Error('nothing came'); };
  await wait((m) => m.t === 'hall');
  const uid = String((await db.query('select user_id from public.profiles where nick = $1', [nick])).rows[0].user_id);
  return { rpc, ws, wait, uid, profile, say: (m: object) => ws.send(JSON.stringify(m)), headers };
}
const wallet = async (uid: string) => Number((await db.query('select wallet from public.profiles where user_id = $1', [uid])).rows[0].wallet);
const fresh = (uid: string) => db.query(`update public.profiles set last_reward = '{}' where user_id = $1`, [uid]);

test('a browser cannot claim any reward the server judges', async () => {
  const a = await player('Claimer01');
  // Every reward the database knows, so a new game's prize is covered the day it is added.
  const kinds = (await db.query(`select kind from public.rewards where kind <> 'dishes'`)).rows.map((r) => String(r.kind));
  for (const kind of ['serve_perfect', 'karaoke', 'dice_win', 'chess_win', 'sea_win']) assert.ok(kinds.includes(kind), kind);
  for (const kind of kinds) { await fresh(a.uid); await assert.rejects(a.rpc('claim_reward', { kind }), /no_reward/, kind); }
  assert.equal(await wallet(a.uid), 1000, 'nothing was paid');
});

test('a serving is paid only against an order the server handed out, once, and judged by the server', async () => {
  const a = await player('Waiter001'), drink = COCKTAILS[0], right = { base: drink.base, mixer: drink.mixer, garnish: drink.garnish };
  a.say({ t: 'os', id: 'invented', ...right });
  assert.deepEqual([(await a.wait((m) => m.t === 'sp')).pay], [0], 'an order nobody made');
  a.say({ t: 'o', sim: 'npc1', drink: 'no-such-drink' });
  a.say({ t: 'o', sim: 'npc1', drink: drink.id });
  const { id } = await a.wait((m) => m.t === 'o');
  a.say({ t: 'os', id, ...right });
  assert.equal((await a.wait((m) => m.t === 'sp')).pay, 0, 'served the very moment it was made');
  a.say({ t: 'os', id, ...right });
  assert.equal((await a.wait((m) => m.t === 'sp')).pay, 0, 'an order is served once');
});

test('a real guest pays for a drink a real player mixed, and the wage never exceeds the price', async () => {
  const keeper = await player('Tender001'), guest = await player('Drinker01'), drink = COCKTAILS[0];
  const house = async () => { const r = (await db.query('select till, sold from public.house')).rows[0]; return [Number(r.till), Number(r.sold)]; };
  keeper.say({ t: 's', x: KEEPER.x, z: KEEPER.z, floor: 'ground' }); keeper.say({ t: 'bw', on: true });
  await keeper.wait((m) => m.t === 'bq');
  guest.say({ t: 'bo', drink: drink.id });
  const { orders } = await keeper.wait((m) => m.t === 'bq' && m.orders.length > 0), [till, sold] = await house();
  assert.equal(await wallet(guest.uid), 1000, 'nothing is charged before the drink is made');
  await new Promise((r) => setTimeout(r, ORDER_MIN_AGE + 100));
  keeper.say({ t: 'bs', id: orders[0].id, base: drink.base, mixer: drink.mixer, garnish: drink.garnish });
  const { state, pay } = await keeper.wait((m) => m.t === 'bs');
  assert.equal(state, 'ok');
  assert.ok(pay > 0 && pay <= drink.price, `wage ${pay}`);
  assert.equal(await wallet(guest.uid), 1000 - drink.price);
  assert.equal(await wallet(keeper.uid), 1000 + pay);
  assert.deepEqual(await house(), [till + drink.price - pay, sold + drink.price], 'one sale, counted once');
  await assert.rejects(keeper.rpc('claim_reward', { kind: 'tend_perfect' }), /no_reward/);
});

test('serving and karaoke are paid after the server saw the act (unit, with the clock in hand)', async () => {
  const paid: string[] = [], halls = new Halls(), got: Any[] = [], m = person('m', got);
  halls.servePay = async (uid, kind) => { paid.push(`${uid}:${kind}`); return 50; }; halls.karaokePay = async (uid) => { paid.push(`${uid}:karaoke`); return 70; };
  halls.join(m);
  const drink = COCKTAILS[1], right = { base: drink.base, mixer: drink.mixer, garnish: drink.garnish }, t0 = 1_000_000;
  halls.receive(m, JSON.stringify({ t: 'o', sim: 'npc1', drink: drink.id }), t0);
  const order = (id: string) => ({ t: 'os', id, ...right });
  const id = got.find((g) => g.t === 'o').id as string;
  halls.receive(m, JSON.stringify(order(id)), t0 + ORDER_MIN_AGE + 1);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(paid, ['m:serve_perfect']);
  assert.equal(got.filter((g) => g.t === 'sp').at(-1).pay, 50);
  halls.receive(m, JSON.stringify(order(id)), t0 + ORDER_MIN_AGE + 2);
  assert.equal(paid.length, 1, 'the same order twice pays once');
  // A wrong mix is not paid, but the order is gone.
  halls.receive(m, JSON.stringify({ t: 'o', sim: 'npc2', drink: drink.id }), t0 + 5);
  const id2 = got.filter((g) => g.t === 'o').at(-1).id as string;
  halls.receive(m, JSON.stringify({ t: 'os', id: id2, base: 'x', mixer: 'y', garnish: 'z' }), t0 + 10_000);
  assert.equal(got.filter((g) => g.t === 'sp').at(-1).pay, 0);
  // A drink that is not a cocktail: the right tap alone pays the simple rate, the other fields stay empty.
  halls.receive(m, JSON.stringify({ t: 'o', sim: 'npc3', drink: 'beer-dark' }), t0 + 11_000);
  const id3 = got.filter((g) => g.t === 'o').at(-1).id as string;
  halls.receive(m, JSON.stringify({ t: 'os', id: id3, base: 'Темне пиво', mixer: null, garnish: null }), t0 + 11_000 + ORDER_MIN_AGE + 1);
  await new Promise((r) => setImmediate(r));
  assert.equal(paid.at(-1), 'm:serve_ok');
  // Karaoke: nothing without a song heard in the hall, nothing when the browser does not say it went well, and one pay for a turn.
  let clock = t0 + 20_000;
  const turn = (heardFor: number, ok: boolean, song = true) => {
    const q = (msg: object, at: number) => halls.receive(m, JSON.stringify({ t: 'q', ...msg }), at);
    q({ do: 'join' }, clock += 1000);
    if (song) halls.receive(m, JSON.stringify({ t: 'k', on: true, title: 'S', artist: 'A', url: 'https://audio-ssl.itunes.apple.com/x.m4a', off: 0, sec: 30 }), clock += 1000);
    q({ do: 'done', ...(ok ? { ok: true } : {}) }, clock += heardFor * 1000);
  };
  const sung = () => paid.filter((p) => p.endsWith('karaoke')).length;
  turn(60, true, false); assert.equal(sung(), 0, 'no song was shared with the hall');
  turn(SING_MIN - 5, true); assert.equal(sung(), 0, 'the song was heard for less than the minimum');
  turn(SING_MIN + 1, false); assert.equal(sung(), 0, 'the browser did not say it went well');
  turn(SING_MIN + 1, true);
  await new Promise((r) => setImmediate(r));
  assert.equal(sung(), 1);
  assert.equal(got.find((g) => g.t === 'kr').pay, 70);
  halls.leave(m); halls.stop();
});

/** Duels against a computer guest: the server throws for the guest, keeps the clock and pays. */
const person = (id: string, got: Any[] = [], uid = id): Member => ({ id, uid, hall: 0, card: { nick: id, aura: 0, owned: [] }, look: {}, last: null, budget: 12, at: 0, send: (t: string) => got.push(JSON.parse(t)) });
const duelRig = (pay = 35) => {
  const wins: string[] = [], x = new Matches(async () => 0, undefined, async (uid) => { wins.push(uid); return pay; }, 0.01), got: Any[] = [], m = person('d', got);
  x.join(m);
  const say = (p: object, now?: number) => x.receive(m, { do: 'duel', ...p }, now);
  const next = async (f: (g: Any) => boolean) => { for (let i = 0; i < 300; i++) { const k = got.findIndex(f); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 5)); } throw new Error('nothing came'); };
  return { x, wins, got, m, say, next, round: () => next((g) => g.is === 'duel' && g.phase === 'round') };
};

test('rock-paper-scissors against a guest: the server throws for the guest and pays the winner of two rounds', async () => {
  const { x, wins, say, round } = duelRig(), rnd = mock.method(Math, 'random', () => 0); // the guest always throws rock
  try {
    say({ start: true, game: 'rps' });
    say({ pick: 1 }); assert.deepEqual([(await round()).r, wins.length], [1, 0]);
    say({ pick: 1 }); const last = await round();
    assert.deepEqual([last.over, last.prize, wins], [true, 35, ['d']]);
    say({ pick: 1 }); await new Promise((r) => setTimeout(r, 20));
    assert.equal(wins.length, 1, 'a finished duel pays once');
    say({ start: true, game: 'rps' }); say({ pick: 2 }); assert.equal((await round()).r, -1); say({ pick: 2 }); const lost = await round();
    assert.deepEqual([lost.over, lost.prize, wins.length], [true, 0, 1]);
  } finally { rnd.mock.restore(); x.close(); }
});

test('arm wrestling is counted by the server, a quick draw is timed by it', async () => {
  const { x, wins, say, round, next } = duelRig(), rnd = mock.method(Math, 'random', () => 0); // the guest presses 22 times; reacts in 260 ms
  try {
    const t0 = Date.now() - 4000; // taps stamped in the past, so the clock never runs backwards for the next call
    say({ start: true, game: 'arm' }, t0);
    // 30 presses 100 ms apart on the clock, and the same press twice within 80 ms counts once.
    for (let i = 0; i < 30; i++) say({ tap: true }, t0 + i * 100);
    say({ tap: true }, t0 + 29 * 100 + 10);
    const arm = await round();
    assert.deepEqual([arm.mine, arm.theirs, arm.over, arm.prize], [30, 22, true, 35]);
    say({ start: true, game: 'quick' }); say({ go: true });
    say({ tap: true }); // before the cherry: too early
    assert.equal((await round()).mine, 9999);
    say({ go: true }); await next((g) => g.phase === 'cue');
    await new Promise((r) => setTimeout(r, 10)); // a press in the same millisecond as the cue would be timed as 0
    say({ tap: true });
    const timed = (await round()).mine;
    assert.ok(timed > 0 && timed < 5000, `a press after the cue is timed by the server: ${timed}`);
    assert.equal(wins.length, 1);
    // Closing the window stops the clock: nothing comes after.
    say({ start: true, game: 'quick' }); say({ go: true }); say({ stop: true });
    await new Promise((r) => setTimeout(r, 80));
  } finally { rnd.mock.restore(); x.close(); }
});

test('a duel is dropped when the player leaves, and nothing stays in memory', async () => {
  const { x, m, say } = duelRig();
  say({ start: true, game: 'arm' }); say({ tap: true }, 1);
  x.leave(m);
  assert.equal((x as Any).duels.size, 0);
  x.close();
});

test('paid wins: three a day against the same rival, a daily cap for every kind, "matches won" counts paid wins only', async () => {
  const a = await player('Farmer001'), b = await player('Farmer002');
  const win = (who: string, rival: string) => db.call<number>({ uid: who }, 'match_won', { game: 'ttt', rival });
  let paidA = 0, paidB = 0;
  for (let i = 0; i < 10; i++) {
    await fresh(a.uid); await fresh(b.uid);
    if (await win(a.uid, b.uid) > 0) paidA++;
    if (await win(b.uid, a.uid) > 0) paidB++;
  }
  assert.deepEqual([paidA, paidB], [3, 3], 'two accounts trading 20 wins earn 3 paid wins each');
  const best = async (uid: string) => Number((await db.query(`select best from public.scores where game = 'ttt' and user_id = $1`, [uid])).rows[0].best);
  assert.deepEqual([await best(a.uid), await best(b.uid)], [3, 3]);
  // A company table is paid through the same function and has no board.
  await fresh(a.uid);
  assert.ok(await db.call<number>({ uid: a.uid }, 'match_won', { game: 'durak' }) > 0);
  assert.equal((await db.query(`select 1 from public.scores where game = 'durak'`)).rows.length, 0);
  // A third rival is a new pair.
  const c = await player('Farmer003'); await fresh(a.uid);
  assert.ok(await win(a.uid, c.uid) > 0);
  // Daily cap: 30 paid claims, then none; arcade only 5.
  const d = await player('Capped0001');
  let paid = 0;
  for (let i = 0; i < 35; i++) { await fresh(d.uid); if (await db.call<number>({ uid: d.uid }, 'prize', { kind: 'duel_win' }) > 0) paid++; }
  assert.equal(paid, 30);
  let arcade = 0;
  for (let i = 0; i < 8; i++) { await fresh(d.uid); if (await db.call<number>({ uid: d.uid }, 'prize', { kind: 'arcade' }) > 0) arcade++; }
  assert.equal(arcade, 5);
  await db.query(`update public.reward_log set at = now() - interval '25 hours' where user_id = $1`, [d.uid]);
  await fresh(d.uid);
  assert.ok(await db.call<number>({ uid: d.uid }, 'prize', { kind: 'duel_win' }) > 0, 'a new day opens the cap again');
});

test('arcade: a score made up after waiting is refused, a believable one is paid, a record cannot jump over the board', async () => {
  const a = await player('Arcade0001'), b = await player('Arcade0002');
  const play = async (who: typeof a, game: string, waited: number, score: number) => {
    const { run } = await who.rpc('arcade_start', { game });
    await db.query(`update public.arcade_runs set started_at = now() - $2 * interval '1 second' where user_id = $1`, [await uidOf(who), waited]);
    return who.rpc('arcade_finish', { run, score });
  };
  const uidOf = async (who: typeof a) => who.uid;
  await assert.rejects(play(a, 'pinball', 10, 30000), /bad_score/, 'wait 10 seconds, send 30 000');
  await assert.rejects(play(a, 'pinball', 100, 1000 * 101), /bad_score/, 'rate x seconds, above what a strong human reached');
  assert.equal((await play(a, 'pinball', 100, 40000)).prize, 35, 'a believable game: record and prize');
  await fresh(a.uid);
  // A board that holds 100 000: nobody may put more than 150 000 on it.
  await db.query(`insert into public.scores (game, user_id, best) values ('pinball', $1, 100000) on conflict (game, user_id) do update set best = 100000`, [b.uid]);
  await assert.rejects(play(a, 'pinball', 300, 200000), /bad_score/);
  assert.equal((await play(a, 'pinball', 300, 140000)).prize, 35);
  await assert.rejects(play(b, 'snake', 1000, 4000), /bad_score/, 'an empty board has a roof too');
  // The prize is paid at most five times a day, the score is still kept.
  let prizes = 0;
  for (let i = 0; i < 7; i++) { await fresh(b.uid); prizes += (await play(b, 'catch', 100, 25)).prize > 0 ? 1 : 0; }
  assert.equal(prizes, 5);
});

test('rate limits read one address: two addresses behind a proxy have two buckets, and the RPC door has a burst', async () => {
  const hit = (headers: Record<string, string>) => fetch(`http://${base}/api/nick-free?n=Tester`, { headers }).then((r) => r.status);
  for (let i = 0; i < 40; i++) assert.equal(await hit({ 'x-real-ip': '203.0.113.1' }), 200);
  assert.equal(await hit({ 'x-real-ip': '203.0.113.1' }), 429, 'the 41st from one address');
  assert.equal(await hit({ 'x-real-ip': '203.0.113.2' }), 200, 'another address, another bucket');
  for (let i = 0; i < 40; i++) assert.equal(await hit({ 'x-forwarded-for': '198.51.100.7, 10.0.0.1' }), 200);
  assert.equal(await hit({ 'x-forwarded-for': '198.51.100.7, 10.0.0.9' }), 429, 'x-forwarded-for alone also names the client');
  assert.equal(await hit({ 'x-forwarded-for': '198.51.100.8' }), 200);
  const bucket = new Map<string, { n: number; at: number }>(), ok = Array.from({ length: 100 }, () => takeFrom(bucket, 'u', 20, 40, 5000)).filter(Boolean).length;
  assert.equal(ok, 40, '100 calls in one instant: 40 pass');
  assert.equal(takeFrom(bucket, 'u', 20, 40, 5000 + 1000), true, 'a second later there is room again');
});

test('100 database calls in a second from one player: the burst passes, the rest is refused', async () => {
  const res = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}', headers: { 'x-real-ip': '192.0.2.77' } }), cookie = res.headers.get('set-cookie')!.split(';')[0];
  const answers = await Promise.all(Array.from({ length: 100 }, () => fetch(`http://${base}/api/rpc/house_state`, { method: 'POST', headers: { cookie, 'x-real-ip': '192.0.2.77' }, body: '{}' }).then((r) => r.status)));
  const ok = answers.filter((s) => s === 200).length, refused = answers.filter((s) => s === 429).length;
  assert.ok(ok >= 40 && ok <= 60, `${ok} passed`);
  assert.equal(ok + refused, 100);
});

test('clientAddress: x-real-ip, else the first x-forwarded-for, else the socket', () => {
  const req = (headers: Record<string, string>) => ({ headers, socket: { remoteAddress: '::1' } }) as Any;
  assert.equal(clientAddress(req({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' })), '1.1.1.1');
  assert.equal(clientAddress(req({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' })), '2.2.2.2');
  assert.equal(clientAddress(req({})), '::1');
});

test('buy_cart takes no more kinds of thing than the shop has', async () => {
  const a = await player('Carter0001'), cart: Record<string, number> = {};
  for (let i = 0; i < 80; i++) cart[`thing-${i}`] = 1;
  await assert.rejects(a.rpc('buy_cart', { cart }), /no_item/);
  await assert.rejects(a.rpc('buy_cart', { cart: [] }), /no_item/);
});

// ---- the hall: chat budget, the song counter, memory ----
test('a chat line has its own budget: three in a burst, one a second after', () => {
  const halls = new Halls(), got: Any[] = [], m = person('c', got), t = 5_000_000;
  halls.join(m);
  for (let i = 0; i < 6; i++) halls.receive(m, JSON.stringify({ t: 'c', text: `line ${i}` }), t);
  const lines = () => got.filter((g) => g.t === 'c' && g.kind === 'say').length;
  assert.equal(lines(), CHAT_BURST, 'the sixth line in a second is dropped');
  halls.receive(m, JSON.stringify({ t: 'c', text: 'later' }), t + 1000);
  assert.equal(lines(), CHAT_BURST + 1);
  halls.receive(m, JSON.stringify({ t: 'c', text: 'too soon' }), t + 1100);
  assert.equal(lines(), CHAT_BURST + 1);
  // Moving and piano notes are not held back by the chat budget.
  halls.receive(m, JSON.stringify({ t: 's', x: 1, z: 1, tx: 1, tz: 1, yaw: 0, h: 0, floor: 'ground', pose: 'idle' }), t + 1100);
  assert.deepEqual(m.last && (m.last as Any).x, 1);
  halls.leave(m); halls.stop();
});

test('nothing is kept for a player who has left: the song counter, the hall, the room', () => {
  const halls = new Halls(), a = person('a'), b = person('b');
  halls.join(a); halls.join(b);
  halls.reserve('a'); halls.reserve('a'); halls.reserve('b');
  assert.equal(halls.paying, 2);
  assert.ok(halls.enqueue('a', { id: 1, hit: 1, title: 't', artist: 'a', apple: 0 } as Any));
  halls.release('a'); halls.release('b');
  assert.equal(halls.paying, 0, 'a counter that reaches zero is deleted');
  halls.release('a'); assert.equal(halls.paying, 0);
  halls.leave(a); halls.leave(b);
  assert.deepEqual(halls.list(), []);
  for (const k of ['halls', 'rooms', 'bikes', 'pending']) assert.equal((halls as Any)[k].size, 0, k);
  halls.stop();
});

// ---- Matches: the clock, leaving, a second tab ----
const table = () => { const x = new Matches(async () => 5), a = person('a'), b = person('b'), a2 = person('a2', [], 'a'); [a, b, a2].forEach((p) => x.join(p)); return { x, a, b, a2 }; };
const sentTo = (m: Member) => { const got: Any[] = []; m.send = (t) => got.push(JSON.parse(t)); return got; };

test('a game ends when the time runs out, and when a player leaves', async () => {
  const { x, a, b } = table(), ga = sentTo(a), gb = sentTo(b);
  x.receive(a, { do: 'seek', game: 'ttt' }); x.receive(b, { do: 'seek', game: 'ttt' });
  assert.equal(x.playing, 2);
  const m = (x as Any).busy.get(a); m.until = Date.now() - 1;
  (x as Any).tick();
  assert.equal(x.playing, 0);
  const end = ga.find((g) => g.is === 'end');
  assert.equal(end.why, 'time');
  assert.equal(end.winner, 1 - m.turn, 'the one who ran out of time loses');
  await new Promise((r) => setImmediate(r));
  assert.ok(gb.some((g) => g.is === 'end'));
  // Leaving at once is no victory: nothing is paid for a game of fewer than four moves.
  const pay = mock.fn(async () => 5), y = new Matches(pay), c = person('c'), d = person('d'); y.join(c); y.join(d);
  y.receive(c, { do: 'seek', game: 'four' }); y.receive(d, { do: 'seek', game: 'four' });
  y.leave(c);
  await new Promise((r) => setImmediate(r));
  assert.equal(pay.mock.callCount(), 0);
  assert.equal(y.playing, 0);
  x.close(); y.close();
});

test('the host\'s own second tab cannot take their table link, and two tabs of one player cannot play each other', () => {
  const { x, a, a2 } = table(), ga2 = sentTo(a2);
  x.receive(a, { do: 'link', game: 'ttt' });
  const got: Any[] = []; a.send = (t) => got.push(JSON.parse(t)); x.receive(a, { do: 'link', game: 'ttt' });
  const code = String(got.find((g) => g.is === 'link').code);
  x.receive(a2, { do: 'join', code });
  assert.ok(ga2.some((g) => g.is === 'no'), 'same account');
  assert.equal(x.playing, 0);
  x.receive(a, { do: 'seek', game: 'ttt' }); x.receive(a2, { do: 'seek', game: 'ttt' });
  assert.equal(x.playing, 0, 'one account never plays itself');
  x.close();
});
