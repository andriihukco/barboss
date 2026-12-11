import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUND, newMatch, sideOf, stepRound, teamOn, type RoundEvent, type RoundInput, type RoundState } from './round';

const idle: RoundInput = { atk: 3, def: 3, planter: null, defuser: null };
/** Runs the machine in 100 ms steps for `ms`, with `inp` held, from `t0`; returns the moment reached and everything that happened. */
function run(s: RoundState, inp: RoundInput, t0: number, ms: number): { t: number; ev: RoundEvent[] } {
  const ev: RoundEvent[] = [];
  let t = t0;
  for (let k = 0; k < ms / 100; k++) { t += 100; ev.push(...stepRound(s, inp, t, 0.1)); }
  return { t, ev };
}
const toAction = (s: RoundState, t0 = 0): number => run(s, idle, t0, ROUND.prep + 100).t;

test('the sides: team a attacks until round 6, then defends, and the other team the reverse', () => {
  assert.equal(sideOf('a', 1), 'atk'); assert.equal(sideOf('b', 1), 'def');
  assert.equal(sideOf('a', 6), 'atk'); assert.equal(sideOf('a', 7), 'def'); assert.equal(sideOf('b', 7), 'atk'); assert.equal(sideOf('b', 13), 'atk');
  for (const r of [1, 6, 7, 13]) assert.equal(sideOf(teamOn('atk', r), r), 'atk');
});

test('a round starts frozen, and opens after the pause', () => {
  const s = newMatch(0);
  assert.equal(s.phase, 'prep');
  const { ev } = run(s, idle, 0, ROUND.prep + 100);
  assert.deepEqual(ev.map((e) => e.t), ['action']);
  assert.equal(s.phase, 'action');
});

test('holding the plant for four seconds puts the device down; letting go starts over', () => {
  const s = newMatch(0); let t = toAction(s);
  const hold: RoundInput = { ...idle, planter: { id: 'p1', site: 0 } };
  let r = run(s, hold, t, 3000); t = r.t;
  assert.equal(s.planted, null);
  r = run(s, idle, t, 200); t = r.t;
  assert.deepEqual(r.ev.map((e) => e.t), ['plant_stop']);
  assert.equal(s.plant, 0);
  r = run(s, hold, t, ROUND.plant + 200); t = r.t;
  assert.equal((s.planted as RoundState['planted'])?.site, 0);
  assert.ok(r.ev.some((e) => e.t === 'planted'));
});

test('a plant passed from one attacker to another does not carry its progress over', () => {
  const s = newMatch(0); let t = toAction(s);
  t = run(s, { ...idle, planter: { id: 'p1', site: 1 } }, t, 3000).t;
  run(s, { ...idle, planter: { id: 'p2', site: 1 } }, t, 3000);
  assert.equal(s.planted, null);
});

test('the device goes off after its fuse and the attackers win the round', () => {
  const s = newMatch(0); let t = toAction(s);
  t = run(s, { ...idle, planter: { id: 'p1', site: 0 } }, t, ROUND.plant + 200).t;
  const { ev } = run(s, idle, t, ROUND.fuse + 200);
  const end = ev.find((e) => e.t === 'end');
  assert.deepEqual(end && { w: (end as { winner: string }).winner, why: (end as { why: string }).why }, { w: 'atk', why: 'boom' });
  assert.deepEqual(s.score, { a: 1, b: 0 });
});

test('five seconds of defuse wins the round for the defence; a break resets it', () => {
  const s = newMatch(0); let t = toAction(s);
  t = run(s, { ...idle, planter: { id: 'p1', site: 0 } }, t, ROUND.plant + 200).t;
  t = run(s, { ...idle, defuser: { id: 'd1' } }, t, 3000).t;
  t = run(s, idle, t, 200).t;
  assert.equal(s.defuse, 0);
  const { ev } = run(s, { ...idle, defuser: { id: 'd1' } }, t, ROUND.defuse + 200);
  assert.ok(ev.some((e) => e.t === 'end' && e.why === 'defused' && e.winner === 'def'));
  assert.deepEqual(s.score, { a: 0, b: 1 });
});

test('a defuse that would end after the fuse loses to the fuse', () => {
  const s = newMatch(0); let t = toAction(s);
  t = run(s, { ...idle, planter: { id: 'p1', site: 0 } }, t, ROUND.plant + 200).t;
  t = run(s, idle, t, ROUND.fuse - 2000).t;
  const { ev } = run(s, { ...idle, defuser: { id: 'd1' } }, t, 3000);
  assert.ok(ev.some((e) => e.t === 'end' && e.why === 'boom'));
});

test('time runs out with nothing planted: the defence wins; a plant under way when it does is lost', () => {
  const s = newMatch(0); const t = toAction(s);
  const { ev } = run(s, idle, t, ROUND.action + 200);
  assert.ok(ev.some((e) => e.t === 'end' && e.why === 'time_out' && e.winner === 'def'));
  const q = newMatch(0); let u = toAction(q);
  u = run(q, idle, u, ROUND.action - 2000).t;
  const r = run(q, { ...idle, planter: { id: 'p1', site: 0 } }, u, 3000);
  assert.equal(q.planted, null);
  assert.ok(r.ev.some((e) => e.t === 'end' && e.why === 'time_out'));
});

test('putting out a side ends the round; if the device is down, only the defenders\' end or the defuse does', () => {
  const s = newMatch(0); const t = toAction(s);
  assert.ok(run(s, { ...idle, def: 0 }, t, 100).ev.some((e) => e.t === 'end' && e.winner === 'atk' && e.why === 'eliminated'));
  const q = newMatch(0); let u = toAction(q);
  assert.ok(run(q, { ...idle, atk: 0 }, u, 100).ev.some((e) => e.t === 'end' && e.winner === 'def'));
  const w = newMatch(0); u = toAction(w);
  u = run(w, { ...idle, planter: { id: 'p1', site: 0 } }, u, ROUND.plant + 200).t;
  assert.equal(run(w, { ...idle, atk: 0 }, u, 1000).ev.some((e) => e.t === 'end'), false, 'a device that is down goes on ticking');
  assert.ok(run(w, { ...idle, atk: 0, def: 0 }, u + 1000, 100).ev.some((e) => e.t === 'end' && e.winner === 'atk'));
  const x = newMatch(0); u = toAction(x);
  assert.ok(run(x, { atk: 0, def: 0, planter: null, defuser: null }, u, 100).ev.some((e) => e.t === 'end' && e.winner === 'def'), 'both out: the defence');
});

test('between rounds there is a pause, then the next round; the sides change after round 6', () => {
  const s = newMatch(0); let t = 0;
  for (let round = 1; round <= ROUND.swapAfter; round++) {
    t = toAction(s, t);
    const r = run(s, { ...idle, def: 0 }, t, 100); t = r.t;
    assert.equal(s.phase, 'post');
    const next = run(s, idle, t, ROUND.post + 100); t = next.t;
    const n = next.ev.find((e) => e.t === 'next') as { round: number; swap: boolean } | undefined;
    assert.deepEqual(n, { t: 'next', round: round + 1, swap: round === ROUND.swapAfter });
  }
  assert.equal(s.round, 7);
  assert.deepEqual(s.score, { a: 6, b: 0 });
});

test('a full 13-round match always has one winner with seven wins', () => {
  for (const attackerWins of [true, false]) {
    const s = newMatch(0); let t = 0, done: RoundEvent | undefined;
    for (let k = 0; k < 20 && s.phase !== 'done'; k++) {
      t = toAction(s, t);
      t = run(s, attackerWins ? { ...idle, def: 0 } : { ...idle, atk: 0 }, t, 100).t;
      const r = run(s, idle, t, ROUND.post + 100); t = r.t;
      done ??= r.ev.find((e) => e.t === 'done');
    }
    assert.equal(s.phase, 'done');
    assert.ok(done);
    assert.equal(s.score[s.matchWinner!], ROUND.winScore);
    // Whoever wins every round as the same side takes six in the first half and the seventh on the last round of the second.
    assert.equal(s.round, ROUND.maxRounds);
    assert.equal(s.matchWinner, attackerWins ? 'b' : 'a');
    assert.deepEqual(s.score, attackerWins ? { a: 6, b: 7 } : { a: 7, b: 6 });
  }
});
