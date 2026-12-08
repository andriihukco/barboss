import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR_HEIGHT, floorAtLevel, floorSeenAt, landingFor, navForFloor, nearStairs, nextLevel, stairAngle, stairEntry, stairLift, stairSpot, stairWay, stairWayFrom, stairYaw, stepUnder, type InteriorFloor } from './interior';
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

test('walking into the foot steps onto the stairs, from the front only, and the right way', () => {
  const at = (floor: InteriorFloor) => ({ x: 0, z: STAIR_CENTER.z + 0.85 + (floor === 'ground' ? 0 : 0.1) });
  assert.equal(stairEntry(at('upper'), 'upper', 0, -1), -1);
  assert.equal(stairEntry(at('basement'), 'basement', 0, -1), 1);
  assert.equal(stairEntry(at('ground'), 'ground', 0, -1), 0, 'straight in asks which way');
  assert.equal(stairEntry(at('ground'), 'ground', 0.7, -0.7), 0, 'in towards the hole asks too: nobody falls to the cellar by accident');
  assert.equal(stairEntry({ x: -0.7, z: STAIR_CENTER.z + 0.5 }, 'ground', 1, 0), null, 'walking along the corridor past the foot');
  assert.equal(stairEntry(at('ground'), 'ground', 0, 1), null, 'walking away');
  assert.equal(stairEntry({ x: 0, z: -11 }, 'upper', 0, -1), null, 'too far');
});

test('by hand the hero walks from one floor level to the next, and the way from mid-stairs ends on the landing', () => {
  assert.equal(nextLevel(0, 1), FLOOR_HEIGHT.upper); assert.equal(nextLevel(0, -1), FLOOR_HEIGHT.basement);
  assert.equal(nextLevel(1.2, -1), 0); assert.equal(nextLevel(FLOOR_HEIGHT.upper, 1), null);
  assert.equal(floorAtLevel(-3.8), 'basement'); assert.equal(floorAtLevel(1), null);
  const way = stairWayFrom(1.7, 'upper');
  assert.equal(way[0].y, 1.7); assert.deepEqual({ x: way.at(-1)!.x, z: way.at(-1)!.z }, landingFor('upper'));
  for (const y of [-3, 0.5, 2.2]) { const s = stairSpot(y), up = stairYaw(y, 1), down = stairYaw(y, -1); assert.ok(Math.abs(Math.abs(up - down) - Math.PI) < 1e-9 || Math.abs(Math.abs(up - down) - Math.PI) > 2 * Math.PI - 1e-6, `opposite at ${y}`); assert.equal(s.y, y); }
});

test('nobody walks through the column or a step at head height, nor over the hole upstairs; the corridor still leads past the stairs', () => {
  const ground = navForFloor('ground'), cellar = navForFloor('basement'), upper = navForFloor('upper');
  for (const nav of [ground, cellar]) { assert.ok(!nav.isFree(STAIR_CENTER.x, STAIR_CENTER.z), 'column'); assert.ok(!nav.isFree(STAIR_CENTER.x - 0.5, STAIR_CENTER.z), 'west, steps at head height'); }
  assert.ok(!upper.isFree(0, -13.2), 'hole'); assert.ok(upper.isFree(0, -12.2), 'in front of the rail');
  assert.ok(ground.path({ x: -5, z: -13.4 }, { x: 5, z: -13.4 }).length > 0, 'corridor west to east');
  assert.equal(stepUnder(0, STAIR_CENTER.z + 0.6), 0, 'the foot is level with the floor');
  assert.ok(stairLift(-0.4, STAIR_CENTER.z + 0.55, 'ground') > 0, 'the low steps beside the foot are stood on');
});

test('the ground floor is open over the flight down: nobody walks into the hole, and from the landing the way up and the way down are both a push away', () => {
  const ground = navForFloor('ground'), land = landingFor('ground');
  assert.ok(ground.isFree(land.x, land.z), 'the landing');
  for (const z of [-12.8, -13.6, -14.4]) assert.ok(!ground.isFree(STAIR_CENTER.x + 0.5, z), `hole at z ${z}`);
  assert.equal(stairEntry(land, 'ground', 0, -1), 0, 'north from the landing asks up or down');
  assert.equal(stairEntry(land, 'ground', 0.7, -0.7), 0, 'north-east, into the hole, asks too');
  assert.equal(stairEntry(land, 'ground', -0.3, -0.96), 0, 'a little west of north (the camera turned) still steps on');
  for (const x of [-1, 1]) assert.equal(stairEntry({ x, z: -12.2 }, 'ground', 0, -1), 0, `from the ${x < 0 ? 'left' : 'right'} of the bay`);
  assert.equal(stairEntry(land, 'ground', -1, -0.2), null, 'west, along the corridor');
  const way = stairWay('ground', 'basement');
  assert.ok(way.slice(1, 8).every((p) => p.x >= STAIR_CENTER.x - 1e-9), 'the first steps down are inside the hole, east of the foot');
});

test('the corridor wall steps back into a bay at the foot of the stairs, and only there', () => {
  const ground = navForFloor('ground');
  for (const [x, z] of [[-1, -11.5], [0, -11.5], [1, -11.5], [-1, -12.4], [1.1, -12.3]]) assert.ok(ground.isFree(x, z), `bay at ${x},${z}`);
  for (const [x, z] of [[2.5, -12], [3, -11.5], [0, -10.6]]) assert.ok(!ground.isFree(x, z), `wall or room behind at ${x},${z}`);
  assert.ok(nearStairs({ x: 0.8, z: -11.4 }, 'ground'), 'the whole bay is at the stairs');
});

test('every floor is a stop on the stairs: its step-off point is walkable and leads into the floor', () => {
  for (const floor of ['ground', 'upper', 'basement'] as const) {
    const nav = navForFloor(floor), off = stairWayFrom(FLOOR_HEIGHT[floor] + (floor === 'upper' ? -1 : 1), floor).at(-1)!;
    assert.equal(off.y, FLOOR_HEIGHT[floor], `${floor} level`);
    assert.ok(nav.isFree(off.x, off.z), `${floor}: steps off onto free floor`);
    const far = floor === 'ground' ? { x: 5, z: -13.4 } : { x: 0, z: -2 };
    assert.ok(nav.path(off, far).length > 0, `${floor}: from the stairs into the floor`);
    assert.equal(floorSeenAt(FLOOR_HEIGHT[floor] + 1.2), floor, `${floor}: seen from the landing`);
  }
});
