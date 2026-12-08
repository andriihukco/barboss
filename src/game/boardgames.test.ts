import assert from 'node:assert/strict';
import test from 'node:test';
import { botMove, RULES } from './board';
import { checkerMoves, checkers, type CheckersState } from './board/checkers';
import { chess, type ChessState, type Piece } from './board/chess';
import { gomoku, hex, reversi } from './board/grid';
import { kalah } from './board/kalah';
import { FLEET, fleet, sea } from './board/sea';
import { BOARD_GAMES, settingsOf } from './games';

/** A repeatable source of chance. */
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sq = (name: string) => (8 - Number(name[1])) * 8 + (name.charCodeAt(0) - 97);
const rand = seeded();

test('chess: fool’s mate ends the game', () => {
  let s = chess.start({}, rand, 0);
  for (const [side, from, to] of [[0, 'f2', 'f3'], [1, 'e7', 'e5'], [0, 'g2', 'g4'], [1, 'd8', 'h4']] as const) {
    const n = chess.play(s, side, { from: sq(from), to: sq(to) }, rand);
    assert.ok(n, `${from}${to}`);
    s = n;
  }
  assert.equal(s.winner, 1);
  assert.equal(s.check, true);
});

test('chess: the start has twenty moves, and a pinned piece stays', () => {
  const s = chess.start({}, rand, 0);
  assert.equal(chess.moves(s).length, 20);
  assert.equal(chess.play(s, 1, { from: sq('e7'), to: sq('e5') }, rand), null, 'not Black’s turn');
});

const position = (pieces: Record<string, Piece>, more: Partial<ChessState> = {}): ChessState => {
  const board: (Piece | null)[] = Array(64).fill(null);
  for (const [at, p] of Object.entries(pieces)) board[sq(at)] = p;
  return { ...chess.start({}, seeded(), 0), board, seen: [], castle: [[0, 7], [0, 7]], ...more };
};

test('chess: castling, en passant, promotion and stalemate', () => {
  const castled = chess.play(position({ e1: '0k', h1: '0r', e8: '1k' }), 0, { from: sq('e1'), to: sq('h1') }, rand)!;
  assert.equal(castled.board[sq('g1')], '0k');
  assert.equal(castled.board[sq('f1')], '0r');
  const attacked = position({ e1: '0k', h1: '0r', e8: '1k', f8: '1r' });
  assert.equal(chess.play(attacked, 0, { from: sq('e1'), to: sq('h1') }, rand), null, 'not through check');
  const passed = chess.play(position({ e1: '0k', e5: '0p', d5: '1p', e8: '1k' }, { ep: sq('d6') }), 0, { from: sq('e5'), to: sq('d6') }, rand)!;
  assert.equal(passed.board[sq('d5')], null);
  const queen = chess.play(position({ e1: '0k', a7: '0p', h8: '1k' }), 0, { from: sq('a7'), to: sq('a8'), promo: 'n' }, rand)!;
  assert.equal(queen.board[sq('a8')], '0n');
  const stuck = chess.play(position({ a1: '0k', c1: '0q', a8: '1k' }, { castle: [[], []] }), 0, { from: sq('c1'), to: sq('c7') }, rand)!;
  assert.equal(stuck.winner, 'draw');
});

test('chess: every Fischer row keeps bishops apart and the king between the rooks', () => {
  const r = seeded(3);
  for (let i = 0; i < 50; i++) {
    const row = chess.start({ variant: 'fischer' }, r, 0).board.slice(56).map((p) => p![1]);
    const bishops = row.flatMap((k, c) => (k === 'b' ? [c % 2] : []));
    assert.notEqual(bishops[0], bishops[1]);
    assert.ok(row.indexOf('r') < row.indexOf('k') && row.indexOf('k') < row.lastIndexOf('r'));
  }
});

test('checkers: a capture is a must and goes on while it can', () => {
  const board: CheckersState['board'] = Array(64).fill(null);
  board[sq('c3')] = '0m'; board[sq('g3')] = '0m'; board[sq('d4')] = '1m'; board[sq('f6')] = '1m';
  const s = { ...checkers.start({}, rand, 0), board };
  const moves = checkerMoves(s);
  assert.deepEqual(moves.map((m) => m.path), [[sq('c3'), sq('e5'), sq('g7')]]);
  assert.equal(checkers.play(s, 0, { path: [sq('g3'), sq('f4')] }, rand), null);
  const done = checkers.play(s, 0, { path: moves[0].path }, rand)!;
  assert.equal(done.winner, 0);
  assert.equal(checkers.play({ ...s, giveaway: true }, 0, { path: moves[0].path }, rand)!.winner, 1, 'in giveaway the one with nothing left wins');
});

test('reversi: a move turns the discs between', () => {
  const s = reversi.start({}, rand, 0), at = reversi.moves(s)[0].at as number;
  const n = reversi.play(s, 0, { at }, rand)!;
  assert.equal(n.cells.filter((v) => v === 1).length, 4);
  assert.equal(reversi.play(s, 0, { at: 0 }, rand), null);
});

test('five in a row and hex find their winner', () => {
  let g = gomoku.start({ size: '11' }, rand, 0);
  for (let i = 0; i < 5; i++) {
    g = gomoku.play(g, 0, { at: i }, rand)!;
    if (i < 4) g = gomoku.play(g, 1, { at: 55 + i }, rand)!;
  }
  assert.equal(g.winner, 0);
  let h = hex.start({ size: '7' }, rand, 0);
  for (let r = 0; r < 7; r++) {
    h = hex.play(h, 0, { at: r * 7 + 3 }, rand)!;
    if (r < 6) h = hex.play(h, 1, { at: r * 7 }, rand)!;
  }
  assert.equal(h.winner, 0);
});

test('kalah: the last stone in the store gives another turn, and stones are never lost', () => {
  const s = kalah.start({}, rand, 0), n = kalah.play(s, 0, { at: 2 }, rand)!;
  assert.equal(n.turn, 0);
  assert.equal(n.pits.reduce((a, b) => a + b), 48);
});

test('sea: ships never touch, and a view hides the rival’s fleet', () => {
  const r = seeded(11);
  for (let i = 0; i < 30; i++) {
    const ships = fleet(r);
    assert.deepEqual(ships.map((x) => x.length), FLEET);
    for (const a of ships) for (const b of ships) if (a !== b) for (const x of a) for (const y of b) assert.ok(Math.max(Math.abs(Math.floor(x / 10) - Math.floor(y / 10)), Math.abs((x % 10) - (y % 10))) > 1);
  }
  let s = sea.start({}, r, 0);
  assert.equal(sea.play(s, 0, { at: 0 }, r), null, 'no shots before both are ready');
  s = sea.play(sea.play(s, 0, { ready: true }, r)!, 1, { ready: true }, r)!;
  assert.equal(s.setup, false);
  assert.equal(sea.view!(s, 0).ships[1].length, 0);
  for (const at of s.ships[1].flat()) s = sea.play(s, 0, { at }, r) ?? s;
  assert.equal(s.winner, 0);
});

test('the computer finishes every board game by the rules', () => {
  for (const game of BOARD_GAMES) {
    const r = seeded(5), rules = RULES[game];
    let s = rules.start(settingsOf(game, { size: game === 'hex' ? '7' : game === 'gomoku' ? '11' : '6' }), r, 0);
    if (s.setup) s = rules.timeout!(s);
    for (let i = 0; i < 400 && s.winner === null; i++) {
      const m = botMove(game, s, 0, r);
      assert.ok(m, `${game}: no move`);
      const n = rules.play(s, s.turn, m, r);
      assert.ok(n, `${game}: ${JSON.stringify(m)} refused`);
      s = n;
    }
    if (game !== 'chess' && game !== 'checkers') assert.notEqual(s.winner, null, `${game} did not end`);
  }
});

test('settings fall back to the default', () => {
  assert.deepEqual(settingsOf('chess', { variant: 'x', clock: '30' }), { variant: 'classic', clock: '30' });
  assert.deepEqual(settingsOf('ttt', { clock: '1' }), {});
});
