import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test, { after, before } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import type { Member } from '../server/halls';
import { Parties } from '../server/party';
import { beats, rank, suit, type Durak } from '../src/game/durak';
import { stem, type Words } from '../src/game/words';
import { partial, pointsOf, replayTime, type Phone } from '../src/game/phone';
import { PARTY_EMPTY, party } from '../src/net/party';

/** Whole games for a company, played to the end through the table server with every size of company, and the people who leave or fall asleep in the middle. */
type Got = Record<string, any>; // eslint-disable-line
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const person = (id: string, hall = 0) => { const got: Got[] = []; return { id, m: { id, uid: id, hall, card: { nick: `Гравець ${id}` }, look: {}, last: null, budget: 0, at: 0, send: (t: string) => got.push(JSON.parse(t)) } as unknown as Member, got, last: (is: string): Got => [...got].reverse().find((g) => g.is === is) as Got }; };
type P = ReturnType<typeof person>;

/** A table server on a clock the test moves, with `n` people seated and the game started. */
function table(game: 'durak' | 'words' | 'phone', n: number, seed: number) {
  const clock = { now: 1_000_000 }, paid: string[] = [];
  const x = new Parties(async (uid) => { paid.push(uid); return 40; }, () => false, seeded(seed), () => clock.now);
  const ps = Array.from({ length: n }, (_, i) => person(`p${i}`));
  ps.forEach((p) => x.join(p.m));
  x.receive(ps[0].m, { do: 'open', game });
  const id = ps[0].last('table').table.id;
  for (const p of ps.slice(1)) x.receive(p.m, { do: 'sit', id });
  x.receive(ps[0].m, { do: 'start' });
  const inner = x as unknown as { tick: () => void; tables: Map<string, { state: unknown; seats: Member[]; phase: string; result: Got }> };
  const t = () => inner.tables.get(id)!;
  const seatOf = (p: P) => t().seats.indexOf(p.m);
  const pass = (ms: number) => { clock.now += ms; inner.tick(); };
  const act = (p: P, move: Got) => { clock.now += 120; x.receive(p.m, { do: 'act', move }); };
  return { x, ps, paid, t, seatOf, pass, act, clock };
}
const settle = () => new Promise((r) => setTimeout(r, 20));

/** A plain Durak player, as in party.test.ts: smallest card that beats, otherwise take; lead and throw in the smallest card, otherwise pass. */
function bot(s: Durak, p: number): Got | null {
  const hand = [...s.hands[p]].sort((a, b) => (suit(a) === s.trump ? 100 : 0) + rank(a) - ((suit(b) === s.trump ? 100 : 0) + rank(b)));
  if (p === s.defender) {
    const at = s.table.findIndex((t) => t.d === null);
    if (at < 0 || s.taking) return null;
    const card = hand.find((c) => beats(s.table[at].a, c, s.trump));
    return card === undefined ? { do: 'take' } : { do: 'defend', at, card };
  }
  if (!s.table.length) return p === s.attacker && hand.length ? { do: 'attack', card: hand[0] } : null;
  const ranks = new Set(s.table.flatMap((t) => (t.d === null ? [rank(t.a)] : [rank(t.a), rank(t.d)])));
  const card = hand.find((c) => ranks.has(rank(c)) && suit(c) !== s.trump);
  if (card !== undefined && s.table.length < s.limit && s.table.filter((t) => t.d === null).length < s.hands[s.defender].length) return { do: 'attack', card };
  return s.passed[p] || (s.table.some((t) => t.d === null) && !s.taking) ? null : { do: 'pass' };
}

/** Plays Durak to the end from what each player is shown. `leaveAt`: after this many moves, the given player walks away. */
function playDurak(g: ReturnType<typeof table>, leaveAt?: { moves: number; who: number }) {
  let moves = 0;
  for (let i = 0; i < 6000 && g.t().phase === 'play'; i++) {
    if (leaveAt && moves === leaveAt.moves) { g.x.receive(g.ps[leaveAt.who].m, { do: 'leave' }); leaveAt = undefined; continue; }
    let moved = false;
    for (const p of g.ps) {
      const st = p.last('state'); if (!st || g.t().phase !== 'play' || !g.t().seats.includes(p.m)) continue;
      const v = st.view;
      assert.equal(v.hand.length, v.counts[st.seat], 'a player sees exactly their own cards');
      const s = { ...v, hands: v.counts.map((k: number, j: number) => (j === st.seat ? v.hand : Array(k).fill(-1))), deck: [] } as Durak, m = bot(s, st.seat);
      if (!m) continue;
      const before = p.got.length; g.act(p, m); if (p.got.length > before) { moved = true; moves++; }
    }
    if (!moved) g.pass(31_000);
  }
  return moves;
}

for (const n of [2, 3, 4, 5, 6]) {
  test(`Дурак for ${n}: games end with one durak, hands stay private, only the first out is paid`, async () => {
    for (const seed of [3, 11, 29]) {
      const g = table('durak', n, seed);
      const hands = g.ps.map((p) => p.last('state').view.hand as number[]);
      assert.ok(hands.every((h) => h.length === 6));
      assert.equal(new Set(hands.flat()).size, 6 * n, 'nobody shares a card');
      playDurak(g);
      await settle();
      const s = g.t().state as Durak, r = g.t().result;
      assert.equal(g.t().phase, 'end', `seed ${seed} ends`);
      assert.ok(s.loser !== null || s.out.length === n, 'a durak, or a draw when the last cards go together');
      if (s.loser !== null) assert.ok(!s.out.includes(s.loser), 'the durak never went out');
      assert.deepEqual(g.paid, r.winners.length ? [g.t().seats[s.out[0]].uid] : []);
      g.x.close();
    }
  });
}

test('Дурак for 4: one player walks away in the middle, the other three finish, and the one who left is not paid', async () => {
  const g = table('durak', 4, 7), quitter = g.ps[2];
  playDurak(g, { moves: 12, who: 2 });
  await settle();
  assert.equal(g.t().phase, 'end');
  const s = g.t().state as Durak;
  assert.ok(s.gone[g.t().seats.indexOf(quitter.m)]);
  assert.ok(!g.paid.includes(quitter.id));
  assert.ok(s.loser !== null, 'the three who stayed finish the game with a durak');
  g.x.close();
});

test('Дурак for 3: two walk away, the last one is left alone and the game ends unpaid', async () => {
  const g = table('durak', 3, 5);
  g.x.receive(g.ps[1].m, { do: 'leave' }); g.x.receive(g.ps[2].m, { do: 'leave' });
  await settle();
  assert.equal(g.t().phase, 'end');
  assert.deepEqual(g.paid, []);
  g.x.close();
});

/** Plays «Поясни слово»: the explainer gives a hint (and tries a forbidden one), a teammate guesses wrong, then right; sometimes a word is skipped. */
function playWords(g: ReturnType<typeof table>, during?: (turn: number) => void) {
  const state = () => g.t().state as Words;
  let turn = -1;
  for (let i = 0; i < 3000 && g.t().phase === 'play'; i++) {
    const s = state();
    if (s.phase !== 'turn') { g.pass(6_000); continue; }
    if (s.turns !== turn) { turn = s.turns; during?.(turn); if (g.t().phase !== 'play' || state().phase !== 'turn') continue; }
    const ex = g.ps.find((p) => g.seatOf(p) === s.explainer)!, mates = g.ps.filter((p) => g.seatOf(p) >= 0 && !s.gone[g.seatOf(p)] && s.teams[g.seatOf(p)] === s.team && p !== ex);
    const foe = g.ps.find((p) => g.seatOf(p) >= 0 && !s.gone[g.seatOf(p)] && s.teams[g.seatOf(p)] !== s.team)!;
    const word = s.word, talk = s.talk.length;
    // The explainer cannot say the word or its start; the other team cannot guess.
    g.act(ex, { do: 'say', text: `${stem(word)}ання` }); assert.equal(state().talk.length, talk, 'a hint with the word in it is not shown');
    g.act(foe, { do: 'say', text: word }); assert.equal(state().word, word, 'the other team cannot guess');
    if (s.done.length % 4 === 3) { g.act(ex, { do: 'skip' }); continue; }
    g.act(ex, { do: 'say', text: 'схоже на щось' });
    const guesser = mates[i % mates.length];
    g.act(guesser, { do: 'say', text: 'хмара' === word ? 'дощ' : 'хмара' });
    g.act(guesser, { do: 'say', text: word.toUpperCase() });
    if (state().done.length >= 3) g.pass(61_000); // the turn's minute runs out
  }
}

for (const n of [4, 6, 10]) {
  test(`Поясни слово for ${n}: teams take equal turns, every explainer rotates, and the whole winning team is paid`, async () => {
    const g = table('words', n, 13), explainers = new Set<number>();
    playWords(g, () => explainers.add((g.t().state as Words).explainer));
    await settle();
    const s = g.t().state as Words, r = g.t().result;
    assert.equal(g.t().phase, 'end');
    assert.equal(s.turns % 2, 0, 'both teams had the same number of turns');
    assert.ok(Math.max(...s.score) >= 10 || s.turns >= 12);
    assert.ok(explainers.size >= Math.min(n, s.turns), `explainers rotate (${explainers.size} of ${n})`);
    if (s.score[0] === s.score[1]) assert.deepEqual(g.paid, []);
    else {
      const win = s.score[0] > s.score[1] ? 0 : 1, team = g.t().seats.filter((_, k) => s.teams[k] === win).map((m) => m.uid);
      assert.deepEqual([...g.paid].sort(), team.sort(), 'every player of the winning team');
      assert.equal(r.winners.length, team.length);
    }
    g.x.close();
  });
}

test('Поясни слово: the explainer walks away mid-turn, the game goes on; a team left with one player ends it unpaid if level', async () => {
  const g = table('words', 5, 21);
  let left = '';
  playWords(g, (turn) => {
    if (turn !== 1 || left) return;
    const s = g.t().state as Words, ex = g.ps.find((p) => g.seatOf(p) === s.explainer)!;
    left = ex.id; g.x.receive(ex.m, { do: 'leave' });
    const after = g.t().state as Words;
    assert.ok(after.phase !== 'turn' || after.explainer !== s.explainer, 'someone else explains');
  });
  await settle();
  assert.ok(left, 'somebody left');
  assert.equal(g.t().phase, 'end');
  assert.ok(!g.paid.includes(left), 'the one who left is not paid');
  g.x.close();
});

/** Plays «Зіпсований телефон»: every player writes or draws in turn; `sleepy` never does anything and `quit` walks away at step 1. */
function playPhone(g: ReturnType<typeof table>, o: { sleepy?: P; quit?: P } = {}) {
  const state = () => g.t().state as Phone;
  for (let i = 0; i < 400 && g.t().phase === 'play'; i++) {
    const s = state();
    if (s.phase === 'play') {
      if (o.quit && s.step === 1 && g.seatOf(o.quit) >= 0 && !s.gone[g.seatOf(o.quit)]) g.x.receive(o.quit.m, { do: 'leave' });
      const step = s.step;
      for (const p of g.ps) {
        if (p === o.sleepy || g.seatOf(p) < 0 || state().gone[g.seatOf(p)] || state().step !== step) continue;
        const v = p.last('state')?.view;
        if (!v || v.sent || v.phase !== 'play') continue;
        g.act(p, v.kind === 'draw' ? { do: 'give', draw: [[0, 1, 10, 10, 200, 200], [2, 2, 50, 60, 70, 80, 90, 100]] } : { do: 'give', text: `фраза ${p.id} крок ${step}` });
      }
      if (state().step === step && state().phase === 'play') g.pass(90_000); // somebody is late: the clock and its grace run out
    } else {
      // Seats are shuffled: the first seat still at the table (not the host) moves the film on.
      const first = g.ps.find((p) => g.seatOf(p) === s.gone.indexOf(false))!;
      g.act(first, { do: 'next' });
    }
  }
}

for (const n of [3, 5, 10]) {
  test(`Зіпсований телефон for ${n}: every chain passes through everyone in order, the film plays to the end, nobody is paid`, async () => {
    const g = table('phone', n, 2);
    playPhone(g);
    await settle();
    const s = g.t().state as Phone;
    assert.equal(g.t().phase, 'end');
    assert.equal(s.steps, Math.min(n, 8));
    s.chains.forEach((ch, c) => {
      assert.equal(ch.length, s.steps);
      ch.forEach((e, k) => { assert.equal(e.by, (c + k) % n, 'entry k of chain c is by player c + k'); assert.ok(k % 2 ? e.draw!.length === 2 : e.text!.startsWith('фраза'), 'nothing empty: everyone played'); });
    });
    assert.deepEqual(g.paid, []);
    g.x.close();
  });
}

test('Зіпсований телефон: a player who never plays leaves empty pages after the time, and one who walks away does not stop the rest', async () => {
  const g = table('phone', 5, 8), sleepy = g.ps[1], quit = g.ps[3];
  playPhone(g, { sleepy, quit });
  await settle();
  const s = g.t().state as Phone;
  assert.equal(g.t().phase, 'end');
  const mine = s.chains.flat().filter((e) => e.by === g.seatOf(sleepy));
  assert.ok(mine.length > 0 && mine.every((e) => (e.text ?? '') === '' && (e.draw ?? []).length === 0), 'the sleeper passes empty pages');
  assert.ok(s.gone[g.t().seats.indexOf(quit.m)]);
  g.x.close();
});

test('Поясни слово: the explainer leaves during the countdown, and their team still gets its turn', () => {
  const g = table('words', 6, 17), s0 = g.t().state as Words;
  assert.equal(s0.phase, 'ready');
  const team = s0.team, turns = s0.turns, explainer = s0.explainer, ex = g.ps.find((p) => g.seatOf(p) === explainer)!;
  g.x.receive(ex.m, { do: 'leave' });
  const s = g.t().state as Words;
  assert.deepEqual([s.team, s.turns], [team, turns], 'the same team, no turn lost');
  assert.notEqual(s.explainer, explainer);
  assert.equal(s.teams[s.explainer], team);
  g.x.close();
});

for (const game of ['durak', 'words', 'phone'] as const) {
  test(`${game}: after the end the same company plays again`, async () => {
    const g = table(game, game === 'words' ? 4 : 3, 31);
    if (game === 'durak') playDurak(g); else if (game === 'words') playWords(g); else playPhone(g);
    await settle();
    assert.equal(g.t().phase, 'end');
    g.x.receive(g.ps[1].m, { do: 'again' });
    assert.equal(g.t().phase, 'lobby');
    g.x.receive(g.ps[0].m, { do: 'start' }); // the host
    assert.equal(g.t().phase, 'play', 'a second game starts');
    g.x.close();
  });
}

test('Зіпсований телефон replay: a drawing grows point by point in the order it was drawn, and never takes too long', () => {
  const d = [[0, 1, 1, 1, 2, 2, 3, 3], [2, 0, 9, 9, 8, 8]];
  assert.equal(pointsOf(d), 5);
  assert.deepEqual(partial(d, 0), []);
  assert.deepEqual(partial(d, 2), [[0, 1, 1, 1, 2, 2]]);
  assert.deepEqual(partial(d, 4), [[0, 1, 1, 1, 2, 2, 3, 3], [2, 0, 9, 9]]);
  assert.deepEqual(partial(d, 99), d);
  assert.ok(replayTime(d) > 0 && replayTime(Array.from({ length: 300 }, () => Array(42).fill(1))) <= 2800, 'fits in the film’s four seconds');
});

test('Зіпсований телефон replay: the browser keeps every chain the film showed, for the clip at the end, and forgets it in the next game', () => {
  party.state = { ...PARTY_EMPTY, phase: 'table' };
  const film = (n: number) => Array.from({ length: n }, (_, k) => ({ by: k, ...(k % 2 ? { draw: [] } : { text: `т${k}` }) }));
  const say = (view: Got) => party.receive({ t: 'p', is: 'state', game: 'phone', seat: 0, view: { left: 3, ...view } });
  say({ phase: 'show', chain: 0, film: film(1) }); say({ phase: 'show', chain: 0, film: film(3) }); say({ phase: 'show', chain: 1, film: film(2) });
  say({ phase: 'over', chain: 1, film: film(1) }); // a shorter copy does not replace a longer one
  assert.deepEqual(party.state.reel.map((c) => c.length), [3, 2]);
  say({ phase: 'play', step: 0 });
  assert.deepEqual(party.state.reel, [], 'a new game starts a new clip');
  party.state = PARTY_EMPTY;
});

// Over the real hall socket: four people at one Зіпсований телефон table, from the call to the last frame of the film.
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r)); server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function client(nick: string) {
  const res = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}' }), cookie = res.headers.get('set-cookie')!.split(';')[0], got: Got[] = [];
  await fetch(`http://${base}/api/rpc/set_nick`, { method: 'POST', headers: { cookie }, body: JSON.stringify({ nick }) });
  const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } });
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok) => ws.once('open', ok)); ws.send('{"a":{}}');
  const wait = async (f: (m: Got) => boolean) => { for (let i = 0; i < 500; i++) { const k = got.findIndex(f); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`nothing came for ${nick}: ${f}`); };
  await wait((m) => m.t === 'hall');
  return { ws, wait, got, say: (m: object) => ws.send(JSON.stringify({ t: 'p', ...m })) };
}

test('four people play a whole Зіпсований телефон over the hall socket', async () => {
  const cs = await Promise.all(['Тел0001', 'Тел0002', 'Тел0003', 'Тел0004'].map(client));
  cs[0].say({ do: 'open', game: 'phone' });
  const code = (await cs[0].wait((m) => m.t === 'p' && m.is === 'table')).table.code;
  for (const c of cs.slice(1)) { c.say({ do: 'code', code }); await c.wait((m) => m.t === 'p' && m.is === 'table' && m.table.people.length > 1); }
  cs[0].say({ do: 'start' });
  for (let step = 0; step < 4; step++) {
    const views = await Promise.all(cs.map((c) => c.wait((m) => m.t === 'p' && m.is === 'state' && m.view.phase === 'play' && m.view.step === step && !m.view.sent)));
    views.forEach((v, k) => cs[k].say({ do: 'act', move: v.view.kind === 'draw' ? { do: 'give', draw: [[0, 1, 1, 1, 9, 9]] } : { do: 'give', text: `крок ${step}` } }));
  }
  const show = await cs[0].wait((m) => m.t === 'p' && m.is === 'state' && m.view.phase === 'show');
  const first = show.view.gone.indexOf(false), seats = (await cs[0].wait((m) => m.t === 'p' && m.is === 'table' && m.table.phase === 'play')).table.seats as Got[];
  assert.equal(seats.length, 4);
  // The first seat moves the film on; 4 chains of 4 entries.
  const firstClient = await (async () => { for (const c of cs) { c.say({ do: 'act', move: { do: 'next' } }); } return cs; })();
  for (let i = 0; i < 20; i++) { for (const c of firstClient) c.say({ do: 'act', move: { do: 'next' } }); await new Promise((r) => setTimeout(r, 30)); if (cs[0].got.some((m) => m.t === 'p' && m.is === 'table' && m.table.phase === 'end')) break; }
  const end = await cs[0].wait((m) => m.t === 'p' && m.is === 'table' && m.table.phase === 'end');
  assert.deepEqual(end.table.result.winners, []);
  assert.ok(first >= 0);
  for (const c of cs) c.ws.close();
});
