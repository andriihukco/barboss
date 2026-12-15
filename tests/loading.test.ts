import assert from 'node:assert/strict';
import test from 'node:test';
import { STEPS, span, type Step } from '../src/loading';

test('the loading bar only goes forward: every step starts where the one before it ended', () => {
  let at = 0;
  for (const s of Object.keys(STEPS) as Step[]) {
    const [from, to] = span(s);
    assert.equal(from, at, s); assert.ok(to > from && to < 1, s); assert.ok(STEPS[s][0].length > 3 && STEPS[s][2] > 0, s);
    at = to;
  }
  assert.ok(at >= 0.95, 'the last bit is kept for the opened door');
});
