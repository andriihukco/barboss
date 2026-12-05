import assert from 'node:assert/strict';
import test from 'node:test';
import { HALL_TARGET, Halls, type Member } from '../server/halls';

const member = (id: string): Member => ({ card: { nick: null, aura: 0, owned: [] }, id, uid: id, look: {}, last: null, hall: 0, send: () => undefined, budget: 12, at: Date.now() });
const sizes = (h: Halls) => h.list().map((x) => x.people);

test('players fill a hall up to the target, then a new hall opens', () => {
  const halls = new Halls();
  for (let i = 0; i < HALL_TARGET; i++) halls.join(member(`a${i}`));
  assert.deepEqual(sizes(halls), [HALL_TARGET]);
  halls.join(member('next'));
  assert.deepEqual(sizes(halls), [HALL_TARGET, 1]);
});

test('100, 200 and 1000 players make about 10, 20 and 100 halls', () => {
  for (const [n, rooms] of [[100, 10], [200, 20], [1000, 100]] as const) {
    const halls = new Halls();
    for (let i = 0; i < n; i++) halls.join(member(`p${i}`));
    assert.equal(halls.list().length, rooms); assert.ok(sizes(halls).every((s) => s === HALL_TARGET));
  }
});

test('somebody who leaves a full hall leaves a gap that the emptiest hall below the target does not fill first', () => {
  const halls = new Halls(), people = Array.from({ length: 25 }, (_, i) => member(`p${i}`));
  for (const p of people) halls.join(p); // 10 + 10 + 5
  halls.leave(people[0]);                  // hall 1 has 9
  halls.join(member('late'));              // the emptiest hall below the target is hall 3 (5 people)
  assert.deepEqual(sizes(halls), [9, 10, 6]);
});

test('a hall that empties gives its number to the next one that opens', () => {
  const halls = new Halls(), a = member('a'), b = member('b');
  halls.join(a); halls.leave(a); halls.join(b);
  assert.deepEqual(halls.list(), [{ hall: 1, people: 1 }]);
});
