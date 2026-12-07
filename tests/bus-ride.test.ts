import assert from 'node:assert/strict';
import test from 'node:test';
import { RIDE_SECONDS, speedAt } from '../src/scene/busride';

test('the bus pulls away from a standstill, runs, and stops at the other stop', () => {
  assert.equal(speedAt(0), 0);
  assert.ok(speedAt(0.5) > 10, 'full speed in the middle of the ride');
  assert.equal(speedAt(1), 0);
  for (let k = 0; k < 0.2; k += 0.02) assert.ok(speedAt(k + 0.02) >= speedAt(k), 'never slows while pulling away');
  assert.ok(RIDE_SECONDS >= 15 && RIDE_SECONDS <= 30, 'long enough to look out of the window, short enough not to bore');
  assert.equal(speedAt(-0.2), 0, 'before it leaves, the bus stands');
});

test('on a low seat the body sits on it, feet on the floor, not floating at bar-stool height', async () => {
  const { lowSit, LOW_SEAT } = await import('../src/models/Animator');
  const stand = 0.86, thigh = 0.25;
  const chair = lowSit(0.46, stand, thigh);
  assert.ok(Math.abs(chair.hips - (stand - thigh)) < 1e-9, 'level thighs on a chair');
  assert.ok(chair.hips - 0.46 < 0.2, 'the hips rest on the seat, not a hand above it');
  assert.equal(chair.angle, 0);
  const sofa = lowSit(0.52, stand, thigh);
  assert.ok(sofa.hips >= 0.52 + 0.12 - 1e-9 && sofa.angle > 0, 'a higher seat lifts the hips and slopes the thighs down');
  // With the shins upright, the knee drop along the thigh is what keeps the feet on the floor.
  assert.ok(Math.abs(sofa.hips - thigh * Math.sin(sofa.angle) - (stand - thigh)) < 1e-9);
  assert.ok(LOW_SEAT < 0.7, 'saddles (0.7 m and up) and bar stools keep their own pose');
});
