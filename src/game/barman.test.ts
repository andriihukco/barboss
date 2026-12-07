import assert from 'node:assert/strict';
import test from 'node:test';
import { AWAY_AT_LEAST, BACK_AFTER, behindCounter, counterOf, nextErrand, shouldReturn } from './barman';
import { KEEPER } from './layout';

test('only a player on the barman\'s spot keeps the counter', () => {
  assert.equal(behindCounter(KEEPER), true);
  assert.equal(behindCounter({ x: KEEPER.x + 0.5, z: KEEPER.z }), true);
  assert.equal(behindCounter({ x: KEEPER.x, z: KEEPER.z + 1.7 }), false, 'a guest at the counter is in front of it');
});

test('errands never repeat and a drink needs a free seat', () => {
  for (let i = 0; i < 200; i++) {
    const r = Math.random, last = (['smoke', 'stroll', 'bus', 'drink'] as const)[i % 4];
    assert.notEqual(nextErrand(last, r, true), last);
    assert.notEqual(nextErrand(null, r, false), 'drink');
  }
  const seen = new Set(Array.from({ length: 400 }, () => nextErrand(null, Math.random, true)));
  assert.deepEqual([...seen].sort(), ['bus', 'drink', 'smoke', 'stroll']);
});

test('he comes back when the bell rings or the counter has stood empty, never while somebody keeps it', () => {
  assert.equal(shouldReturn(true, true, 999, 999), false);
  assert.equal(shouldReturn(false, true, 0, AWAY_AT_LEAST - 1), false, 'not straight after leaving');
  assert.equal(shouldReturn(false, true, 0, AWAY_AT_LEAST), true);
  assert.equal(shouldReturn(false, false, BACK_AFTER - 1, 99), false);
  assert.equal(shouldReturn(false, false, BACK_AFTER, 99), true);
});

test('the bell shows only for an empty counter', () => {
  assert.equal(counterOf('duty', false), null);
  assert.equal(counterOf('away', true), null);
  assert.equal(counterOf('away', false), 'empty');
  assert.equal(counterOf('coming', false), 'coming');
  assert.equal(counterOf('bus', false), 'bus');
});
