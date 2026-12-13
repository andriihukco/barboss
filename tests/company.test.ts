import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bluff, shed, type Bluff, type Shed } from '../src/game/company/cards';
import { BOTS } from '../src/game/company/bots';
import { CITIES, PEOPLE, PLACES, QUIZ } from '../src/game/company/content';
import type { Screen } from '../src/game/company/screen';
import { hang, jest, spy, who, type Hang, type Jest, type Spy, type Who } from '../src/game/company/talk';
import { cities, codes, quiz, type Cities, type Codes, type Quiz } from '../src/game/company/teams';
import { PARTY, partyOpts, type PartyGame, type PartyRules } from '../src/game/party';
import { durak } from '../src/game/durak';
import { phone } from '../src/game/phone';
import { WORDS } from '../src/game/wordlist';
import { norm } from '../src/game/words';
import { Parties } from '../server/party';
import type { Member } from '../server/halls';

type Any = any; // eslint-disable-line
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const ALL = { codes: codes(WORDS), quiz, cities, spy, hang: hang(WORDS), who, jest, bluff, shed } as unknown as Record<string, PartyRules<Any>>;
const teamsOf = (n: number) => Array.from({ length: n }, (_, i) => i % 2);
const start = <S>(r: PartyRules<S>, n: number, seed = 5, opts: Record<string, string> = {}) => r.start(n, { teams: teamsOf(n), rand: seeded(seed), now: 0, opts });
const see = <S>(r: PartyRules<S>, s: S, p: number) => r.view(s, p, 0) as unknown as Screen;

/** One move this seat's screen offers, or none. Text is something the game could accept. */
function offered(v: Screen, game: string, rand: () => number, answer = ''): object | null {
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)];
  const moves: object[] = [];
  for (const c of v.grid?.cells ?? []) if (c.can) moves.push({ do: 'pick', id: c.id });
  for (const c of v.choices ?? []) if (c.can) moves.push({ do: 'choose', id: c.id });
  const cards = (v.hand ?? []).filter((c) => c.can);
  for (const a of v.actions ?? []) {
    if (!a.take) { moves.push({ do: a.do, id: a.id }); continue; }
    const fit = cards.filter((c) => !!c.wild === !!a.wild);
    if (fit.length) { const c = pick(fit); moves.push({ do: a.do, id: a.id, ids: [c.id] }); }
  }
  if (v.input) moves.push({ do: v.input.do, text: game === 'codes' ? `абракадабра ${1 + Math.floor(rand() * 3)}` : game === 'cities' ? pick(CITIES.ua) : 'щось' });
  if (v.input?.alt && rand() < 0.5) moves.push({ do: v.input.alt.do, text: answer });
  // A player puts a card down far more often than they take one.
  const puts = moves.filter((m) => 'ids' in m && (m as { ids?: unknown }).ids);
  if (puts.length && rand() < 0.85) return pick(puts);
  return moves.length ? pick(moves) : null;
}

test('every company game plays to its end with any number of players it allows', () => {
  for (const [id, r] of Object.entries(ALL)) {
    const info = PARTY[id as PartyGame];
    for (const n of [info.min, info.max]) for (const seed of [3, 11, 29]) {
      const rand = seeded(seed * 7), s = start(r, n, seed);
      let now = 0;
      for (let turn = 0; turn < 30000 && !r.result(s); turn++) {
        const p = Math.floor(rand() * n), m = offered(see(r, s, p), id, rand, (s as Any).roles?.[p]);
        // Mostly moves, sometimes the clock runs out.
        if (m && rand() > 0.15) r.act(s, p, m as Any, now); else { now += 700_000 * (rand() < 0.2 ? 1 : 0); r.tick(s, now); }
      }
      const done = r.result(s);
      assert.ok(done, `${id} with ${n} players, seed ${seed}, did not end`);
      assert.ok(done.winners.every((p) => p >= 0 && p < n), id);
      assert.equal(see(r, s, 0).over, true, id);
    }
  }
});

test('a game that loses too many people ends without a winner, and pays nobody', () => {
  for (const [id, r] of Object.entries(ALL)) {
    const n = PARTY[id as PartyGame].min, s = start(r, n);
    for (let p = 0; p < n && !r.result(s); p++) r.leave(s, p, 0);
    assert.equal(r.result(s)?.fair, false, id);
  }
});

test('a table nobody touches closes by itself, without a winner', () => {
  for (const [id, r] of Object.entries(ALL)) {
    const s = start(r, PARTY[id as PartyGame].min);
    for (let i = 1; i < 100 && !r.result(s); i++) r.tick(s, i * 10_000_000);
    assert.ok(r.result(s), id);
  }
});

test('code words: only the captains see whose words are whose, and a clue may not name one', () => {
  const r = codes(WORDS), s = start(r, 4) as Codes, cap = s.captain[s.team], mate = [0, 1, 2, 3].find((p) => s.teams[p] === s.team && p !== cap)!;
  assert.ok(see(r, s, mate).grid!.cells.every((c) => !c.tone && !c.mark), 'a guesser learns nothing');
  assert.ok(see(r, s, cap).grid!.cells.every((c) => c.tone));
  assert.equal(r.act(s, mate, { do: 'clue', text: 'море 2' }, 0), false);
  r.act(s, cap, { do: 'clue', text: `${s.words[0]} 2` }, 0);
  assert.equal(s.clue, null);
  assert.match(see(r, s, cap).say, /зі столу/);
  r.act(s, cap, { do: 'clue', text: 'абракадабра 2' }, 0);
  assert.equal((s as Codes).clue?.n, 2);
  const trap = s.owner.indexOf('trap');
  r.act(s, mate, { do: 'pick', id: String(trap) }, 0);
  assert.deepEqual(r.result(s)!.winners.map((p) => s.teams[p]), [1 - s.teams[mate], 1 - s.teams[mate]]);
});

test('quiz: the right answer is not shown before the end of the question, and a bigger team is not stronger', () => {
  const s = start(quiz, 5) as Quiz, q = s.deck[0];
  assert.ok(see(quiz, s, 0).choices!.every((c) => !c.note));
  for (let p = 0; p < 5; p++) quiz.act(s, p, { do: 'choose', id: String(q.right) }, 0);
  assert.deepEqual(s.score, [10, 10]);
  assert.ok(see(quiz, s, 0).choices![q.right].note);
  assert.equal(new Set(QUIZ.map((x) => x[1])).size, QUIZ.length, 'no question twice');
  assert.ok(QUIZ.every((x) => new Set(x.slice(2)).size === 4), 'four different answers');
  for (const topic of ['ua', 'world', 'science']) assert.equal((start(quiz, 4, 5, { topic, count: '20' }) as Quiz).deck.length, 20);
});

test('cities: the next city starts with the last usable letter, and none is said twice', () => {
  const s = start(cities, 4, 5, { where: 'ua' }) as Cities, at = (t: number) => [0, 1, 2, 3].find((p) => s.teams[p] === t)!;
  const first = at(s.team);
  cities.act(s, first, { do: 'say', text: 'Харків' }, 0);
  assert.equal(s.letter, 'в');
  const team = s.team;
  cities.act(s, at(s.team), { do: 'say', text: 'Одеса' }, 0);
  assert.equal(s.team, team, 'a wrong letter keeps the turn');
  assert.match(see(cities, s, at(s.team)).feed!.at(-1)!.text, /літера/);
  cities.act(s, at(s.team), { do: 'say', text: 'вінниця' }, 0);
  assert.equal(s.letter, 'я');
  assert.notEqual(s.team, team);
  for (const list of Object.values(CITIES)) assert.equal(new Set(list.map(norm)).size, list.length, 'no city twice in a list');
});

test('spy: the place is hidden from the spy only, and the spy wins by naming it', () => {
  const s = start(spy, 4) as Spy, other = (s.spy + 1) % 4;
  assert.ok(!JSON.stringify(see(spy, s, s.spy).card).includes(s.place));
  assert.equal(see(spy, s, other).card!.big, s.place);
  assert.equal(see(spy, s, other).grid, undefined);
  assert.equal(spy.act(s, other, { do: 'pick', id: '0' }, 0), false);
  spy.act(s, s.spy, { do: 'pick', id: String(s.places.indexOf(s.place)) }, 0);
  assert.deepEqual(spy.result(s)!.winners, [s.spy]);
  assert.ok(PLACES.length >= 24);
});

test('hangman and who am I keep the answer from the one who guesses', () => {
  const h = hang(WORDS), s = start(h, 2) as Hang;
  assert.ok(!JSON.stringify(see(h, s, 0)).includes(s.word));
  h.act(s, s.turn, { do: 'say', text: s.word }, 0);
  assert.ok(s.score.some((n) => n > 0));
  const w = start(who, 3) as Who;
  assert.ok(!JSON.stringify(see(who, w, 0)).includes(w.roles[0]));
  assert.ok(JSON.stringify(see(who, w, 1)).includes(w.roles[0]));
  who.act(w, w.turn, { do: 'guess', text: w.roles[w.turn] }, 0);
  assert.deepEqual(who.result(w)!.winners, [w.turn]);
  assert.ok(Object.values(PEOPLE).every((l) => l.length >= PARTY.who.max));
});

test('funny answers are nameless until the votes are in, and nobody votes for themselves', () => {
  const s = start(jest, 3) as Jest;
  for (let p = 0; p < 3; p++) jest.act(s, p, { do: 'say', text: `жарт ${p}` }, 0);
  assert.equal(s.phase, 'vote');
  assert.ok(see(jest, s, 0).choices!.every((c) => !c.note || c.note === 'ваша'));
  assert.equal(jest.act(s, 0, { do: 'choose', id: '0' }, 0), false);
  jest.act(s, 0, { do: 'choose', id: '1' }, 0); jest.act(s, 1, { do: 'choose', id: '0' }, 0); jest.act(s, 2, { do: 'choose', id: '1' }, 0);
  assert.deepEqual(s.score, [1, 2, 0]);
});

test('believe it or not: a doubted lie goes back to the liar, a doubted truth to the doubter', () => {
  const s = start(bluff, 2) as Bluff, a = s.turn, b = 1 - a;
  assert.equal(see(bluff, s, a).hand!.length, s.hands[a].length);
  assert.ok(!see(bluff, s, b).hand!.some((c) => s.hands[a].includes(Number(c.id))), 'nobody sees another hand');
  const card = s.hands[a][0], had = s.hands[a].length, lie = ['6', '7'].find((r) => r !== see(bluff, s, a).hand![0].text)!;
  bluff.act(s, a, { do: 'put', id: lie, ids: [String(card)] }, 0);
  bluff.act(s, b, { do: 'doubt' }, 0);
  assert.equal(s.hands[a].length, had, 'the lie came back');
  assert.equal(s.turn, b);
});

test('shed: only a card that fits goes down, a wild card needs a colour, +2 passes along', () => {
  const s = start(shed, 2) as Shed, a = s.turn;
  const put = (id: number, colour?: string) => shed.act(s, a, { do: 'put', ids: [String(id)], id: colour }, 0);
  s.pile = [{ id: 900, c: 'red', v: '5' }]; s.colour = 'red';
  s.hands[a] = [{ id: 901, c: 'blue', v: '7' }, { id: 902, c: '', v: 'wild' }, { id: 903, c: 'red', v: 'two' }, { id: 904, c: 'green', v: '1' }];
  assert.equal(put(901), false);
  assert.equal(put(902), false, 'no colour named');
  assert.equal(put(903), true);
  assert.equal(s.owed, 2);
  const b = s.turn, before = s.hands[b].length;
  shed.act(s, b, { do: 'draw' }, 0);
  assert.equal(s.hands[b].length, before + 2);
  assert.equal(s.turn, a);
});

test('settings: only offered values are kept, and every default is one the rules use', () => {
  assert.deepEqual(partyOpts('quiz', { topic: 'ua', count: '999', junk: '1' }), { topic: 'ua', count: '10', clock: '20' });
  for (const [id, r] of Object.entries(ALL)) {
    const info = PARTY[id as PartyGame], s = start(r, info.min) as Any;
    for (const o of info.settings!) assert.equal(s.opts[o.id], o.values[0][0], `${id}.${o.id}: the screen and the rules have the same default`);
  }
});

test('at the table only the host changes settings, and the game starts with them', () => {
  const got: Record<string, Any[]> = {};
  const member = (id: string) => { got[id] = []; return { id, uid: `u${id}`, hall: 1, card: { nick: id }, send: (s: string) => got[id].push(JSON.parse(s)) } as unknown as Member; };
  const tables = new Parties(async () => 0, () => false, seeded(9), () => 0);
  const a = member('a'), b = member('b');
  tables.join(a); tables.join(b);
  tables.receive(a, { do: 'open', game: 'shed' });
  const last = (id: string, is: string): Any => [...got[id]].reverse().find((m: Any) => m.is === is);
  const table = () => last('a', 'table').table;
  tables.receive(b, { do: 'sit', id: table().id });
  tables.receive(b, { do: 'set', id: 'hand', value: '10' });
  assert.equal(table().opts.hand, '7');
  tables.receive(a, { do: 'set', id: 'hand', value: '5' });
  assert.equal(table().opts.hand, '5');
  tables.receive(a, { do: 'start' });
  const view = last('a', 'state').view as Screen;
  assert.equal(view.hand!.length, 5);
  // A refused move still gets an answer, so the screen does not stay waiting.
  const n = got.b.length;
  tables.receive(b, { do: 'act', move: { do: 'nonsense' } });
  assert.equal(got.b[n].is, 'state');
  tables.close();
});

test('two people can play the telephone game, and each chain ends with a guess', () => {
  const s = phone.start(2, { teams: [0, 1], rand: seeded(3), now: 0 }) as Any;
  assert.equal(s.steps, 3);
  const turn = (p: number, kind: string) => assert.ok(phone.act(s, p, kind === 'draw' ? { do: 'give', draw: [[0, 1, 10, 10, 90, 90]] } : { do: 'give', text: `фраза ${p}` }, 0), kind);
  for (const kind of ['write', 'draw', 'write']) { turn(0, kind); turn(1, kind); }
  assert.equal(s.phase, 'show');
  assert.deepEqual(s.chains.map((c: Any[]) => c.map((e) => e.by)), [[0, 1, 0], [1, 0, 1]]);
  for (let i = 0; i < 20 && !phone.result(s); i++) phone.act(s, 0, { do: 'next' }, 0);
  assert.ok(phone.result(s));
});

test('a quiz and a game of cities start with one person in each team; code words still need two', () => {
  const got: Record<string, Any[]> = {};
  const member = (id: string) => { got[id] = []; return { id, uid: `u${id}`, hall: 1, card: { nick: id }, send: (s: string) => got[id].push(JSON.parse(s)) } as unknown as Member; };
  const tables = new Parties(async () => 0, () => false, seeded(9), () => 0);
  const a = member('a'), b = member('b');
  tables.join(a); tables.join(b);
  const last = (id: string, is: string): Any => [...got[id]].reverse().find((m: Any) => m.is === is);
  for (const [game, ok] of [['quiz', true], ['cities', true], ['codes', false]] as const) {
    tables.receive(a, { do: 'open', game });
    tables.receive(b, { do: 'sit', id: last('a', 'table').table.id });
    assert.deepEqual(last('a', 'table').table.people.map((p: Any) => p.team), [0, 1], game);
    tables.receive(a, { do: 'start' });
    assert.equal(last('a', 'table').table.phase === 'play', ok, game);
    tables.receive(a, { do: 'leave' }); tables.receive(b, { do: 'leave' });
  }
  tables.close();
});

test('every bot only makes moves its game accepts, and a table of one person and bots plays to its end', () => {
  for (const id of Object.keys(BOTS)) {
    const r = id === 'durak' ? (durak as PartyRules<Any>) : ALL[id], info = PARTY[id as PartyGame];
    assert.ok(info.bots, id);
    for (const n of [info.min, Math.min(info.max, 6)]) for (const seed of [2, 8]) {
      const rand = seeded(seed * 13), s = start(r, n, seed);
      let now = 0, refused = 0;
      for (let turn = 0; turn < 40000 && !r.result(s); turn++) {
        // Seat 0 is the only person, and does nothing; every other seat is a bot.
        for (let p = 1; p < n; p++) { const m = BOTS[id](s as never, p, rand); if (m && !r.act(s, p, m as Any, now)) refused++; }
        now += 2000; r.tick(s, now);
      }
      assert.ok(r.result(s), `${id} with ${n} seats and bots, seed ${seed}, did not end`);
      assert.equal(refused, 0, `${id}: a bot made a move the game refused`);
    }
  }
});

test('a host adds computer guests; they take the smaller team, give way to people and play on their own', () => {
  const got: Record<string, Any[]> = {};
  const member = (id: string) => { got[id] = []; return { id, uid: `u${id}`, hall: 1, card: { nick: id }, send: (s: string) => got[id].push(JSON.parse(s)) } as unknown as Member; };
  let now = 0;
  const tables = new Parties(async () => 0, () => false, seeded(4), () => now);
  const a = member('a'), b = member('b');
  tables.join(a); tables.join(b);
  const last = (id: string, is: string): Any => [...got[id]].reverse().find((m: Any) => m.is === is);
  const table = () => last('a', 'table').table;
  // Only some games take computer guests, and only the host may add them.
  tables.receive(a, { do: 'open', game: 'words' }); tables.receive(a, { do: 'bots', n: 2 });
  assert.equal(table().people.length, 1);
  tables.receive(a, { do: 'leave' });
  tables.receive(a, { do: 'open', game: 'jest' });
  tables.receive(b, { do: 'sit', id: table().id });
  tables.receive(b, { do: 'bots', n: 2 });
  assert.equal(table().people.length, 2);
  tables.receive(a, { do: 'start' });
  assert.equal(table().phase, 'lobby', 'funny answers need three');
  tables.receive(a, { do: 'bots', n: 1 });
  assert.deepEqual(table().people.map((p: Any) => p.id.startsWith('bot:')), [false, false, true]);
  tables.receive(a, { do: 'start' });
  assert.equal(table().phase, 'play');
  assert.equal(table().seats.length, 3);
  // Both people write; the bot writes by itself once its turn to think comes, and then the vote opens.
  tables.receive(a, { do: 'act', move: { do: 'say', text: 'моя' } });
  tables.receive(b, { do: 'act', move: { do: 'say', text: 'твоя' } });
  for (let i = 0; i < 40 && (last('a', 'state').view as Screen).choices?.length !== 3; i++) { now += 1000; (tables as Any).tick(); }
  assert.equal((last('a', 'state').view as Screen).choices?.length, 3, 'the bot answered');
  tables.close();
});

test('table mates know each other by id; a computer guest is nobody, and neither is somebody at another table', () => {
  const member = (id: string) => ({ id, uid: `u${id}`, hall: 1, card: { nick: id }, send: () => undefined } as unknown as Member);
  const tables = new Parties(async () => 0, () => false, seeded(2), () => 0);
  const a = member('a'), b = member('b'), c = member('c');
  for (const m of [a, b, c]) tables.join(m);
  tables.receive(a, { do: 'open', game: 'quiz' });
  tables.receive(a, { do: 'bots', n: 1 });
  const id = [...(tables as Any).tables.values()][0].id;
  tables.receive(b, { do: 'sit', id });
  assert.equal(tables.mate(a, 'b'), b);
  assert.equal(tables.mate(b, 'a'), a);
  assert.equal(tables.mate(a, 'c'), undefined);
  assert.equal(tables.mate(a, [...(tables as Any).tables.values()][0].bots[0].id), undefined);
  tables.close();
});
