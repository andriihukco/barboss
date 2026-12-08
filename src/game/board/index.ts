import type { BoardGame } from '../games';
import { checkers } from './checkers';
import { chess } from './chess';
import { gomoku, hex, reversi } from './grid';
import { kalah } from './kalah';
import { sea } from './sea';
import { other, type Base, type Move, type Rules, type Side } from './types';

export const RULES: Record<BoardGame, Rules> = { chess, checkers, reversi, gomoku, sea, kalah, hex } as unknown as Record<BoardGame, Rules>;

/** How far ahead the computer looks at each level. */
const DEPTH: Record<BoardGame, [number, number, number]> = { chess: [1, 2, 3], checkers: [1, 3, 5], reversi: [1, 3, 5], gomoku: [1, 1, 3], sea: [0, 0, 0], kalah: [1, 4, 7], hex: [1, 1, 2] };
const WIN = 1e9;

function search(rules: Rules, s: Base, side: Side, depth: number, alpha: number, beta: number, rand: () => number, budget: { n: number }): number {
  if (s.winner !== null) return s.winner === 'draw' ? 0 : s.winner === side ? WIN + depth : -WIN - depth;
  if (depth <= 0 || budget.n <= 0) return rules.score(s, side);
  // The same side may move again (kalah, a pass in reversi), so the turn decides who chooses.
  const mine = s.turn === side;
  let value = mine ? -Infinity : Infinity;
  for (const m of rules.moves(s)) {
    budget.n--;
    const n = rules.play(s, s.turn, m, rand);
    if (!n) continue;
    const v = search(rules, n, side, depth - 1, alpha, beta, rand, budget);
    if (mine) { value = Math.max(value, v); alpha = Math.max(alpha, v); } else { value = Math.min(value, v); beta = Math.min(beta, v); }
    if (alpha >= beta) break;
  }
  return Number.isFinite(value) ? value : rules.score(s, side);
}

/** The computer rival's move. Level 0 is careless on purpose. */
export function botMove(game: BoardGame, s: Base, level: 0 | 1 | 2, rand: () => number = Math.random): Move | null {
  const rules = RULES[game], moves = rules.moves(s);
  if (!moves.length) return null;
  const any = () => moves[Math.floor(rand() * moves.length)];
  if (game === 'sea' || (level === 0 && rand() < 0.4)) return any();
  const side = s.turn, budget = { n: 60_000 };
  let found = moves[0], top = -Infinity;
  for (const m of moves) {
    const n = rules.play(s, side, m, rand);
    if (!n) continue;
    // A little noise, so the computer does not play the same game twice.
    const v = search(rules, n, side, DEPTH[game][level] - 1, -Infinity, Infinity, rand, budget) + rand() * 4;
    if (v > top) { top = v; found = m; }
  }
  return found;
}

export { other };
export type { Base, Move, Rules, Side };
