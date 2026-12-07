import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR_HEIGHT, floorSeenAt, landingFor, stairAngle, stairWay, type InteriorFloor } from './interior';
import { STAIR_CENTER } from './floor-layout';

const pairs: [InteriorFloor, InteriorFloor][] = [['ground', 'upper'], ['ground', 'basement'], ['upper', 'ground'], ['basement', 'upper'], ['upper', 'basement']];

test('the stairs way starts on the floor left, ends on the floor reached, and climbs or falls steadily', () => {
  for (const [from, to] of pairs) {
    const way = stairWay(from, to), first = way[0], last = way.at(-1)!;
    assert.equal(first.y, FLOOR_HEIGHT[from], `${from}→${to} start`);
    assert.equal(last.y, FLOOR_HEIGHT[to], `${from}→${to} end`);
    if (to !== 'ground') assert.deepEqual({ x: last.x, z: last.z }, landingFor(to));
    const up = FLOOR_HEIGHT[to] > FLOOR_HEIGHT[from];
    for (let i = 1; i < way.length; i++) assert.ok(up ? way[i].y >= way[i - 1].y : way[i].y <= way[i - 1].y, `${from}→${to} step ${i}`);
  }
});

test('on the spiral the hero keeps clear of the column and turns once a floor, the top step facing the landing', () => {
  const way = stairWay('ground', 'upper'), spiral = way.slice(1, -2);
  for (const p of spiral) assert.ok(Math.abs(Math.hypot(p.x - STAIR_CENTER.x, p.z - STAIR_CENTER.z) - 0.465) < 1e-9);
  for (const y of [-3.8, 0, 3.8]) { const a = stairAngle(y); assert.ok(Math.abs(Math.cos(a)) < 1e-9 && Math.sin(a) > 0.99, `south at ${y}`); }
  assert.ok(Math.abs(stairAngle(3.8) - stairAngle(0) - 2 * Math.PI) < 1e-9);
});

test('the floor seen is the one under the eyes', () => {
  assert.equal(floorSeenAt(1.5), 'ground');
  assert.equal(floorSeenAt(3.9), 'upper');
  assert.equal(floorSeenAt(-0.5), 'basement');
});
