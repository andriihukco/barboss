import assert from 'node:assert/strict';
import test from 'node:test';
import { newDice, sum, throwDice, type DiceState } from './dice';

/** Dice that land on the given faces, in order. */
const faces = (...f: number[]) => { let i = 0; return () => (f[i++ % f.length] - 1 + 0.5) / 6; };

test('players throw by turns, the bigger sum takes the round, and the second thrower opens the next', () => {
  let s: DiceState = newDice(1);
  assert.equal(throwDice(s, 0, faces(6)), null, 'not your turn');
  s = throwDice(s, 1, faces(2, 3))!;
  assert.deepEqual([s.turn, s.rolls[1], s.round], [0, [2, 3], 0]);
  assert.equal(throwDice(s, 1, faces(6)), null, 'one throw a round');
  s = throwDice(s, 0, faces(6, 6))!;
  assert.deepEqual([s.score, s.round, s.turn, s.last, s.rolls], [[1, 0], 1, 0, [[6, 6], [2, 3]], [null, null]]);
});

test('a tie counts for nobody, and two rounds win the game', () => {
  let s = newDice(0);
  for (const [a, b] of [[[3, 3], [4, 2]], [[6, 5], [1, 1]], [[5, 5], [2, 2]]] as const) {
    const first = s.turn, second = (1 - first) as 0 | 1, mine = first === 0 ? a : b, theirs = first === 0 ? b : a;
    s = throwDice(s, first, faces(...mine))!; s = throwDice(s, second, faces(...theirs))!;
  }
  assert.deepEqual([s.score, s.winner, s.round], [[2, 0], 0, 3]);
  assert.equal(throwDice(s, s.turn, faces(1)), null, 'the game is over');
});

test('every die shows one to six', () => {
  for (const r of [0, 0.999999, 0.5]) { const s = throwDice(newDice(0), 0, () => r)!; for (const d of s.rolls[0]!) assert.ok(d >= 1 && d <= 6); assert.ok(sum(s.rolls[0]) >= 2); }
});
