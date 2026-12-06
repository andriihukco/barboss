import assert from 'node:assert/strict';
import test from 'node:test';
import type { Member } from '../server/halls';
import { Parties } from '../server/party';
import { beats, durak, rank, suit, type Durak } from '../src/game/durak';
import { chainOf, clean, phone, type Phone } from '../src/game/phone';
import { WORDS } from '../src/game/wordlist';
import { guessed, norm, words, type Words } from '../src/game/words';

type Got = Record<string, any>; // eslint-disable-line
/** The same "random" numbers every run. */
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

/** A plain player: beats with the smallest card that can, otherwise takes; leads and throws in its smallest card, otherwise passes. */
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
const cards = (s: Durak) => [...s.deck, ...s.hands.flat(), ...s.table.flatMap((t) => (t.d === null ? [t.a] : [t.a, t.d]))];

test('Durak: what beats what', () => {
  // Trump is hearts (suit 3). 7♠ = 1, 9♠ = 3, 6♥ = 27, 7♣ = 10.
  assert.ok(beats(1, 3, 3), 'higher card of the same suit');
  assert.ok(!beats(3, 1, 3), 'lower card of the same suit');
  assert.ok(!beats(1, 10, 3), 'another suit that is not trump');
  assert.ok(beats(1, 27, 3), 'any trump beats a plain card');
  assert.ok(!beats(27, 1, 3), 'a plain card never beats a trump');
});

test('Durak: the deal, the lowest trump leads, and nobody sees another hand', () => {
  const s = durak.start(4, { teams: [], rand: seeded(7), now: 0 });
  assert.deepEqual(s.hands.map((h) => h.length), [6, 6, 6, 6]);
  assert.equal(s.deck.length, 12);
  assert.equal(new Set(cards(s)).size, 36);
  const low = Math.min(...s.hands.flat().filter((c) => suit(c) === s.trump).map(rank));
  if (Number.isFinite(low)) assert.ok(s.hands[s.attacker].some((c) => suit(c) === s.trump && rank(c) === low));
  assert.equal(s.defender, (s.attacker + 1) % 4);
  const v = durak.view(s, 2, 0);
  assert.deepEqual(v.hand, s.hands[2]);
  assert.ok(!JSON.stringify(v).includes(JSON.stringify(s.hands[(2 + 1) % 4])), 'only counts of other hands');
});

test('Durak: refused moves change nothing', () => {
  const s = durak.start(3, { teams: [], rand: seeded(3), now: 0 }), other = (s.attacker + 2) % 3;
  assert.equal(durak.act(s, other, { do: 'attack', card: s.hands[other][0] }, 0), false, 'only the leader opens a round');
  assert.equal(durak.act(s, s.attacker, { do: 'attack', card: s.hands[other][0] }, 0), false, 'a card that is not in the hand');
  assert.equal(durak.act(s, s.defender, { do: 'take' }, 0), false, 'nothing to take yet');
  assert.equal(durak.act(s, s.attacker, { do: 'pass' }, 0), false, 'nothing to pass yet');
});

test('Durak: taking gives the defender the table and skips their attack', () => {
  const s = durak.start(3, { teams: [], rand: seeded(11), now: 0 }), { attacker: a, defender: d } = s, card = s.hands[a][0];
  durak.act(s, a, { do: 'attack', card }, 0);
  assert.ok(durak.act(s, d, { do: 'take' }, 0));
  for (const p of [0, 1, 2]) if (p !== d) durak.act(s, p, { do: 'pass' }, 0);
  assert.ok(s.hands[d].includes(card));
  assert.equal(s.attacker, (d + 1) % 3);
  assert.equal(new Set(cards(s)).size + 0, cards(s).length, 'no card twice');
});

test('Durak: time runs out for a defender who does nothing', () => {
  const s = durak.start(2, { teams: [], rand: seeded(5), now: 0 }), d = s.defender, card = s.hands[s.attacker][0];
  durak.act(s, s.attacker, { do: 'attack', card }, 0);
  assert.ok(!durak.tick(s, 29_000));
  assert.ok(durak.tick(s, 31_000));
  assert.ok(s.hands[d].includes(card), 'the defender took it');
});

test('Durak: whole games end with a durak, and every card stays in play', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const n = 2 + (seed % 5), s = durak.start(n, { teams: [], rand: seeded(seed), now: 0 });
    let steps = 0, now = 0;
    while (!s.over && steps++ < 3000) {
      let moved = false;
      for (let p = 0; p < n; p++) { const m = bot(s, p); if (m && durak.act(s, p, m, now)) moved = true; }
      if (!moved) { now += 31_000; durak.tick(s, now); }
      const all = cards(s), gone = 36 - all.length;
      assert.equal(new Set(all).size, all.length, `seed ${seed}: a card was copied`);
      assert.ok(gone >= 0 && gone % 2 === 0, `seed ${seed}: beaten cards go away in pairs`);
    }
    assert.ok(s.over, `seed ${seed} did not end`);
    const r = durak.result(s)!;
    assert.ok(r.fair);
    if (s.loser !== null) { assert.ok(s.hands[s.loser].length > 0); assert.equal(r.winners.length, 1); assert.notEqual(r.winners[0], s.loser); }
  }
});

test('Поясни слово: guesses and hints are checked by the rules', () => {
  assert.ok(guessed('Кавун', 'кавун'));
  assert.ok(guessed('кiт', 'кіт'), 'a Latin i counts');
  assert.ok(guessed('мікрохвильвка', 'мікрохвильовка'), 'one letter off in a long word');
  assert.ok(!guessed('кит', 'кіт'), 'short words must be exact');
  assert.equal(norm('Ім’я!'), 'ім\'я');
  assert.ok(WORDS.length > 800 && WORDS.every((w) => norm(w) === w), 'the list is clean');

  const r = words(['кавун', 'диня', 'слива', 'груша', 'вишня']), s = r.start(4, { teams: [0, 1, 0, 1], rand: () => 0.1, now: 0 });
  assert.equal(s.phase, 'ready'); assert.equal(s.team, 0); assert.equal(s.explainer, 0);
  r.tick(s, 5_000);
  assert.equal(s.phase, 'turn');
  const word = s.word;
  assert.equal(r.view(s, 2, 5_000).word, '', 'the guesser does not see the word');
  assert.equal(r.view(s, 0, 5_000).word, word, 'the explainer does');
  assert.ok(!r.act(s, 0, { do: 'say', text: `це ${word.slice(0, 4)}...` }, 5_000), 'a hint with the word is not shown');
  assert.ok(r.act(s, 0, { do: 'say', text: 'смугасте, літнє' }, 5_000));
  assert.ok(!r.act(s, 1, { do: 'say', text: word }, 5_000), 'the other team cannot guess');
  assert.ok(r.act(s, 2, { do: 'say', text: 'яблуко' }, 5_000));
  assert.deepEqual(s.score, [0, 0]);
  assert.ok(r.act(s, 2, { do: 'say', text: word.toUpperCase() }, 5_000));
  assert.deepEqual(s.score, [1, 0]);
  assert.notEqual(s.word, word);
  r.act(s, 0, { do: 'skip' }, 5_000); r.act(s, 0, { do: 'skip' }, 5_000);
  assert.deepEqual(s.score, [0, 0], 'a skip costs a point, never below zero');
  r.tick(s, 65_000);
  assert.equal(s.phase, 'ready'); assert.equal(s.team, 1); assert.equal(s.explainer, 1);
});

test('Поясни слово: the game ends at the target after equal turns, and the winning team wins', () => {
  const r = words(WORDS), s: Words = r.start(4, { teams: [0, 1, 0, 1], rand: seeded(2), now: 0 });
  let now = 0;
  while (s.phase !== 'over') {
    now += 5_000; r.tick(s, now);
    // Team 0 guesses three words a turn, team 1 one.
    for (let i = 0; i < (s.team === 0 ? 3 : 1); i++) r.act(s, s.explainer === 0 ? 2 : s.explainer === 2 ? 0 : s.explainer === 1 ? 3 : 1, { do: 'say', text: s.word }, now);
    now += 60_000; r.tick(s, now);
  }
  assert.equal(s.turns % 2, 0);
  assert.ok(s.score[0] >= 10);
  assert.deepEqual(r.result(s), { winners: [0, 2], fair: true });
});

test('Зіпсований телефон: chains pass from player to player, and empty pages fill in', () => {
  const s: Phone = phone.start(4, { teams: [], rand: Math.random, now: 0 });
  assert.equal(s.steps, 4);
  for (let p = 0; p < 4; p++) assert.ok(phone.act(s, p, { do: 'give', text: `фраза ${p}` }, 1000));
  assert.equal(s.step, 1, 'everyone wrote, so drawing begins');
  const v = phone.view(s, 1, 1000);
  assert.equal(v.kind, 'draw');
  assert.deepEqual(v.before, { by: 0, text: 'фраза 0' }, 'player 1 draws what player 0 wrote');
  assert.ok(!phone.act(s, 1, { do: 'give', draw: [[0, 0, 300, 2]] }, 1000), 'points stop at 255');
  assert.ok(phone.act(s, 1, { do: 'give', draw: [[2, 1, 10, 10, 20, 20]] }, 1000));
  assert.ok(!phone.act(s, 1, { do: 'give', draw: [] }, 1000), 'one page per step');
  assert.ok(!phone.tick(s, 82_000), 'a few seconds of grace');
  assert.ok(phone.tick(s, 85_000));
  assert.equal(s.step, 2);
  assert.deepEqual(s.chains[chainOf(s, 0, 1)][1], { by: 0, draw: [] }, 'late players pass on an empty page');
  for (let c = 0; c < 4; c++) assert.deepEqual(s.chains[c].map((e) => e.by), [c, (c + 1) % 4], 'each chain goes round the table');
  phone.tick(s, 200_000); phone.tick(s, 400_000);
  assert.equal(s.phase, 'show');
  assert.deepEqual(phone.view(s, 3, 400_000).film, [s.chains[0][0]], 'the film starts with the first phrase');
  assert.ok(!phone.act(s, 3, { do: 'next' }, 400_000), 'only the first player moves the film on');
  assert.ok(phone.act(s, 0, { do: 'next' }, 400_000));
  for (let i = 0; i < 30 && s.phase === 'show'; i++) phone.tick(s, 401_000 + i * 5_000);
  assert.equal(s.phase, 'over');
  assert.deepEqual(phone.result(s), { winners: [], fair: true });
  assert.equal(clean([[9, 0, 1, 1]]), null, 'no such colour');
  assert.equal(clean('x'), null);
});

const person = (id: string, nick = id, hall = 0) => { const got: Got[] = []; return { m: { id, uid: id, hall, card: { nick }, look: {}, last: null, budget: 0, at: 0, send: (t: string) => got.push(JSON.parse(t)) } as unknown as Member, got, last: (is: string): Got => [...got].reverse().find((g) => g.is === is) as Got }; };

test('Tables: gather people, start, keep hands private, pay only the winner', async () => {
  let now = 0;
  const paid: string[] = [], x = new Parties(async (uid, game) => { paid.push(`${uid}:${game}`); return 40; }, () => false, seeded(9), () => now);
  const a = person('a', 'Оксана'), b = person('b', 'Тарас'), c = person('c', 'Іра'), far = person('f', 'Далеко', 1);
  [a, b, c, far].forEach((p) => x.join(p.m));
  x.receive(a.m, { do: 'open', game: 'durak' });
  const id = a.last('table')!.table.id;
  assert.equal(b.last('call').name, 'Оксана', 'the hall hears about it');
  assert.equal(far.last('call'), undefined, 'another hall does not');
  x.receive(b.m, { do: 'list', game: 'durak' });
  assert.deepEqual(b.last('list').tables.map((t: Got) => [t.host, t.n]), [['Оксана', 1]]);
  x.receive(b.m, { do: 'start' });
  assert.equal(a.last('state'), undefined, 'only the host starts');
  x.receive(a.m, { do: 'start' });
  assert.equal(a.last('no').why, 'few');
  x.receive(b.m, { do: 'sit', id }); x.receive(c.m, { do: 'sit', id });
  assert.equal(a.last('table').table.people.length, 3);
  x.receive(a.m, { do: 'start' });
  const views = [a, b, c].map((p) => p.last('state'));
  assert.ok(views.every((v) => v.game === 'durak' && v.view.hand.length === 6));
  assert.equal(new Set(views.flatMap((v) => v.view.hand)).size, 18, 'each player sees only their own six cards');
  x.receive(far.m, { do: 'sit', id });
  assert.equal(far.last('no').why, 'gone', 'a table in another hall is out of reach');

  // Play it out with the bot, through the server.
  const by = new Map([a, b, c].map((p) => [p.m.id, p]));
  for (let i = 0; i < 4000; i++) {
    const t = a.last('table').table;
    if (t.phase === 'end') break;
    let moved = false;
    for (const p of [a, b, c]) {
      const st = p.last('state'); if (!st) continue;
      const v = st.view, s = { ...v, hands: v.counts.map((n: number, k: number) => (k === st.seat ? v.hand : Array(n).fill(-1))), deck: [] } as Durak;
      const m = bot(s, st.seat); if (!m) continue;
      const before = p.got.length; x.receive(p.m, { do: 'act', move: m }); if (p.got.length > before) moved = true;
    }
    if (!moved) { now += 31_000; (x as unknown as { tick: () => void }).tick(); }
    now += 1_000; // the rate limit refills
  }
  await new Promise((r) => setTimeout(r, 10));
  const t = a.last('table').table;
  assert.equal(t.phase, 'end');
  const winner = t.result.winners[0];
  assert.deepEqual(paid, [`${winner}:durak`]);
  assert.equal(t.result.prize[winner], 40);
  assert.ok(by.has(winner));
  x.close();
});

test('Tables: teams for «Поясни слово», hosts who leave, and nobody paid for a walkover', async () => {
  const paid: string[] = [], x = new Parties(async (uid) => { paid.push(uid); return 30; }, () => false, seeded(4));
  const ps = ['a', 'b', 'c', 'd'].map((k) => person(k));
  ps.forEach((p) => x.join(p.m));
  x.receive(ps[0].m, { do: 'open', game: 'words' });
  const id = ps[0].last('table').table.id;
  for (const p of ps.slice(1)) x.receive(p.m, { do: 'sit', id });
  assert.deepEqual(ps[0].last('table').table.people.map((p: Got) => p.team), [0, 1, 0, 1], 'newcomers fill the smaller team');
  x.receive(ps[1].m, { do: 'team', team: 0 });
  x.receive(ps[0].m, { do: 'start' });
  assert.equal(ps[0].last('no').why, 'teams', 'each team needs two');
  x.receive(ps[1].m, { do: 'team', team: 1 });
  x.receive(ps[0].m, { do: 'leave' });
  const t = ps[1].last('table').table;
  assert.equal(t.host, 'b', 'the next person hosts');
  assert.equal(t.people.length, 3);

  // Дурак for two; one walks away and the other is not paid for it.
  const y = new Parties(async (uid) => { paid.push(uid); return 40; }), e = person('e'), f = person('f');
  [e, f].forEach((p) => y.join(p.m));
  y.receive(e.m, { do: 'open', game: 'durak' }); y.receive(f.m, { do: 'sit', id: e.last('table').table.id }); y.receive(e.m, { do: 'start' });
  y.leave(f.m);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(e.last('table').table.phase, 'end');
  assert.deepEqual(paid, []);
  x.close(); y.close();
});

test('Tables: someone in a game for two cannot sit down, and a link finds the table', () => {
  const x = new Parties(async () => 0, (m) => m.id === 'busy'), a = person('a'), busy = person('busy'), friend = person('friend', 'Друг', 3);
  [a, busy, friend].forEach((p) => x.join(p.m));
  x.receive(a.m, { do: 'open', game: 'phone' });
  const { id, code } = a.last('table').table;
  x.receive(busy.m, { do: 'sit', id });
  assert.equal(busy.last('no').why, 'busy');
  x.receive(friend.m, { do: 'code', code });
  assert.equal(friend.last('table').table.people.length, 2, 'a link works from any hall');
  x.close();
});
