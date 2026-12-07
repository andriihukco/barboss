import assert from 'node:assert/strict';
import test from 'node:test';
import { BUS_CYCLE_MS, BUS_DWELL_MS, BUS_RIDE_MS, arrivalOf, boardingOpen, busAt, countdown, doorsOpen, timetable } from './bus';
import { CYCLE_MS, signalAt } from './lights';
import { boardLines } from '../scene/busstop';

test('the timetable is the same for everybody: a function of the clock alone', () => {
  for (const ms of [0, 4999, 5000, 19999, 20000, 123456789, 1765130000000]) assert.deepEqual(busAt(ms), busAt(ms));
  const t = busAt(1765130000000);
  assert.ok(t.arrive % BUS_CYCLE_MS === 5000 && t.depart - t.arrive === BUS_DWELL_MS);
});

test('a bus stands 15 s with its doors open, leaves on green for the cars, and nobody gets on once the doors shut', () => {
  const base = 1765130000000 - (1765130000000 % BUS_CYCLE_MS);
  assert.equal(busAt(base + 4999).at, 'road');
  assert.equal(busAt(base + 5000).at, 'stop');
  assert.equal(busAt(base + 19999).at, 'stop');
  assert.equal(busAt(base + 20000).at, 'road');
  assert.ok(!doorsOpen(base + 5100) && doorsOpen(base + 6000) && !doorsOpen(base + 19500));
  assert.ok(boardingOpen(base + 10000) && !boardingOpen(base + 18800) && !boardingOpen(base + 30000));
  assert.equal(CYCLE_MS, BUS_CYCLE_MS, 'the bus cycle is the lights cycle, so the buses meet the lights in the same phase every time');
  assert.equal(signalAt(busAt(base + 6000).depart).cars, 'green', 'the far bus crosses the zebra on green as it leaves');
  assert.notEqual(signalAt(busAt(base + 6000).arrive - 7000).cars, 'red', 'the near bus comes over the zebra on green or amber');
});

test('a ride ends when the next bus arrives at the other stop, and the stop board counts down to it', () => {
  const base = 1765130000000 - (1765130000000 % BUS_CYCLE_MS), dep = busAt(base + 8000).depart;
  assert.equal(arrivalOf(dep), dep + BUS_RIDE_MS);
  assert.equal(busAt(arrivalOf(dep)).at, 'stop', 'it arrives exactly when the timetable has a bus standing at the stops');
  const rows = timetable(0, base + 30000, 3);
  assert.equal(rows.length, 3); assert.equal(rows[0].to, 'біля парку'); assert.equal(timetable(1, base, 1)[0].to, 'біля бару');
  assert.equal(rows[1].arrive - rows[0].arrive, BUS_CYCLE_MS);
  assert.ok(rows[0].arrive > base + 30000, 'on the road: the next one is still to come');
  assert.equal(timetable(0, base + 8000, 1)[0].arrive, base + 5000, 'at the stop: the one standing there comes first');
  assert.equal(countdown(0), '0:00'); assert.equal(countdown(7001), '0:08'); assert.equal(countdown(83000), '1:23'); assert.equal(countdown(-5), '0:00');
  assert.deepEqual(boardLines(0, base + 30000), { to: 'до «біля парку»', main: 'Прибуде через', big: '0:15', later: 'Далі: через 0:55, через 1:35' });
  assert.equal(boardLines(1, base + 8000).main, 'Посадка');
});
