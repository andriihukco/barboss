/**
 * Eight puzzles, judged on the server: the browser sends what was pressed and gets back a `Screen` to draw.
 * Answers, mines and the next tile never leave this side before they are earned.
 */
import { shuffle, line, type Msg } from '../party';
import type { Cell, Screen } from '../company/screen';
import type { PuzzleGame } from '../puzzles';
import { norm } from '../words';

export interface Start { opts: Record<string, string>; rand: () => number; now: number; /** «Слово дня»: today's word is picked by the server. */ word?: string }
export interface Puzzle<S> {
  start(o: Start): S;
  act(s: S, m: Msg, now: number): boolean;
  /** The clock ran out. */
  tick(s: S, now: number): boolean;
  view(s: S, now: number): Screen;
  /** Over: the points for the board of records (0 when lost) and whether the prize is earned. */
  result(s: S): { score: number; win: boolean } | null;
}

interface Base { began: number; until: number; done: { score: number; win: boolean } | null; rand: () => number; note: string }
const base = (o: Start, seconds = 0): Base => ({ began: o.now, until: seconds ? o.now + seconds * 1000 : 0, done: null, rand: o.rand, note: '' });
const finish = (s: Base, score: number, win: boolean) => { s.done = { score: Math.max(0, Math.round(score)), win }; };
/** A faster solution is worth more. */
const timed = (s: Base, worth: number, now: number, most = 900) => worth + Math.max(0, most - (now - s.began) / 1000);
const screen = (s: Base, now: number, v: Partial<Screen>): Screen => ({ title: '', say: s.note, turn: null, gone: [], over: !!s.done, left: s.done || !s.until ? 0 : Math.max(0, Math.ceil((s.until - now) / 1000)), ...v });

function puzzle<S extends Base>(r: { start(o: Start): S; act(s: S, m: Msg, now: number): boolean; late?(s: S): void; view(s: S, now: number): Screen }): Puzzle<S> {
  return {
    start: r.start,
    act: (s, m, now) => !s.done && (!s.until || now < s.until) && r.act(s, m, now),
    tick: (s, now) => { if (s.done || !s.until || now < s.until) return false; r.late?.(s); return true; },
    view: r.view,
    result: (s) => s.done,
  };
}
const index = (v: unknown, n: number) => { const i = Number(v); return (typeof v === 'string' || typeof v === 'number') && Number.isInteger(i) && i >= 0 && i < n ? i : -1; };
const cells = <T>(a: T[], f: (v: T, i: number) => Omit<Cell, 'id'>): Cell[] => a.map((v, i) => ({ id: String(i), ...f(v, i) }));

/* ---------- Word of the day ---------- */
const LETTERS = /^[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя]+$/;
export type Mark = 'hit' | 'near' | 'miss';
/** Each letter of the answer can be claimed once: first by an exact place, then from the left. */
export function judge(guess: string, word: string): Mark[] {
  const g = [...guess], w = [...word], out: Mark[] = g.map((c, i) => (c === w[i] ? 'hit' : 'miss'));
  const spare = w.filter((_, i) => out[i] !== 'hit');
  g.forEach((c, i) => { if (out[i] === 'hit') return; const k = spare.indexOf(c); if (k >= 0) { out[i] = 'near'; spare.splice(k, 1); } });
  return out;
}
const SIGN: Record<Mark, string> = { hit: 'тут', near: 'є', miss: 'нема' };
interface Daily extends Base { word: string; tries: string[] }
const daily = puzzle<Daily>({
  start: (o) => ({ ...base(o), word: o.word!, tries: [], note: 'Напишіть слово' }),
  act(s, m) {
    if (m.do !== 'say') return false;
    const guess = line(m.text, 12).toLowerCase(), n = s.word.length;
    if ([...guess].length !== n || !LETTERS.test(guess)) { s.note = `Потрібно ${n} українських літер`; return true; }
    s.tries.push(guess); s.note = 'Напишіть слово';
    if (guess === s.word) { s.note = 'Відгадано'; finish(s, 1, true); }
    else if (s.tries.length >= 6) { s.note = `Було слово: ${s.word.toUpperCase()}`; finish(s, 0, false); }
    return true;
  },
  view(s, now) {
    const n = s.word.length, gone = new Set(s.tries.flatMap((t) => [...t]).filter((c) => !s.word.includes(c)));
    return screen(s, now, {
      title: `Спроба ${Math.min(s.tries.length + 1, 6)} з 6`,
      grid: { cols: n, square: true, cells: cells(Array.from({ length: 6 * n }), (_, i) => {
        const t = s.tries[Math.floor(i / n)];
        if (!t) return { text: '' };
        const mark = judge(t, s.word)[i % n];
        return { text: [...t][i % n].toUpperCase(), tone: mark, mark: SIGN[mark] };
      }) },
      card: gone.size ? { label: 'Цих літер немає', big: [...gone].sort((a, b) => a.localeCompare(b, 'uk')).join(' ').toUpperCase() } : undefined,
      input: s.done ? undefined : { do: 'say', label: `Слово з ${n} літер`, button: 'Спробувати', max: n },
    });
  },
});

/* ---------- Sudoku ---------- */
const PEERS = Array.from({ length: 81 }, (_, i) => Array.from({ length: 81 }, (_, j) => j).filter((j) => j !== i && (j % 9 === i % 9 || Math.floor(j / 9) === Math.floor(i / 9) || (Math.floor(j / 27) === Math.floor(i / 27) && Math.floor((j % 9) / 3) === Math.floor((i % 9) / 3)))));
/** Counts solutions up to `most`, filling the tightest cell first. `order` mixes the digits when a full board is made. */
function solve(g: number[], most: number, order: () => number[]): number {
  let at = -1, free: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    const used = new Set(PEERS[i].map((j) => g[j])), f = order().filter((d) => !used.has(d));
    if (at < 0 || f.length < free.length) { at = i; free = f; if (f.length < 2) break; }
  }
  if (at < 0) return 1;
  let n = 0;
  for (const d of free) {
    g[at] = d; n += solve(g, most - n, order);
    // The caller that makes a board keeps the first full one.
    if (n >= most) return n;
    g[at] = 0;
  }
  return n;
}
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export function makeSudoku(givens: number, rand: () => number): { puzzle: number[]; solution: number[] } {
  const solution = Array<number>(81).fill(0);
  solve(solution, 1, () => shuffle([...DIGITS], rand));
  const out = [...solution];
  let left = 81;
  for (const i of shuffle(Array.from({ length: 81 }, (_, i) => i), rand)) {
    if (left <= givens) break;
    const was = out[i];
    out[i] = 0;
    if (solve([...out], 2, () => DIGITS) === 1) left--; else out[i] = was;
  }
  return { puzzle: out, solution };
}
const GIVENS: Record<string, number> = { easy: 42, mid: 34, hard: 28 }, WORTH: Record<string, number> = { easy: 1000, mid: 2000, hard: 3000 };
interface Sudoku extends Base { level: string; given: boolean[]; grid: number[]; solution: number[]; sel: number }
const sudoku = puzzle<Sudoku>({
  start(o) {
    const { puzzle: p, solution } = makeSudoku(GIVENS[o.opts.level], o.rand);
    return { ...base(o), level: o.opts.level, given: p.map(Boolean), grid: p, solution, sel: p.indexOf(0), note: 'Оберіть клітинку й цифру' };
  },
  act(s, m, now) {
    if (m.do === 'pick') { const i = index(m.id, 81); if (i < 0 || s.given[i]) return false; s.sel = i; return true; }
    const d = index(m.id, 10);
    if (m.do !== 'choose' || d < 0 || s.sel < 0) return false;
    s.grid[s.sel] = d;
    const full = s.grid.every(Boolean), right = full && s.grid.every((v, i) => v === s.solution[i]);
    s.note = right ? 'Розв’язано' : full ? 'Десь є помилка' : 'Оберіть клітинку й цифру';
    if (right) finish(s, timed(s, WORTH[s.level], now), true);
    return true;
  },
  view(s, now) {
    return screen(s, now, {
      title: `Лишилося: ${s.grid.filter((v) => !v).length}`,
      grid: { cols: 9, square: true, boxes: true, cells: cells(s.grid, (v, i) => ({
        text: v ? String(v) : '', can: !s.done && !s.given[i],
        // A repeated digit is said in a word as well as in colour.
        tone: v && PEERS[i].some((j) => s.grid[j] === v) ? 'trap' : i === s.sel && !s.done ? 'sel' : s.given[i] ? 'given' : undefined,
        mark: v && !s.given[i] && PEERS[i].some((j) => s.grid[j] === v) ? '!' : undefined,
      })) },
      choices: s.done ? undefined : [...DIGITS.map((d) => ({ id: String(d), label: String(d), can: true })), { id: '0', label: 'Стерти', can: true }],
      row: true,
    });
  },
});

/* ---------- Minesweeper ---------- */
const around = (i: number, n: number) => [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => [Math.floor(i / n) + dr, (i % n) + dc])).filter(([r, c]) => r >= 0 && c >= 0 && r < n && c < n).map(([r, c]) => r * n + c).filter((j) => j !== i);
interface Mines extends Base { n: number; count: number; mines: boolean[] | null; open: boolean[]; flag: boolean[]; flagging: boolean; boom: number }
function reveal(s: Mines, i: number): void {
  const stack = [i];
  while (stack.length) {
    const k = stack.pop()!;
    if (s.open[k] || s.flag[k]) continue;
    s.open[k] = true;
    if (!around(k, s.n).some((j) => s.mines![j])) stack.push(...around(k, s.n));
  }
}
const mines = puzzle<Mines>({
  start(o) {
    const n = Number(o.opts.size);
    return { ...base(o), n, count: n === 8 ? 10 : 16, mines: null, open: Array(n * n).fill(false), flag: Array(n * n).fill(false), flagging: false, boom: -1, note: 'Відкрийте будь-яку клітинку' };
  },
  act(s, m, now) {
    if (m.do === 'flag') { s.flagging = !s.flagging; return true; }
    const i = index(m.id, s.n * s.n);
    if (m.do !== 'pick' || i < 0 || s.open[i]) return false;
    if (s.flagging) { s.flag[i] = !s.flag[i]; return true; }
    if (s.flag[i]) return false;
    // The mines are laid after the first press, never under it or next to it.
    if (!s.mines) {
      const safe = new Set([i, ...around(i, s.n)]), spots = shuffle(s.open.map((_, k) => k).filter((k) => !safe.has(k)), s.rand).slice(0, s.count);
      s.mines = s.open.map((_, k) => spots.includes(k));
      s.began = now;
    }
    s.note = '';
    if (s.mines[i]) { s.boom = i; s.note = 'Вибух'; finish(s, 0, false); return true; }
    reveal(s, i);
    if (s.open.filter(Boolean).length === s.n * s.n - s.count) { s.note = 'Поле розміновано'; finish(s, timed(s, s.n === 8 ? 1000 : 2000, now, 600), true); }
    return true;
  },
  view(s, now) {
    return screen(s, now, {
      title: `Мін: ${s.count}, прапорців: ${s.flag.filter(Boolean).length}`,
      grid: { cols: s.n, square: true, cells: cells(s.open, (open, i) => {
        if (s.done && s.mines?.[i]) return { text: '✱', tone: 'trap' };
        if (!open) return { text: s.flag[i] ? '⚑' : '', can: !s.done };
        const k = around(i, s.n).filter((j) => s.mines![j]).length;
        return { text: k ? String(k) : '·', tone: 'plain' };
      }) },
      actions: s.done ? undefined : [{ do: 'flag', label: s.flagging ? 'Зараз: прапорці. Відкривати' : 'Зараз: відкривати. Прапорці' }],
    });
  },
});

/* ---------- 2048 ---------- */
const DIRS = ['up', 'left', 'down', 'right'] as const;
/** One row pushed towards its start. */
export function slideRow(row: number[]): { row: number[]; won: number } {
  const v = row.filter(Boolean), out: number[] = [];
  let won = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i] === v[i + 1]) { out.push(v[i] * 2); won += v[i] * 2; i++; } else out.push(v[i]);
  }
  return { row: [...out, ...Array(row.length - out.length).fill(0)], won };
}
interface Merge extends Base { n: number; grid: number[]; score: number }
const lines = (n: number, dir: string) => Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => (dir === 'left' ? a * n + b : dir === 'right' ? a * n + n - 1 - b : dir === 'up' ? b * n + a : (n - 1 - b) * n + a)));
const spawn = (s: Merge) => { const free = s.grid.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (free.length) s.grid[free[Math.floor(s.rand() * free.length)]] = s.rand() < 0.9 ? 2 : 4; };
const stuck = (s: Merge) => DIRS.every((d) => lines(s.n, d).every((l) => slideRow(l.map((i) => s.grid[i])).row.every((v, k) => v === s.grid[l[k]])));
const end2048 = (s: Merge, why: string) => { s.note = why; finish(s, s.score, Math.max(...s.grid) >= 512); };
const merge = puzzle<Merge>({
  start(o) {
    const n = Number(o.opts.size), s: Merge = { ...base(o), n, grid: Array(n * n).fill(0), score: 0, note: 'Проведіть по полю або натисніть стрілку' };
    spawn(s); spawn(s);
    return s;
  },
  act(s, m) {
    if (m.do === 'stop') { end2048(s, 'Гру завершено'); return true; }
    const dir = String(m.id);
    if (m.do !== 'move' || !(DIRS as readonly string[]).includes(dir)) return false;
    let moved = false;
    for (const l of lines(s.n, dir)) {
      const { row, won } = slideRow(l.map((i) => s.grid[i]));
      s.score += won;
      row.forEach((v, k) => { if (s.grid[l[k]] !== v) { s.grid[l[k]] = v; moved = true; } });
    }
    if (!moved) return false;
    spawn(s);
    if (stuck(s)) end2048(s, 'Ходів більше немає');
    return true;
  },
  view(s, now) {
    return screen(s, now, {
      title: `Очки: ${s.score}`,
      grid: { cols: s.n, square: true, cells: cells(s.grid, (v) => ({ text: v ? String(v) : '', tone: v >= 512 ? 'hit' : v >= 64 ? 'near' : v ? 'plain' : undefined })) },
      swipe: !s.done,
      actions: s.done ? undefined : [{ do: 'move', id: 'left', label: '←' }, { do: 'move', id: 'up', label: '↑' }, { do: 'move', id: 'down', label: '↓' }, { do: 'move', id: 'right', label: '→' }, { do: 'stop', label: 'Завершити' }],
    });
  },
});

/* ---------- Nonogram ---------- */
export const clue = (row: boolean[]): number[] => { const out: number[] = []; let k = 0; for (const v of [...row, false]) { if (v) k++; else if (k) { out.push(k); k = 0; } } return out.length ? out : [0]; };
const rowsOf = (g: boolean[], n: number) => Array.from({ length: n }, (_, r) => g.slice(r * n, r * n + n));
const colsOf = (g: boolean[], n: number) => Array.from({ length: n }, (_, c) => Array.from({ length: n }, (_, r) => g[r * n + c]));
const clues = (g: boolean[], n: number) => ({ rows: rowsOf(g, n).map(clue), cols: colsOf(g, n).map(clue) });
interface Nono extends Base { n: number; rows: number[][]; cols: number[][]; marks: (0 | 1 | 2)[] }
const nono = puzzle<Nono>({
  start(o) {
    const n = Number(o.opts.size), picture = Array.from({ length: n * n }, () => o.rand() < 0.58);
    return { ...base(o), n, ...clues(picture, n), marks: Array(n * n).fill(0), note: 'Дотик: зафарбувати, ще раз: хрестик' };
  },
  act(s, m, now) {
    const i = index(m.id, s.n * s.n);
    if (m.do !== 'pick' || i < 0) return false;
    s.marks[i] = ((s.marks[i] + 1) % 3) as 0 | 1 | 2;
    // Any picture that fits every number counts, not only the one the server drew.
    const mine = clues(s.marks.map((v) => v === 1), s.n);
    if (JSON.stringify(mine) === JSON.stringify({ rows: s.rows, cols: s.cols })) { s.note = 'Розв’язано'; finish(s, timed(s, s.n === 5 ? 500 : 2000, now, 600), true); }
    return true;
  },
  view(s, now) {
    const w = s.n + 1;
    return screen(s, now, {
      title: `${s.n}×${s.n}`,
      grid: { cols: w, square: true, cells: cells(Array.from({ length: w * w }), (_, i) => {
        const r = Math.floor(i / w) - 1, c = (i % w) - 1;
        if (r < 0 && c < 0) return { text: '', tone: 'clue' };
        if (r < 0) return { text: s.cols[c].join(' '), tone: 'clue' };
        if (c < 0) return { text: s.rows[r].join(' '), tone: 'clue' };
        const v = s.marks[r * s.n + c];
        return { text: v === 2 ? '×' : '', tone: v === 1 ? 'on' : undefined, can: !s.done };
      }).map((cell, i) => {
        const r = Math.floor(i / w) - 1, c = (i % w) - 1;
        return { ...cell, id: r >= 0 && c >= 0 ? String(r * s.n + c) : `clue${i}` };
      }) },
    });
  },
});

/* ---------- Fifteen ---------- */
interface Fifteen extends Base { n: number; grid: number[]; moves: number }
const beside = (a: number, b: number, n: number) => Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs((a % n) - (b % n)) === 1;
const solved = (g: number[]) => g.every((v, i) => v === (i + 1) % g.length);
const fifteen = puzzle<Fifteen>({
  start(o) {
    const n = Number(o.opts.size), grid = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n));
    // Shuffled by real moves, so it can always be put back.
    let hole = n * n - 1, from = -1;
    for (let k = 0; k < n * n * n * 6 || solved(grid); k++) {
      const next = grid.map((_, i) => i).filter((i) => i !== from && beside(i, hole, n)), i = next[Math.floor(o.rand() * next.length)];
      [grid[hole], grid[i]] = [grid[i], grid[hole]]; from = hole; hole = i;
    }
    return { ...base(o), n, grid, moves: 0, note: 'Натисніть плитку біля порожнього місця' };
  },
  act(s, m, now) {
    const i = index(m.id, s.n * s.n), hole = s.grid.indexOf(0);
    if (m.do !== 'pick' || i < 0 || !beside(i, hole, s.n)) return false;
    [s.grid[hole], s.grid[i]] = [s.grid[i], s.grid[hole]]; s.moves++;
    if (solved(s.grid)) { s.note = 'Складено'; finish(s, timed(s, s.n === 3 ? 500 : s.n === 4 ? 2000 : 4000, now, 600), true); }
    return true;
  },
  view(s, now) {
    const hole = s.grid.indexOf(0);
    return screen(s, now, { title: `Ходів: ${s.moves}`, grid: { cols: s.n, square: true, cells: cells(s.grid, (v, i) => ({ text: v ? String(v) : '', tone: !v ? 'clue' : v === i + 1 ? 'hit' : undefined, can: !s.done && !!v && beside(i, hole, s.n) })) } });
  },
});

/* ---------- Anagrams ---------- */
const sorted = (w: string) => [...w].sort().join('');
interface Anagram extends Base { deck: string[]; known: Set<string>; word: string; mix: string; solved: number; score: number }
function nextWord(s: Anagram): void {
  s.word = s.deck.pop() ?? '';
  if (!s.word) return finish(s, s.score, s.solved >= 5);
  const letters = [...s.word];
  for (let k = 0; k < 20 && letters.join('') === s.word; k++) shuffle(letters, s.rand);
  s.mix = letters.join(' ').toUpperCase();
}
const anagram = (words: readonly string[]) => puzzle<Anagram>({
  start(o) {
    const clean = words.map((w) => w.toLowerCase()).filter((w) => LETTERS.test(w));
    const [lo, hi] = o.opts.long === 'long' ? [6, 8] : [4, 5];
    const s: Anagram = { ...base(o, Number(o.opts.clock)), deck: shuffle(clean.filter((w) => w.length >= lo && w.length <= hi), o.rand), known: new Set(clean), word: '', mix: '', solved: 0, score: 0, note: 'Складіть слово' };
    nextWord(s);
    return s;
  },
  act(s, m) {
    if (m.do === 'skip') { s.note = `Було: ${s.word}`; nextWord(s); return true; }
    if (m.do !== 'say') return false;
    const g = norm(line(m.text, 20));
    // Another real word from the same letters counts too.
    if (g !== s.word && !(s.known.has(g) && sorted(g) === sorted(s.word))) { s.note = 'Не те, спробуйте ще'; return true; }
    s.solved++; s.score += g.length * 10; s.note = `Так: ${g}`;
    nextWord(s);
    return true;
  },
  late(s) { s.note = `Час вийшов. Було: ${s.word}`; finish(s, s.score, s.solved >= 5); },
  view: (s, now) => screen(s, now, {
    title: `Слів: ${s.solved}, очки: ${s.score}`,
    card: { label: 'Літери', big: s.mix },
    input: s.done ? undefined : { do: 'say', label: 'Слово', button: 'Є', max: 20 },
    actions: s.done ? undefined : [{ do: 'skip', label: 'Пропустити' }],
  }),
});

/* ---------- Maths sprint ---------- */
export function sum(level: string, rand: () => number): { text: string; answer: number } {
  const n = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1)), kind = Math.floor(rand() * (level === 'easy' ? 2 : level === 'mid' ? 3 : 4));
  const top = level === 'easy' ? 20 : level === 'mid' ? 100 : 500;
  if (kind === 2) { const a = n(2, level === 'mid' ? 10 : 25), b = n(2, level === 'mid' ? 10 : 12); return { text: `${a} × ${b}`, answer: a * b }; }
  if (kind === 3) { const b = n(2, 15), q = n(2, 20); return { text: `${b * q} ÷ ${b}`, answer: q }; }
  const a = n(1, top), b = n(1, top);
  return kind === 0 ? { text: `${a} + ${b}`, answer: a + b } : { text: `${Math.max(a, b)} − ${Math.min(a, b)}`, answer: Math.abs(a - b) };
}
interface Sprint extends Base { level: string; q: { text: string; answer: number }; right: number; wrong: number }
const points = (s: Sprint) => Math.max(0, (s.right * (s.level === 'easy' ? 1 : s.level === 'mid' ? 2 : 3) - s.wrong) * 10);
const sprint = puzzle<Sprint>({
  start: (o) => ({ ...base(o, Number(o.opts.clock)), level: o.opts.level, q: sum(o.opts.level, o.rand), right: 0, wrong: 0, note: 'Напишіть відповідь' }),
  act(s, m) {
    const text = line(m.text, 8).replace('−', '-');
    if (m.do !== 'say' || !/^-?\d+$/.test(text)) return false;
    if (Number(text) === s.q.answer) { s.right++; s.note = 'Правильно'; } else { s.wrong++; s.note = `Ні: ${s.q.text} = ${s.q.answer}`; }
    s.q = sum(s.level, s.rand);
    return true;
  },
  late(s) { s.note = `Час вийшов. Правильних: ${s.right}`; finish(s, points(s), s.right >= 15); },
  view: (s, now) => screen(s, now, {
    title: `Правильних: ${s.right}, очки: ${points(s)}`,
    card: { label: 'Скільки буде', big: s.q.text },
    input: s.done ? undefined : { do: 'say', label: 'Відповідь', button: 'Є', max: 8, numeric: true },
  }),
});

export const rulesFor = (words: readonly string[]) => ({ daily, sudoku, mines, merge, nono, fifteen, anagram: anagram(words), sprint }) as unknown as Record<PuzzleGame, Puzzle<unknown>>;
