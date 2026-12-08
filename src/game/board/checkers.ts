import { int, other, type Base, type Move, type Rules, type Side } from './types';

/** Ukrainian draughts on 8×8: capture is a must, men also capture backwards, a king flies along the diagonal. */
export type Checker = `${Side}${'m' | 'k'}`;
export interface CheckersState extends Base {
  board: (Checker | null)[];
  /** Which side moves first and starts at the bottom. */
  first: Side;
  /** «Піддавки»: who can no longer move wins. */
  giveaway: boolean;
  /** Half-moves by kings without a capture; 30 is a draw. */
  quiet: number;
}
export interface Path { path: number[]; taken: number[]; king: boolean }

const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const at = (r: number, c: number) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);
const owner = (p: Checker) => Number(p[0]) as Side;
const ahead = (s: CheckersState, side: Side) => (side === s.first ? -1 : 1);

/** Every way to go on capturing from `from`. Taken pieces stay on the board until the move ends, and are not jumped twice. */
function captures(s: CheckersState, board: (Checker | null)[], side: Side, from: number, king: boolean, path: number[], taken: number[]): Path[] {
  const out: Path[] = [], r = Math.floor(from / 8), c = from % 8, last = side === s.first ? 0 : 7;
  for (const [dr, dc] of DIAG) {
    let n = 1;
    if (king) while (at(r + dr * n, c + dc * n) >= 0 && !board[at(r + dr * n, c + dc * n)]) n++;
    const victim = at(r + dr * n, c + dc * n);
    if (victim < 0 || !board[victim] || owner(board[victim]!) === side || taken.includes(victim)) continue;
    for (let m = n + 1; ; m++) {
      const to = at(r + dr * m, c + dc * m);
      if (to < 0 || board[to]) break;
      const crowned = king || Math.floor(to / 8) === last;
      const next = captures(s, board, side, to, crowned, [...path, to], [...taken, victim]);
      out.push(...(next.length ? next : [{ path: [...path, to], taken: [...taken, victim], king: crowned }]));
      if (!king) break;
    }
  }
  return out;
}

export function checkerMoves(s: CheckersState): Path[] {
  if (s.winner !== null) return [];
  const side = s.turn, jumps: Path[] = [], walks: Path[] = [];
  s.board.forEach((p, from) => {
    if (!p || owner(p) !== side) return;
    const king = p[1] === 'k', board = [...s.board];
    board[from] = null;
    jumps.push(...captures(s, board, side, from, king, [from], []));
    const r = Math.floor(from / 8), c = from % 8, last = side === s.first ? 0 : 7;
    for (const [dr, dc] of DIAG) {
      if (!king && dr !== ahead(s, side)) continue;
      for (let n = 1; ; n++) {
        const to = at(r + dr * n, c + dc * n);
        if (to < 0 || s.board[to]) break;
        walks.push({ path: [from, to], taken: [], king: king || Math.floor(to / 8) === last });
        if (!king) break;
      }
    }
  });
  return jumps.length ? jumps : walks;
}

export const checkers: Rules<CheckersState> = {
  start(o, _rand, first) {
    const board: (Checker | null)[] = Array(64).fill(null);
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8);
      if ((r + (i % 8)) % 2 === 0) continue;
      if (r < 3) board[i] = `${other(first)}m`;
      if (r > 4) board[i] = `${first}m`;
    }
    return { board, first, turn: first, giveaway: o.variant === 'giveaway', winner: null, last: [], quiet: 0 };
  },
  play(s, side, m) {
    if (s.winner !== null || side !== s.turn || !Array.isArray(m.path) || m.path.length > 14) return null;
    const path = m.path.map((v) => int(v, 64)).join();
    const move = checkerMoves(s).find((x) => x.path.join() === path);
    if (!move) return null;
    const board = [...s.board], from = move.path[0], to = move.path[move.path.length - 1], p = board[from]!;
    board[from] = null;
    for (const i of move.taken) board[i] = null;
    board[to] = `${side}${move.king ? 'k' : 'm'}`;
    const n: CheckersState = { ...s, board, turn: other(side), last: move.path, quiet: p[1] === 'k' && !move.taken.length ? s.quiet + 1 : 0 };
    if (!checkerMoves(n).length) n.winner = s.giveaway ? other(side) : side;
    else if (n.quiet >= 30) n.winner = 'draw';
    return n;
  },
  moves: (s) => checkerMoves(s).map((x) => ({ path: x.path }) as Move),
  score(s, side) {
    const sum = s.board.reduce((a, p, i) => {
      if (!p) return a;
      const walked = Math.abs(Math.floor(i / 8) - (owner(p) === s.first ? 7 : 0));
      return a + (owner(p) === side ? 1 : -1) * (p[1] === 'k' ? 300 : 100 + walked * 5);
    }, 0);
    return s.giveaway ? -sum : sum;
  },
};
