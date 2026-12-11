import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAME_STEP, Halls, RAID_BUDGET, RAID_STEP, type Member } from '../server/halls';
import { RaidRound } from '../server/raidround';
import { PAUSE, RAID_PAUSE, sendPause } from '../src/net/cadence';
import { lcg } from './roundrig';

type Any = any; // eslint-disable-line

test('a body in a raid reports its place at the pace of the browser\'s 100 ms clock, a body in the bar at 300 ms', () => {
  assert.equal(sendPause(false), PAUSE);
  assert.equal(sendPause(true), RAID_PAUSE);
  assert.ok(RAID_PAUSE < 100, 'a pause of 100 ms or more would skip every second tick of a 100 ms clock');
  assert.ok(RAID_PAUSE * 3 < PAUSE + 1 && RAID_PAUSE >= 50);
});

test('a raid is stepped every 50 ms: a round match every step, the extraction game every 200 ms', () => {
  assert.equal(RAID_STEP, 50);
  assert.equal(GAME_STEP, 200);
  const halls = new Halls();
  let now = 1_000_000;
  const run = halls.raids.open(now);
  const rounds: number[] = [], games: number[] = [];
  run.round = { tick: (t: number, dt: number) => { rounds.push(Math.round(dt * 1000)); void t; } } as Any;
  run.game = { tick: (t: number, dt: number) => { games.push(Math.round(dt * 1000)); void t; } } as Any;
  halls.raidTick(now);
  for (let k = 0; k < 20; k++) { now += RAID_STEP; halls.raidTick(now); }
  assert.equal(rounds.length, 21);
  assert.deepEqual(rounds.slice(1), Array(20).fill(50), 'a round match is told 50 ms every step');
  assert.equal(games.length, 6, 'the extraction game steps five times a second: once at the start, then every 200 ms');
  assert.deepEqual(games.slice(1), Array(5).fill(200), 'and is told 200 ms each time');
});

test('a late step does not make the extraction game skip a beat, and a slow one never gives it a huge dt', () => {
  const halls = new Halls();
  let now = 1_000_000;
  const run = halls.raids.open(now), games: number[] = [];
  run.game = { tick: (_t: number, dt: number) => { games.push(dt); } } as Any;
  halls.raidTick(now);
  now += 5000; halls.raidTick(now);
  assert.equal(games.length, 2);
  assert.ok(games[1] <= 0.5, `dt ${games[1]}`);
});

test('a body in a raid has the message budget for ten reports and four shots a second, and a body in the bar does not', () => {
  const halls = new Halls();
  const member = (raid: boolean): Member => {
    const m: Member = { card: { nick: 'x', aura: 0, owned: [] }, id: raid ? 'r' : 'b', uid: 'u', look: {}, last: null, hall: 0, send: () => undefined, budget: raid ? RAID_BUDGET.cap : 12, at: 1_000_000 };
    if (raid) m.raid = { run: 0, last: null, bad: 0, start: { x: 0, z: 0 }, team: 0 } as Any;
    return m;
  };
  const low = (m: Member): number => {
    let min = Infinity, now = 1_000_000;
    // 14 messages a second: a report every 100 ms and a shot every 250 ms, for ten seconds.
    for (let k = 0; k < 140; k++) { now += 1000 / 14; halls.receive(m, '{"t":"x"}', now); min = Math.min(min, m.budget); }
    return min;
  };
  assert.ok(low(member(true)) >= 1, 'a body in a raid ran out of budget');
  assert.ok(low(member(false)) < 1, 'a body in the bar was given a raid budget');
});

test('a round match costs far less than a tick: six bots, a whole match', (t) => {
  const r = new RaidRound({ rnd: lcg(11) }, 1_000_000);
  r.begin();
  const costs: number[] = [];
  let now = 1_000_000, n = 0;
  while (r.state.phase !== 'done' && n++ < 20 * 60 * 90) { now += RAID_STEP; const t0 = performance.now(); r.tick(now, RAID_STEP / 1000); costs.push(performance.now() - t0); }
  assert.equal(r.state.phase, 'done');
  costs.sort((a, b) => a - b);
  const mean = costs.reduce((s, c) => s + c, 0) / costs.length, p99 = costs[Math.floor(costs.length * 0.99)], max = costs.at(-1)!;
  t.diagnostic(`ticks ${costs.length}, mean ${mean.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms, max ${max.toFixed(2)} ms (the step is ${RAID_STEP} ms)`);
  assert.ok(mean < 2, `mean ${mean} ms`);
  assert.ok(p99 < 10, `p99 ${p99} ms`);
});
