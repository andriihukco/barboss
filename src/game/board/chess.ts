import { int, other, type Base, type Move, type Rules, type Side } from './types';

export type PieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
/** A piece is its owner and its kind: "0p", "1k". */
export type Piece = `${Side}${PieceKind}`;
export interface ChessState extends Base {
  /** 64 squares, row by row from White's far side. */
  board: (Piece | null)[];
  /** Which side plays White. */
  white: Side;
  /** For each side, the columns of the rooks it may still castle with. */
  castle: [number[], number[]];
  /** The square a pawn has just jumped over, or -1. */
  ep: number;
  /** Half-moves since a capture or a pawn move; 100 is a draw. */
  quiet: number;
  /** Positions seen since then; the third time is a draw. */
  seen: string[];
  check: boolean;
}

const KINDS: PieceKind[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
const LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const AROUND = [...LINES.b, ...LINES.r];
const at = (r: number, c: number) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);
const owner = (p: Piece) => Number(p[0]) as Side;
const kind = (p: Piece) => p[1] as PieceKind;
/** The home row of a side, and the way its pawns walk. */
const home = (s: ChessState, side: Side) => (side === s.white ? 7 : 0);
const ahead = (s: ChessState, side: Side) => (side === s.white ? -1 : 1);

/** A Fischer back row: bishops on different colours, the king between the rooks. */
function shuffled(rand: () => number): PieceKind[] {
  const row: (PieceKind | null)[] = Array(8).fill(null);
  const free = () => row.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
  const put = (p: PieceKind, from: number[]) => { row[from[Math.floor(rand() * from.length)]] = p; };
  put('b', [0, 2, 4, 6]); put('b', [1, 3, 5, 7]); put('q', free()); put('n', free()); put('n', free());
  const [a, k, b] = free();
  row[a] = 'r'; row[k] = 'k'; row[b] = 'r';
  return row as PieceKind[];
}

function attacked(board: (Piece | null)[], sq: number, by: Side, pawnStep: number): boolean {
  const r = Math.floor(sq / 8), c = sq % 8;
  const is = (i: number, ...kinds: PieceKind[]) => i >= 0 && !!board[i] && owner(board[i]!) === by && kinds.includes(kind(board[i]!));
  if (is(at(r - pawnStep, c - 1), 'p') || is(at(r - pawnStep, c + 1), 'p')) return true;
  if (KNIGHT.some(([dr, dc]) => is(at(r + dr, c + dc), 'n')) || AROUND.some(([dr, dc]) => is(at(r + dr, c + dc), 'k'))) return true;
  for (const [dirs, k] of [[LINES.b, 'b'], [LINES.r, 'r']] as const) for (const [dr, dc] of dirs) {
    for (let n = 1; n < 8; n++) {
      const i = at(r + dr * n, c + dc * n);
      if (i < 0) break;
      if (board[i]) { if (is(i, k, 'q')) return true; break; }
    }
  }
  return false;
}
const inCheck = (s: ChessState, board: (Piece | null)[], side: Side) => attacked(board, board.indexOf(`${side}k`), other(side), ahead(s, other(side)));

interface Step { from: number; to: number; promo?: PieceKind }
/** Moves by the way the pieces walk; whether the own king stays safe is checked after. Castling is written as the king taking its own rook. */
function pseudo(s: ChessState, side: Side): Step[] {
  const out: Step[] = [], b = s.board;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || owner(p) !== side) continue;
    const r = Math.floor(i / 8), c = i % 8, k = kind(p);
    const add = (to: number) => { if (to >= 0 && (!b[to] || owner(b[to]!) !== side)) out.push({ from: i, to }); };
    if (k === 'p') {
      const d = ahead(s, side), last = home(s, other(side));
      const pawn = (to: number) => { if (Math.floor(to / 8) === last) for (const promo of ['q', 'r', 'b', 'n'] as const) out.push({ from: i, to, promo }); else out.push({ from: i, to }); };
      const one = at(r + d, c);
      if (one >= 0 && !b[one]) {
        pawn(one);
        const two = at(r + 2 * d, c);
        if (r === home(s, side) + d && !b[two]) out.push({ from: i, to: two });
      }
      for (const dc of [-1, 1]) { const to = at(r + d, c + dc); if (to >= 0 && ((b[to] && owner(b[to]!) !== side) || to === s.ep)) pawn(to); }
    } else if (k === 'n') KNIGHT.forEach(([dr, dc]) => add(at(r + dr, c + dc)));
    else if (k === 'k') AROUND.forEach(([dr, dc]) => add(at(r + dr, c + dc)));
    else for (const [dr, dc] of k === 'q' ? AROUND : LINES[k]) {
      for (let n = 1; n < 8; n++) { const to = at(r + dr * n, c + dc * n); if (to < 0) break; add(to); if (b[to]) break; }
    }
  }
  const row = home(s, side), kingSq = b.indexOf(`${side}k`);
  if (Math.floor(kingSq / 8) !== row) return out;
  for (const rookCol of s.castle[side]) {
    const rook = row * 8 + rookCol, kingCol = kingSq % 8, short = rookCol > kingCol;
    if (b[rook] !== `${side}r`) continue;
    const kingTo = short ? 6 : 2, rookTo = short ? 5 : 3;
    // Every square either piece crosses must be empty, apart from the two of them.
    const clear = (a: number, z: number) => { for (let c = Math.min(a, z); c <= Math.max(a, z); c++) { const i = row * 8 + c; if (b[i] && i !== kingSq && i !== rook) return false; } return true; };
    if (!clear(kingCol, kingTo) || !clear(rookCol, rookTo)) continue;
    const without = [...b]; without[kingSq] = null; without[rook] = null;
    let safe = true;
    for (let c = Math.min(kingCol, kingTo); c <= Math.max(kingCol, kingTo); c++) if (attacked(without, row * 8 + c, other(side), ahead(s, other(side)))) safe = false;
    if (safe) out.push({ from: kingSq, to: rook });
  }
  return out;
}

/** The board after a move, and what the move was. */
function apply(s: ChessState, side: Side, m: Step) {
  const board = [...s.board], p = board[m.from]!, target = board[m.to];
  const castling = kind(p) === 'k' && !!target && owner(target) === side;
  let taken = !!target && !castling;
  if (castling) {
    const row = Math.floor(m.from / 8), short = m.to % 8 > m.from % 8;
    board[m.from] = null; board[m.to] = null;
    board[row * 8 + (short ? 6 : 2)] = p; board[row * 8 + (short ? 5 : 3)] = target;
  } else {
    if (kind(p) === 'p' && m.to === s.ep) { board[m.to - 8 * ahead(s, side)] = null; taken = true; }
    board[m.to] = m.promo ? `${side}${m.promo}` : p;
    board[m.from] = null;
  }
  return { board, taken, piece: p };
}

const legal = (s: ChessState, side: Side) => pseudo(s, side).filter((m) => !inCheck(s, apply(s, side, m).board, side));
const key = (s: ChessState) => `${s.turn}${s.board.map((p) => p ?? '.').join('')}${s.castle.join(';')}${s.ep}`;
/** Too little left for anybody to give mate. */
const bare = (board: (Piece | null)[]) => { const rest = board.filter((p): p is Piece => !!p && kind(p) !== 'k'); return !rest.length || (rest.length === 1 && 'bn'.includes(kind(rest[0]))); };
const VALUE: Record<PieceKind, number> = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 0 };

export const chess: Rules<ChessState> = {
  start(o, rand, first) {
    const row = o.variant === 'fischer' ? shuffled(rand) : KINDS, black = other(first);
    const board: (Piece | null)[] = Array(64).fill(null);
    row.forEach((k, c) => { board[c] = `${black}${k}`; board[8 + c] = `${black}p`; board[48 + c] = `${first}p`; board[56 + c] = `${first}${k}`; });
    const rooks = row.map((k, c) => (k === 'r' ? c : -1)).filter((c) => c >= 0);
    const s: ChessState = { board, white: first, turn: first, winner: null, last: [], castle: [[...rooks], [...rooks]], ep: -1, quiet: 0, seen: [], check: false };
    s.seen = [key(s)];
    return s;
  },
  play(s, side, m) {
    if (s.winner !== null || side !== s.turn) return null;
    const from = int(m.from, 64), to = int(m.to, 64), promo = typeof m.promo === 'string' ? m.promo : 'q';
    const step = legal(s, side).find((x) => x.from === from && x.to === to && (!x.promo || x.promo === promo));
    if (!step) return null;
    const { board, taken, piece } = apply(s, side, step), row = home(s, side), foe = other(side);
    const castle: [number[], number[]] = [[...s.castle[0]], [...s.castle[1]]];
    if (kind(piece) === 'k') castle[side] = [];
    else if (kind(piece) === 'r' && Math.floor(from / 8) === row) castle[side] = castle[side].filter((c) => c !== from % 8);
    if (Math.floor(to / 8) === home(s, foe)) castle[foe] = castle[foe].filter((c) => c !== to % 8);
    const pawn = kind(piece) === 'p', reset = pawn || taken;
    const n: ChessState = { ...s, board, castle, turn: foe, last: [from, to], ep: pawn && Math.abs(to - from) === 16 ? (from + to) / 2 : -1, quiet: reset ? 0 : s.quiet + 1, seen: [], check: false };
    n.check = inCheck(n, board, foe);
    const k = key(n);
    n.seen = [...(reset ? [] : s.seen), k];
    if (!legal(n, foe).length) n.winner = n.check ? side : 'draw';
    else if (n.quiet >= 100 || bare(board) || n.seen.filter((x) => x === k).length >= 3) n.winner = 'draw';
    return n;
  },
  moves: (s) => (s.winner === null ? legal(s, s.turn).filter((m) => !m.promo || m.promo === 'q' || m.promo === 'n').map((m) => ({ ...m }) as Move) : []),
  score(s, side) {
    return s.board.reduce((sum, p, i) => {
      if (!p) return sum;
      const k = kind(p), r = Math.floor(i / 8), c = i % 8;
      // Pieces like the middle; pawns like to walk forward; the king likes home.
      const place = k === 'k' ? (r === home(s, owner(p)) ? 20 : 0) : k === 'p' ? Math.abs(r - home(s, owner(p))) * 6 : 14 - (Math.abs(r - 3.5) + Math.abs(c - 3.5)) * 3;
      return sum + (owner(p) === side ? 1 : -1) * (VALUE[k] + place);
    }, 0);
  },
};

/** The legal moves of the piece on `from`, for the highlights. */
export const chessTargets = (s: ChessState, from: number) => legal(s, s.turn).filter((m) => m.from === from);
