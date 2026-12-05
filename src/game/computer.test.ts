import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HH, HW, MALLET, faceOff, pcHand, play, reach } from './hockey';
import { pcShot, rack, shoot, strike, type PoolState } from './pool';

test('the computer breaks the rack with a legal shot', () => {
  const s: PoolState = { ...rack(1) };
  for (const level of [0, 1, 2] as const) {
    const shot = pcShot(s, level, () => 0.5);
    assert.ok(strike(s, shot), `level ${level} gave a shot the table refuses`);
    assert.ok(shoot(s, shot), 'the shot plays out');
  }
});

test('the computer pots something when a ball can be pocketed', () => {
  // A ball on the long line in front of a corner pocket, the cue ball behind it.
  let s = rack(1);
  s = { ...s, broke: true, hand: false, first: 'solid', balls: s.balls.map((b) => (b.n === 0 ? { ...b, x: 40, y: 30 } : b.n === 10 ? { ...b, x: 16, y: 10 } : { ...b, in: b.n !== 0 })), note: '' };
  const shot = pcShot(s, 2, () => 0.5), r = shoot(s, shot)!;
  assert.ok(r.state.balls.some((b) => b.n === 10 && b.in), 'ball 10 went in');
});

test('the hockey hand stays on its own half and the puck can be scored on it', () => {
  const s = faceOff();
  for (const level of [0, 1, 2] as const) {
    s.wait = 0; s.puck.x = 30; s.puck.y = 60; s.puck.vx = 0; s.puck.vy = 0;
    const [x, y] = reach(1, ...pcHand(s, level));
    assert.ok(x >= MALLET && x <= HW - MALLET && y <= HH / 2 - MALLET + 0.001);
  }
});

test('the computer scores on a player who does not move', () => {
  const s = faceOff();
  for (let i = 0; i < 60 * 120 && s.score[1] === 0; i++) play(s, [null, reach(1, ...pcHand(s, 2))], 1 / 60);
  assert.ok(s.score[1] >= 1, `score ${s.score}`);
});
