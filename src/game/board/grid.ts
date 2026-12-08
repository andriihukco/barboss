/** Three games where a turn is one square: reversi, five in a row and hex. */
import { int, other, type Base, type Rules, type Side } from './types';

export interface GridState extends Base {
  /** Squares row by row: 0 is empty, 1 is side 0, 2 is side 1. */
  cells: number[];
  /** The width of the board. */
  n: number;
}
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];
const inside = (n: number, r: number, c: number) => r >= 0 && r < n && c >= 0 && c < n;
const size = (v: string | undefined, allowed: number[]) => (allowed.includes(Number(v)) ? Number(v) : allowed[0]);
const empty = (n: number, first: Side): GridState => ({ cells: Array(n * n).fill(0), n, turn: first, winner: null, last: [] });
const free = (s: GridState) => s.cells.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);

/** The discs a move at `i` would turn over. */
export function flips(s: GridState, side: Side, i: number): number[] {
  if (s.cells[i]) return [];
  const out: number[] = [], mine = side + 1, r = Math.floor(i / s.n), c = i % s.n;
  for (const [dr, dc] of DIRS) {
    const run: number[] = [];
    for (let k = 1; inside(s.n, r + dr * k, c + dc * k); k++) {
      const j = (r + dr * k) * s.n + c + dc * k;
      if (!s.cells[j]) break;
      if (s.cells[j] === mine) { out.push(...run); break; }
      run.push(j);
    }
  }
  return out;
}
export const reversiMoves = (s: GridState, side: Side) => free(s).filter((i) => flips(s, side, i).length);
export const discs = (s: GridState, side: Side) => s.cells.filter((v) => v === side + 1).length;

export const reversi: Rules<GridState> = {
  start(o, _rand, first) {
    const n = size(o.size, [8, 6]), s = empty(n, first), m = n / 2;
    s.cells[(m - 1) * n + m] = s.cells[m * n + m - 1] = first + 1;
    s.cells[(m - 1) * n + m - 1] = s.cells[m * n + m] = other(first) + 1;
    return s;
  },
  play(s, side, m) {
    if (s.winner !== null || side !== s.turn) return null;
    const at = int(m.at, s.cells.length), turned = at < 0 ? [] : flips(s, side, at);
    if (!turned.length) return null;
    const cells = [...s.cells];
    for (const i of [at, ...turned]) cells[i] = side + 1;
    const n: GridState = { ...s, cells, turn: other(side), last: [at] };
    // Who has no move passes; when neither has one, the discs are counted.
    if (!reversiMoves(n, n.turn).length) n.turn = side;
    if (!reversiMoves(n, n.turn).length) { const a = discs(n, 0), b = discs(n, 1); n.winner = a === b ? 'draw' : a > b ? 0 : 1; }
    return n;
  },
  moves: (s) => (s.winner === null ? reversiMoves(s, s.turn).map((at) => ({ at })) : []),
  score(s, side) {
    const last = s.n - 1;
    return s.cells.reduce((sum, v, i) => {
      if (!v) return sum;
      const r = Math.floor(i / s.n), c = i % s.n, corner = (r === 0 || r === last) && (c === 0 || c === last), edge = r === 0 || r === last || c === 0 || c === last;
      return sum + (v === side + 1 ? 1 : -1) * (corner ? 40 : edge ? 5 : 1);
    }, 0);
  },
};

/** How many of `v` in a row go through `i` along one direction, and how many ends stay open. */
function run(s: GridState, i: number, v: number, dr: number, dc: number) {
  let length = 1, open = 0;
  for (const way of [1, -1]) {
    for (let k = 1; ; k++) {
      const r = Math.floor(i / s.n) + dr * way * k, c = (i % s.n) + dc * way * k;
      if (!inside(s.n, r, c)) break;
      const x = s.cells[r * s.n + c];
      if (x === v) { length++; continue; }
      if (!x) open++;
      break;
    }
  }
  return { length, open };
}
const best = (s: GridState, i: number, v: number) => DIRS.slice(0, 4).reduce((sum, [dr, dc]) => { const { length, open } = run(s, i, v, dr, dc); return sum + (length >= 5 ? 1e6 : open ? 10 ** length * open : 0); }, 0);

export const gomoku: Rules<GridState> = {
  start: (o, _rand, first) => empty(size(o.size, [15, 11, 19]), first),
  play(s, side, m) {
    if (s.winner !== null || side !== s.turn) return null;
    const at = int(m.at, s.cells.length);
    if (at < 0 || s.cells[at]) return null;
    const cells = [...s.cells];
    cells[at] = side + 1;
    const n: GridState = { ...s, cells, turn: other(side), last: [at] };
    if (DIRS.slice(0, 4).some(([dr, dc]) => run(n, at, side + 1, dr, dc).length >= 5)) n.winner = side;
    else if (cells.every(Boolean)) n.winner = 'draw';
    return n;
  },
  /** Only the squares near the stones, best first: attack and defence count together. */
  moves(s) {
    if (s.winner !== null) return [];
    const near = free(s).filter((i) => DIRS.some(([dr, dc]) => [1, 2].some((k) => { const r = Math.floor(i / s.n) + dr * k, c = (i % s.n) + dc * k; return inside(s.n, r, c) && s.cells[r * s.n + c]; })));
    if (!near.length) return [{ at: Math.floor(s.cells.length / 2) }];
    const worth = (i: number) => best(s, i, s.turn + 1) * 1.1 + best(s, i, other(s.turn) + 1);
    return near.map((at) => ({ at, w: worth(at) })).sort((a, b) => b.w - a.w).slice(0, 8).map(({ at }) => ({ at }));
  },
  score(s, side) {
    return s.cells.reduce((sum, v, i) => (v ? sum + (v === side + 1 ? 1 : -1.1) * best(s, i, v) : sum), 0);
  },
};

/** The six neighbours on a hex board drawn as a rhombus. */
export const hexNear = (n: number, i: number) => [[0, 1], [0, -1], [1, 0], [-1, 0], [-1, 1], [1, -1]].map(([dr, dc]) => [Math.floor(i / n) + dr, (i % n) + dc]).filter(([r, c]) => inside(n, r, c)).map(([r, c]) => r * n + c);
/** The fewest empty hexes `side` still needs to join its two edges: side 0 top to bottom, side 1 left to right. 0 means joined. */
export function hexDistance(s: GridState, side: Side): number {
  const { n, cells } = s, dist = Array<number>(n * n).fill(Infinity), mine = side + 1;
  const cost = (i: number) => (cells[i] === mine ? 0 : cells[i] ? Infinity : 1);
  const queue: number[] = [];
  for (let k = 0; k < n; k++) { const i = side === 0 ? k : k * n; dist[i] = cost(i); if (dist[i] < Infinity) queue.push(i); }
  while (queue.length) {
    queue.sort((a, b) => dist[a] - dist[b]);
    const i = queue.shift()!;
    if (side === 0 ? Math.floor(i / n) === n - 1 : i % n === n - 1) return dist[i];
    for (const j of hexNear(n, i)) { const d = dist[i] + cost(j); if (d < dist[j]) { dist[j] = d; queue.push(j); } }
  }
  return n * n;
}

export const hex: Rules<GridState> = {
  start: (o, _rand, first) => empty(size(o.size, [9, 7, 11]), first),
  play(s, side, m) {
    if (s.winner !== null || side !== s.turn) return null;
    const at = int(m.at, s.cells.length);
    if (at < 0 || s.cells[at]) return null;
    const cells = [...s.cells];
    cells[at] = side + 1;
    const n: GridState = { ...s, cells, turn: other(side), last: [at] };
    if (!hexDistance(n, side)) n.winner = side;
    return n;
  },
  moves(s) {
    if (s.winner !== null) return [];
    const mid = (s.n - 1) / 2, off = (i: number) => Math.abs(Math.floor(i / s.n) - mid) + Math.abs((i % s.n) - mid);
    return free(s).sort((a, b) => off(a) - off(b)).map((at) => ({ at }));
  },
  score: (s, side) => (hexDistance(s, other(side)) - hexDistance(s, side)) * 10,
};
