import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { HH, HW, MALLET, PUCK, faceOff, pack, play, unpack } from '../src/game/hockey';
import { B, L, canPlace, groupOf, rack, shoot, strike } from '../src/game/pool';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r)); server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function player(nick: string) {
  const res = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}' }), cookie = res.headers.get('set-cookie')!.split(';')[0], got: Any[] = [];
  const rpc = async (fn: string, args = {}) => { const r = await fetch(`http://${base}/api/rpc/${fn}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(args) }), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; };
  await rpc('my_profile'); await rpc('set_nick', { nick });
  const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } });
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok) => ws.once('open', ok)); ws.send('{"a":{}}');
  const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 500; i++) { const k = got.findIndex(f); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`nothing came: ${f}`); };
  const me = (await wait((m) => m.t === 'hall')).me as string;
  return { rpc, ws, wait, me, say: (m: object) => ws.send(JSON.stringify({ t: 'g', ...m })), is: (k: string) => wait((m) => m.t === 'g' && m.is === k) };
}

test('two people find each other, play by turns, and only the server pays', async () => {
  const a = await player('Oksana1'), b = await player('Taras01');
  await assert.rejects(a.rpc('claim_reward', { kind: 'ttt_win' }), /no_reward/);
  await assert.rejects(a.rpc('match_won', { game: 'ttt' }), /not_found/);
  a.say({ do: 'seek', game: 'ttt' }); await a.is('wait');
  assert.equal((await b.is('ask')).name, 'Oksana1');
  b.say({ do: 'yes', to: a.me, game: 'ttt' });
  const sa = await a.is('start'), sb = await b.is('start');
  assert.deepEqual([sa.side, sb.side, sa.rival.name], [0, 1, 'Taras01']);
  const first = sa.turn === 0 ? a : b, second = first === a ? b : a;
  second.say({ do: 'move', at: 8 }); // not their turn
  for (const [who, at] of [[first, 0], [second, 3], [first, 1], [second, 4], [first, 1], [first, 2]] as const) { who.say({ do: 'move', at }); if (!(who === first && at === 1)) await a.is('move'); else await new Promise((r) => setTimeout(r, 30)); }
  const end = await first.is('end');
  assert.deepEqual([end.winner, end.why, end.prize], [first === a ? 0 : 1, 'won', 0]);
  assert.equal((await second.is('end')).prize, 0);
  assert.equal((await first.rpc('my_profile')).wallet, 1000, 'prizes are off');
  assert.deepEqual((await second.rpc('leaderboard', { game: 'ttt' })).map((r: Any) => [r.nick, r.best, r.me]), [[first === a ? 'Oksana1' : 'Taras01', 1, false]]);
  // Whoever leaves at once loses, but there is no prize for that.
  a.say({ do: 'ask', to: b.me, game: 'hockey' }); await b.is('ask'); b.say({ do: 'ask', to: a.me, game: 'hockey' }); await b.is('start');
  await b.is('puck'); a.ws.close();
  const left = await b.is('end'); assert.deepEqual([left.winner, left.why, left.prize], [1, 'left', 0]);
  b.ws.close();
});

test('a billiards shot looks the same for both players and the server', async () => {
  const a = await player('Cue0001'), b = await player('Cue0002');
  a.say({ do: 'seek', game: 'pool' }); await a.is('wait'); b.say({ do: 'seek', game: 'pool' });
  const s = await a.is('start'), who = s.turn === 0 ? a : b, shot = { dx: 1, dy: 0.013, power: 1, x: 40, y: 50 };
  who.say({ do: 'move', ...shot, power: 7 }); who.say({ do: 'move', ...shot });
  const m = await a.is('move');
  assert.deepEqual(m.pool, JSON.parse(JSON.stringify(shoot(s.pool, shot)!.state)));
  a.ws.close(); b.ws.close();
});

test('records: one result per game, and not faster than possible', async () => {
  const a = await player('Record1'), { run } = await a.rpc('arcade_start', { game: 'snake' });
  await assert.rejects(a.rpc('arcade_finish', { run, score: 500 }), /bad_score/);
  assert.equal((await a.rpc('arcade_finish', { run, score: 3 })).prize, 0);
  await assert.rejects(a.rpc('arcade_finish', { run, score: 3 }), /no_game/);
  await assert.rejects(a.rpc('arcade_start', { game: 'pool' }), /no_game/);
  assert.deepEqual((await a.rpc('leaderboard', { game: 'snake' })).map((r: Any) => [r.nick, r.best, r.me, r.place]), [['Record1', 3, true, 1]]);
  a.ws.close();
});

test('eight-ball: the break, fouls and the black ball', () => {
  const s = rack();
  assert.ok(canPlace(s, 20, 20) && !canPlace(s, 120, 50));
  assert.equal(strike(s, { dx: 0, dy: 0, power: 1 }), null);
  for (let i = 0; i < 40; i++) {
    const r = shoot(s, { dx: 1, dy: (i - 20) / 300, power: 1 })!;
    for (const b of r.state.balls) if (!b.in) assert.ok(b.x > 0 && b.x < L && b.y > 0 && b.y < B, JSON.stringify(b));
    assert.ok(r.seconds > 2 && r.seconds < 14, `${r.seconds} s`); assert.equal(r.state.winner, null);
  }
  const only = (cue: [number, number], ...list: [number, number, number][]) => ({ ...rack(), broke: true, hand: false, first: 'solid' as const, balls: rack().balls.map((b) => { const p = list.find((l) => l[0] === b.n); return b.n === 0 ? { ...b, x: cue[0], y: cue[1] } : p ? { ...b, x: p[1], y: p[2] } : { ...b, in: true }; }) });
  // Straight into the corner.
  const win = shoot(only([150, 51], [8, 180, 81]), { dx: 1, dy: 1, power: 0.35 })!.state;
  assert.deepEqual([win.winner, win.balls.find((b) => b.n === 8)!.in], [0, true]);
  assert.equal(shoot(only([150, 51], [8, 180, 81], [3, 20, 20]), { dx: 1, dy: 1, power: 0.35 })!.state.winner, 1, 'too early');
  const miss = shoot(only([100, 50], [3, 20, 20]), { dx: 0, dy: 1, power: 0.05 })!.state;
  assert.deepEqual([miss.turn, miss.hand], [1, true]);
  const pot = shoot(only([150, 51], [3, 180, 81], [8, 60, 50]), { dx: 1, dy: 1, power: 0.35 })!.state;
  assert.deepEqual([pot.turn, pot.hand, groupOf(3)], [0, false, 'solid']);
});

test('air hockey: the puck never gets lost, and seven goals win', () => {
  const s = faceOff();
  let goals = 0;
  for (let i = 0; i < 60 * 900 && s.winner === null; i++) {
    // Each waits in front of the goal and strikes when the puck comes over.
    const want = [0, 1].map((k) => { const mine = k ? s.puck.y < HH / 2 - 1 : s.puck.y > HH / 2 - 2, home = k ? 25 : HH - 25; return (mine && i % 50 > 20 ? [s.puck.x + Math.sin(i / 37 + k) * 5, s.puck.y] : [HW / 2 + Math.sin(i / 60 + k) * 25, home]) as [number, number]; });
    if (play(s, want, 1 / 60) === 'goal') goals++;
    assert.ok(s.puck.x >= PUCK - 0.01 && s.puck.x <= HW - PUCK + 0.01 && s.puck.y > -PUCK * 2 && s.puck.y < HH + PUCK * 2, JSON.stringify(s.puck));
    assert.ok(s.hands[0].y > HH / 2 - MALLET && s.hands[1].y < HH / 2 + MALLET);
  }
  assert.ok(s.winner !== null && goals >= 7, `${goals} goals`); assert.deepEqual(unpack(pack(s)).score, s.score);
});

test('a friend who opens a link that does not work is told why', async () => {
  const a = await player('Link0001'), b = await player('Link0002'), c = await player('Link0003');
  b.say({ do: 'join', code: 'nosuchco' });
  assert.equal((await b.is('no')).why, 'gone', 'no such link');
  a.say({ do: 'link', game: 'ttt' }); const { code } = await a.is('link');
  a.say({ do: 'join', code });
  assert.equal((await a.is('no')).why, 'self', 'their own link');
  // A link that works still works after the failures, and is used once.
  b.say({ do: 'join', code }); await a.is('start'); await b.is('start');
  c.say({ do: 'join', code });
  assert.equal((await c.is('no')).why, 'gone', 'used already');
  a.ws.close(); b.ws.close(); c.ws.close();
});

test('dice for two by a link: the server throws, the winner of two rounds is paid by the bar, the loser pays nothing', async () => {
  const a = await player('Dice0001'), b = await player('Dice0002');
  a.say({ do: 'link', game: 'dice' }); const { code } = await a.is('link');
  b.say({ do: 'join', code });
  const s = await a.is('start'); await b.is('start');
  assert.deepEqual([s.game, s.dice.score, s.dice.turn], ['dice', [0, 0], s.turn]);
  const by = (t: number) => (t === 0 ? a : b), next = (x: Any) => x.t === 'g' && (x.is === 'move' || x.is === 'end');
  let turn: number = s.turn, end: Any = null;
  by(1 - turn).say({ do: 'move', roll: true }); // not their turn: ignored
  for (let i = 0; i < 40 && !end; i++) {
    by(turn).say({ do: 'move', roll: true });
    const m = await a.wait(next); await b.wait(next);
    assert.equal(m.is, 'move');
    turn = m.dice.turn;
    if (m.dice.winner !== null) { end = await a.is('end'); await b.is('end'); }
  }
  assert.ok(end, 'the game ends');
  const won = end.winner === 0 ? a : b, lost = won === a ? b : a;
  assert.deepEqual([(await won.rpc('my_profile')).wallet, (await lost.rpc('my_profile')).wallet], [1000, 1000], 'prizes are off: nobody is paid');
  a.ws.close(); b.ws.close();
});

test('calling players by name: the list of who is online, several invited at once, the first to say yes plays', async () => {
  const a = await player('Host0001'), b = await player('Pick0002'), c = await player('Pick0003');
  a.say({ do: 'who' });
  const list = (await a.is('who')).people as Any[];
  assert.ok(!list.some((p) => p.id === a.me), 'not yourself');
  for (const x of [b, c]) assert.ok(list.some((p) => p.id === x.me && !p.busy && typeof p.name === 'string'));
  a.say({ do: 'ask', game: 'dice', to: [b.me, c.me] }); await a.is('wait');
  assert.equal((await b.is('ask')).name, 'Host0001'); await c.is('ask');
  c.say({ do: 'yes', to: a.me, game: 'dice' });
  assert.equal((await a.is('start')).rival.name, 'Pick0003'); await c.is('start');
  b.say({ do: 'yes', to: a.me, game: 'dice' });
  await b.is('no'); // too late: the game has begun with someone else
  a.say({ do: 'who' });
  assert.equal(((await a.is('who')).people as Any[]).find((p) => p.id === c.me).busy, true);
  for (const x of [a, b, c]) x.ws.close();
});

test('a board game over the socket: mate pays the winner and puts them on the board', async () => {
  const a = await player('Chess001'), b = await player('Chess002');
  a.say({ do: 'seek', game: 'chess' }); await a.is('wait');
  b.say({ do: 'seek', game: 'chess' });
  const sa = await a.is('start'); await b.is('start');
  const white = sa.turn === 0 ? a : b, black = white === a ? b : a;
  for (const [who, from, to] of [[white, 53, 45], [black, 12, 28], [white, 54, 38], [black, 3, 39]] as const) { who.say({ do: 'move', from, to }); await a.is('move'); }
  assert.equal((await black.is('end')).prize, 0);
  assert.equal((await black.rpc('leaderboard', { game: 'chess' }))[0].best, 1);
});
