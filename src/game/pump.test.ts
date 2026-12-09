import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIFT, PUMP, dropPlayer, isBeer, loadLift, openPump, partSpot, pickPart, pumpView, takePump, tickPump, type Pump } from './pump';

const down = (p: { x: number; z: number }) => ({ ...p, floor: 'basement' });
const broken = (): Pump => { const p = openPump(0); assert.equal(tickPump(p, PUMP.first), 'broke'); return p; };
const at = (p: Pump, i: number) => down(partSpot(p.parts[i]));

test('the pump breaks after its time, with three parts in three cells away from the stairs', () => {
  const p = openPump(0);
  assert.equal(tickPump(p, PUMP.first - 1), null);
  assert.equal(tickPump(p, PUMP.first), 'broke');
  assert.equal(new Set(p.parts.map((x) => `${x.col},${x.row}`)).size, PUMP.parts);
  assert.ok(p.parts.every((x) => x.row > 0));
});

test('three parts sent up by the lift mend the pump and name who carried them', () => {
  const p = broken(), now = PUMP.first;
  assert.ok(takePump(p, 'a', now)); assert.ok(takePump(p, 'b', now + 1000)); assert.ok(takePump(p, 'idle', now));
  assert.equal(p.until, now + PUMP.run);
  assert.ok(pickPart(p, 'a', 0, at(p, 0), now));
  assert.ok(pickPart(p, 'a', 1, at(p, 1), now));
  assert.deepEqual(loadLift(p, 'a', down(LIFT), now), { loaded: true });
  assert.ok(pickPart(p, 'b', 2, at(p, 2), now));
  assert.deepEqual(loadLift(p, 'b', down(LIFT), now), { loaded: true, paid: ['a', 'b'] });
  assert.equal(p.broken, false);
  assert.equal(p.next, now + PUMP.again);
});

test('a part is picked up once, by a member, from the cellar and from near', () => {
  const p = broken(), now = PUMP.first, spot = at(p, 0);
  assert.equal(pickPart(p, 'a', 0, spot, now), false, 'has not taken the order');
  takePump(p, 'a', now); takePump(p, 'b', now);
  assert.equal(pickPart(p, 'a', 0, { ...spot, floor: 'ground' }, now), false, 'the floor above');
  assert.equal(pickPart(p, 'a', 0, { ...spot, x: spot.x + PUMP.reach + 0.1 }, now), false, 'too far');
  assert.equal(pickPart(p, 'a', 9, spot, now), false);
  assert.ok(pickPart(p, 'a', 0, spot, now));
  assert.equal(pickPart(p, 'b', 0, spot, now), false, 'already carried');
  assert.equal(loadLift(p, 'b', down(LIFT), now).loaded, false, 'carries nothing');
  assert.equal(loadLift(p, 'a', spot, now).loaded, false, 'not at the lift');
});

test('the order takes no more than four', () => {
  const p = broken();
  for (let i = 0; i < PUMP.team; i++) assert.ok(takePump(p, `p${i}`, PUMP.first));
  assert.equal(takePump(p, 'late', PUMP.first), false);
});

test('time out: the parts move, the order is free again', () => {
  const p = broken(), now = PUMP.first;
  takePump(p, 'a', now); pickPart(p, 'a', 0, at(p, 0), now);
  assert.equal(loadLift(p, 'a', down(LIFT), now + PUMP.run).loaded, false);
  assert.equal(tickPump(p, now + PUMP.run), 'failed');
  assert.deepEqual([p.broken, p.until, p.team.length], [true, 0, 0]);
  assert.ok(p.parts.every((x) => !x.by && !x.loaded));
});

test('somebody who leaves puts their part back and is not paid', () => {
  const p = broken(), now = PUMP.first;
  takePump(p, 'a', now); takePump(p, 'b', now);
  pickPart(p, 'a', 0, at(p, 0), now);
  assert.ok(dropPlayer(p, 'a'));
  assert.equal(pumpView(p, 'b', now).parts[0].state, 'free');
  assert.deepEqual(p.workers, []);
  dropPlayer(p, 'b');
  assert.equal(p.until, 0);
});

test('the barman mends it himself, but not in the middle of a run', () => {
  const p = broken(), late = PUMP.first + PUMP.self;
  takePump(p, 'a', late - 1000);
  assert.equal(tickPump(p, late), null);
  assert.equal(tickPump(p, late - 1000 + PUMP.run), 'failed');
  assert.equal(tickPump(p, late + PUMP.run), 'self');
  assert.equal(p.broken, false);
});

test('beer is everything on the beer shelf and nothing else', () => {
  assert.ok(isBeer('beer-light') && isBeer('cider'));
  assert.equal(isBeer('try-vyshni'), false);
  assert.equal(isBeer('water'), false);
});
