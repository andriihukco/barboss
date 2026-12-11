import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mirrorBarSpawns } from '../src/game/raid/mirrorbar';
import { ROUND } from '../src/game/raid/round';
import { msgs, rig, toAction, wait, walk } from './roundrig';
const { sites } = mirrorBarSpawns();

test('a human attacker walks to a site, holds the plant, and the device goes off: the attackers win the round', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  assert.equal(g.r.sideOf('atk'), 'atk');
  toAction(g);
  walk(g, 'atk', sites[0]);
  g.r.holding('atk', 'plant');
  wait(g, ROUND.plant + 500);
  assert.ok(g.r.state.planted, 'the device is not down');
  assert.ok(msgs(g, 'def', 'rsite').some((m) => m.state === 'planted' && m.site === 0), 'the defender was not told');
  wait(g, ROUND.fuse + 500);
  assert.equal(g.r.state.phase, 'post');
  assert.deepEqual(g.r.state.score, { a: 1, b: 0 });
  assert.ok(msgs(g, 'def', 'rsite').some((m) => m.state === 'detonated'));
  const last = msgs(g, 'atk', 'rp').at(-1) as { win?: { side: string; why: string; you: boolean } };
  assert.deepEqual(last.win, { side: 'atk', why: 'boom', you: true });
});

test('plant on a spot that is not a site does nothing', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  toAction(g);
  walk(g, 'atk', { x: -10, z: -8 });
  g.r.holding('atk', 'plant');
  wait(g, ROUND.plant + 500);
  assert.equal(g.r.state.planted, null);
});

test('a defender who reaches the device and holds the defuse wins the round', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  toAction(g);
  walk(g, 'atk', sites[1]);
  g.r.holding('atk', 'plant');
  wait(g, ROUND.plant + 300);
  assert.equal(g.r.state.planted?.site, 1);
  g.r.holding('atk', null);
  walk(g, 'def', sites[1]);
  g.r.holding('def', 'defuse');
  wait(g, ROUND.defuse + 500);
  assert.equal(g.r.state.phase, 'post');
  assert.equal(g.r.state.why, 'defused');
  assert.deepEqual(g.r.state.score, { a: 0, b: 1 });
});

test('a defender on the wrong site cannot defuse', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  toAction(g);
  walk(g, 'atk', sites[1]);
  g.r.holding('atk', 'plant');
  wait(g, ROUND.plant + 300);
  g.r.holding('atk', null);
  walk(g, 'def', sites[0]);
  g.r.holding('def', 'defuse');
  wait(g, ROUND.defuse + 500);
  assert.equal(g.r.state.phase, 'action');
  assert.equal(g.r.state.defuse, 0);
});

test('nobody moves while the round is frozen, and a step through a wall or too far is put back', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  const start = g.r.at('atk')!;
  g.r.move('atk', { x: start.x + 1, z: start.z }, g.now);
  assert.deepEqual(g.r.at('atk'), start, 'moved in the pause before the round');
  toAction(g);
  g.r.move('atk', { x: start.x + 20, z: start.z }, g.now);
  assert.deepEqual(g.r.at('atk'), start, 'jumped twenty metres');
  g.r.move('atk', { x: start.x + 1, z: start.z }, g.now + 500);
  g.r.move('atk', { x: -19.9, z: -6 }, g.now + 1000);
  assert.ok(msgs(g, 'atk', 'rb').length >= 2, 'no rollback was sent');
  const p = g.r.at('atk')!;
  assert.ok(Math.hypot(p.x - (start.x + 1), p.z - start.z) < 0.01, 'a step through the wall went through');
});

test('a shot hurts the other team only, and putting the last defender out wins the round', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  toAction(g);
  walk(g, 'atk', { x: -4.5, z: -4.5 });
  walk(g, 'def', { x: 4.5, z: -4.5 });
  const yaw = Math.atan2(9, 0);
  for (let k = 0; k < 80 && g.r.alive('def'); k++) { g.r.fire('atk', yaw, g.now); wait(g, 300); if (k % 12 === 11) { g.r.reload('atk', g.now); wait(g, 1600); } }
  assert.equal(g.r.alive('def'), false, 'the defender survived eighty shots');
  assert.equal(g.r.alive('atk'), true);
  assert.equal(g.r.state.why, 'eliminated');
  assert.deepEqual(g.r.state.score, { a: 1, b: 0 });
  const feed = msgs(g, 'atk', 'rx')[0];
  assert.equal(feed?.killer, 'atk');
  assert.equal(feed?.you, true);
  assert.equal(g.r.state.phase, 'post');
});

test('shots in the pause before a round do nothing', () => {
  const g = rig([['atk', 'a'], ['def', 'b']]);
  g.r.fire('atk', 0, g.now);
  assert.equal(msgs(g, 'def', 'rs').length, 0);
});

test('bots fill both teams to three, and a full team turns a fourth person away', () => {
  const g = rig([['p1', 'a']], true);
  assert.equal(g.r.seats.size, ROUND.team * 2);
  assert.equal([...g.r.seats.values()].filter((s) => s.bot).length, 5);
  assert.equal(g.r.join({ id: 'late', uid: 'u', nick: 'late', send: () => undefined }, 'a'), false);
});

test('a whole match of six bots finishes on its own: the winner has seven round wins, the scores add up, the sides changed', () => {
  const g = rig([], true), first = g.r.sideOf('bot0');
  let ticks = 0;
  while (g.r.state.phase !== 'done' && ticks++ < 20 * 60 * 90) { g.now += 50; g.r.tick(g.now, 0.05); }
  assert.equal(g.r.state.phase, 'done', 'the match did not finish in ninety minutes of play');
  assert.equal(g.over.length, 1, 'the end was announced once');
  const m = g.over[0], st = g.r.state;
  assert.equal(m.score.a + m.score.b, st.round, 'every round has exactly one winner');
  assert.equal(m.score[m.winner], ROUND.winScore);
  assert.ok(st.round >= ROUND.winScore && st.round <= ROUND.maxRounds);
  assert.equal(m.players.length, ROUND.team * 2);
  assert.ok(st.round > ROUND.swapAfter, 'the match ended before the sides could change');
  assert.notEqual(g.r.sideOf('bot0'), first, 'bot0 is on the same side as in round 1');
});

test('bots do not only run out the clock: over a match some round is decided by the device or by the guns', () => {
  const g = rig([], true), why: string[] = [];
  const spy = g.r.state;
  void 0;
  let ticks = 0, lastRound = 0;
  while (spy.phase !== 'done' && ticks++ < 20 * 60 * 90) {
    g.now += 50; g.r.tick(g.now, 0.05);
    if (spy.phase === 'post' && spy.round !== lastRound && spy.why) { lastRound = spy.round; why.push(spy.why); }
  }
  assert.ok(why.some((w) => w !== 'time_out'), `every round timed out: ${why.join(',')}`);
});


test('fog of war: a far body is hidden from the other team, shown when a clear line opens, hidden again behind a wall', () => {
  const g = rig([['a', 'a'], ['d', 'b']]);
  const told = (id: string, t: string, who: string) => g.inbox.get(id)!.filter((m: any) => m.t === t && m.id === who); // eslint-disable-line
  assert.equal(told('d', 'out', 'a').length, 1, 'the people knew each other from the hall: the far one is taken off the screen');
  toAction(g);
  g.inbox.get('d')!.length = 0;
  // Attackers walk out along their own lane until they see the defender's lane end to end.
  const goal = { x: 14, z: g.r.at('d')!.z };
  walk(g, 'a', goal);
  const shown = told('d', 'in', 'a');
  assert.ok(shown.length >= 1, 'the walker came into view');
  assert.ok(told('d', 's', 'a').length > 0, 'and its moves are passed on');
  walk(g, 'a', { x: -26, z: goal.z });
  assert.ok(told('d', 'out', 'a').length >= 1, 'it is taken off the screen again when it walks away');
});
