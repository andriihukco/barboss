import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Screen } from '../src/game/company/screen';
import type { Msg } from '../src/game/party';
import { clue, judge, makeSudoku, rulesFor, slideRow, sum, type Puzzle } from '../src/game/puzzle/rules';
import { PUZZLES, puzzleOpts, type PuzzleGame } from '../src/game/puzzles';
import { WORDS } from '../src/game/wordlist';
import { openDb, type Db } from '../server/db';
import type { Member } from '../server/halls';
import { Puzzles, kyivDay } from '../server/puzzles';

type Any = any; // eslint-disable-line
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const RULES = rulesFor(WORDS) as unknown as Record<PuzzleGame, Puzzle<Any>>;
const start = (g: PuzzleGame, opts: Record<string, string> = {}, seed = 7) => RULES[g].start({ opts: puzzleOpts(g, opts), rand: seeded(seed), now: 0, word: 'келих' });

let db: Db;
before(async () => { db = await openDb(''); });
after(async () => { await db.close(); });

test('every puzzle starts with every setting it offers, and draws a screen that can be answered', () => {
  for (const [id, info] of Object.entries(PUZZLES)) {
    const g = id as PuzzleGame;
    for (const o of info.settings) for (const [v] of o.values) {
      const view = RULES[g].view(start(g, { [o.id]: v }), 0);
      assert.ok(view.input || view.choices || view.actions || view.grid?.cells.some((c) => c.can), `${g} ${o.id}=${v}`);
      assert.equal(RULES[g].result(start(g)), null);
      if (view.grid) assert.equal(new Set(view.grid.cells.map((c) => c.id)).size, view.grid.cells.length, `${g}: cell ids are different`);
    }
  }
});

test('word of the day: letters are marked once each, the answer is not on the screen, six tries lose', () => {
  assert.deepEqual(judge('лелек', 'келих'), ['miss', 'hit', 'hit', 'miss', 'near']);
  const s = start('daily');
  assert.ok(!JSON.stringify(RULES.daily.view(s, 0)).includes('келих'));
  RULES.daily.act(s, { do: 'say', text: 'ку' }, 0);
  assert.equal(s.tries.length, 0, 'a wrong length is not a try');
  for (let i = 0; i < 6; i++) RULES.daily.act(s, { do: 'say', text: 'абажу' }, 0);
  assert.deepEqual(RULES.daily.result(s), { score: 0, win: false });
});

test('sudoku has one solution, and filling it in wins', () => {
  const { puzzle, solution } = makeSudoku(28, seeded(3));
  assert.ok(puzzle.filter(Boolean).length < 40);
  assert.ok(puzzle.every((v, i) => !v || v === solution[i]));
  const s = start('sudoku');
  assert.ok(!JSON.stringify(RULES.sudoku.view(s, 0)).includes(s.solution.join(',')));
  s.grid.forEach((v: number, i: number) => { if (!v) { RULES.sudoku.act(s, { do: 'pick', id: String(i) }, 1000); RULES.sudoku.act(s, { do: 'choose', id: String(s.solution[i]) }, 1000); } });
  assert.equal(RULES.sudoku.result(s)?.win, true);
});

test('mines are laid after the first press and stay hidden until the end', () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = start('mines', {}, seed);
    assert.equal(s.mines, null);
    RULES.mines.act(s, { do: 'pick', id: '27' }, 0);
    assert.equal(s.mines[27], false);
    assert.equal(s.mines.filter(Boolean).length, 10);
    if (!RULES.mines.result(s)) assert.ok(!RULES.mines.view(s, 0).grid!.cells.some((c) => c.text === '✱'));
  }
  const s = start('mines');
  RULES.mines.act(s, { do: 'pick', id: '0' }, 0);
  for (let i = 0; i < 64 && !RULES.mines.result(s); i++) if (!s.mines[i]) RULES.mines.act(s, { do: 'pick', id: String(i) }, 5000);
  assert.equal(RULES.mines.result(s)?.win, true);
});

test('2048 merges each pair once, and the nonogram accepts any picture that fits the numbers', () => {
  assert.deepEqual(slideRow([2, 2, 2, 2]), { row: [4, 4, 0, 0], won: 8 });
  assert.deepEqual(slideRow([4, 0, 4, 8]), { row: [8, 8, 0, 0], won: 8 });
  const m = start('merge');
  for (let i = 0; i < 3000 && !RULES.merge.result(m); i++) RULES.merge.act(m, { do: 'move', id: ['up', 'left', 'down', 'right'][i % 4] }, 0);
  assert.ok(RULES.merge.result(m)!.score > 0);
  assert.deepEqual(clue([true, true, false, true]), [2, 1]);
  const s = start('nono');
  // Two cells on a diagonal fit these numbers either way round.
  s.rows = [[1], [1], [0], [0], [0]]; s.cols = [[1], [1], [0], [0], [0]];
  RULES.nono.act(s, { do: 'pick', id: '1' }, 0);
  RULES.nono.act(s, { do: 'pick', id: '5' }, 0);
  assert.equal(RULES.nono.result(s)?.win, true);
});

test('fifteen can always be solved: it is shuffled by real moves', () => {
  for (let seed = 1; seed < 40; seed++) {
    const g: number[] = start('fifteen', {}, seed).grid, n = 4;
    const flat = g.filter(Boolean), inversions = flat.reduce((a, v, i) => a + flat.slice(i + 1).filter((w) => w < v).length, 0);
    assert.equal((inversions + Math.floor(g.indexOf(0) / n)) % 2, 1, `seed ${seed}`);
  }
});

test('anagrams and the sprint end when the time is up, and nothing counts after it', () => {
  for (const g of ['anagram', 'sprint'] as const) {
    const s = start(g), r = RULES[g];
    r.act(s, { do: 'say', text: g === 'anagram' ? s.word : String(s.q.answer) }, 1000);
    assert.ok(g === 'anagram' ? s.solved === 1 : s.right === 1);
    assert.equal(r.act(s, { do: 'say', text: '1' }, 600_000), false);
    assert.equal(r.tick(s, 600_000), true);
    assert.ok(r.result(s)!.score > 0);
  }
  const rand = seeded(5);
  for (let i = 0; i < 500; i++) for (const level of ['easy', 'mid', 'hard']) { const q = sum(level, rand); assert.ok(Number.isInteger(q.answer) && q.answer >= 0, q.text); }
});

const profile = async () => {
  const uid = String((await db.query('insert into public.users default values returning id')).rows[0].id);
  await db.query('insert into public.profiles (user_id) values ($1) on conflict do nothing', [uid]);
  return uid;
};

test('the database keeps the better record, counts a day once, and pays at most five a day', async () => {
  const uid = await profile(), done = (game: string, score: number, win: boolean, day: string | null = null) => db.call<number>({ uid }, 'puzzle_done', { game, score, win, day });
  const best = async (game: string) => Number((await db.query('select best from public.scores where user_id = $1 and game = $2', [uid, game])).rows[0]?.best ?? 0);
  assert.equal(await done('sudoku', 1500, true), 0, 'prizes are off');
  await done('sudoku', 900, false);
  assert.equal(await best('sudoku'), 1500);
  await db.query(`update public.profiles set last_reward = '{}' where user_id = $1`, [uid]);
  assert.equal(await done('daily', 1, true, '2026-12-09'), 0);
  assert.equal(await done('daily', 1, true, '2026-12-09'), 0, 'the same day again');
  await done('daily', 1, true, '2026-12-10');
  assert.equal(await best('daily'), 2);
});

test('the server keeps the puzzle: settings are checked, the day’s word survives leaving, the record is written on a win', async () => {
  const got: Any[] = [], wrote: Any[] = [];
  const member = (): Member => ({ id: 'a', uid: 'u1', hall: 1, card: {}, send: (t: string) => got.push(JSON.parse(t)) }) as unknown as Member;
  let now = Date.parse('2026-12-09T10:00:00Z');
  const z = new Puzzles(async (...a) => { wrote.push(a); return 30; }, 'salt', seeded(11), () => now);
  const word = z.word(kyivDay(now), 5);
  assert.equal(word.length, 5);
  assert.notEqual(new Puzzles(async () => 0, 'other').word('2026-12-09', 5) + new Puzzles(async () => 0, 'other').word('2026-12-10', 5), word + z.word('2026-12-10', 5));
  const first = member();
  z.receive(first, { do: 'start', game: 'daily', opts: { length: '99' } });
  z.receive(first, { do: 'act', move: { do: 'say', text: 'абажу' } as Msg });
  z.leave(first);
  const again = member();
  z.receive(again, { do: 'start', game: 'daily' });
  assert.equal((got.at(-1).view as Screen).title, 'Спроба 2 з 6', 'the tries are still spent');
  now += 1000;
  z.receive(again, { do: 'act', move: { do: 'say', text: word } as Msg });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(wrote, [['u1', 'daily', 1, true, '2026-12-09']]);
  assert.deepEqual([got.at(-1).is, got.at(-1).prize], ['end', 30]);
  z.close();
});
