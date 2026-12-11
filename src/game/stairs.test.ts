import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLIGHTS, FLOOR_HEIGHT, flightLength, COIL_HALF, landingFor, navForFloor, nearStairs, stairAt, stairEntry, stairPoint, stairTrip, type InteriorFloor } from './interior';

const links: [InteriorFloor, InteriorFloor][] = [['ground', 'upper'], ['ground', 'basement'], ['upper', 'ground'], ['basement', 'ground']];

test('two stairs on the ground floor, one only up and one only down, opposite each other', () => {
  const [up, down, ...rest] = FLIGHTS.filter((f) => f.floor === 'ground');
  assert.equal(rest.length, 0);
  assert.ok(up.rise > 0 && up.to === 'upper');
  assert.ok(down.rise < 0 && down.to === 'basement');
  assert.ok(up.x < -2 && down.x > 2 && Math.abs(up.x + down.x) < 1e-9, 'they face each other across the hall');
  for (const floor of ['upper', 'basement'] as const) assert.deepEqual(FLIGHTS.filter((f) => f.floor === floor).map((f) => f.to), ['ground']);
});

test('a trip leaves by one flight and comes off the matching one onto the landing', () => {
  for (const [from, to] of links) {
    const trip = stairTrip(from, to)!, up = FLOOR_HEIGHT[to] > FLOOR_HEIGHT[from];
    assert.equal(trip.first[0].y, FLOOR_HEIGHT[from], `${from}→${to} start`);
    assert.ok(up ? trip.first[1].y > trip.first[0].y : trip.first[1].y < trip.first[0].y, `${from}→${to} sets off the right way`);
    const last = trip.then.at(-1)!, land = landingFor(to);
    assert.deepEqual(last, { x: land.x, y: FLOOR_HEIGHT[to], z: land.z }, `${from}→${to} end`);
    const gone = trip.first.at(-1)!;
    assert.ok(Math.abs(gone.y - trip.jump.y) < 0.1, `${from}→${to}: the height is the same either side of the change (${gone.y} / ${trip.jump.y})`);
    assert.equal(trip.onto, to === 'ground' ? 'rail' : 'floor');
    for (const p of [...trip.first, trip.jump, ...trip.then]) assert.ok(Math.abs(p.y) <= 3.8, 'a height the server passes on');
  }
  assert.equal(stairTrip('upper', 'basement'), null);
  assert.equal(stairTrip('basement', 'upper'), null);
});

test('walking north into a flight takes it; walking past or away does not', () => {
  for (const f of FLIGHTS) {
    const at = { x: f.x, z: f.foot + 0.3 };
    assert.equal(stairEntry(at, f.floor, 0, -1), f.to, `${f.floor}→${f.to}`);
    assert.equal(stairEntry(at, f.floor, 0.5, -0.87), f.to, 'with the camera turned a little');
    assert.equal(stairEntry(at, f.floor, 1, 0), null, 'along the corridor');
    assert.equal(stairEntry(at, f.floor, 0, 1), null, 'away');
    assert.equal(stairAt({ x: f.x, z: f.foot + 2 }, f.floor), null, 'too far');
  }
  const land = landingFor('ground');
  assert.equal(stairAt(land, 'ground'), null, 'on the landing neither is chosen for the player');
  assert.equal(stairEntry({ x: 0, z: -13 }, 'ground', 0, -1), null, 'between the two');
  assert.ok(!nearStairs(land, 'ground'));
});

test('nobody walks through a flight, its first step can be walked to, and the corridor still leads past both', () => {
  for (const f of FLIGHTS) {
    const nav = navForFloor(f.floor), front = { x: f.x, z: f.foot + 0.9 }, middle = stairPoint(f, 0.4);
    assert.ok(!nav.isFree(middle.x, middle.z), `${f.floor}→${f.to}: the flight is solid`);
    assert.ok(nav.isFree(front.x, front.z), `${f.floor}→${f.to}: its first step`);
    assert.ok(nav.path(landingFor(f.floor), front).length > 0, `${f.floor}→${f.to}: reached from the landing`);
  }
  const ground = navForFloor('ground'), end = ground.path({ x: -5, z: -13.4 }, { x: 5, z: -13.4 }).at(-1)!;
  assert.ok(Math.hypot(end.x - 5, end.z + 13.4) < 0.5, 'corridor west to east');
});

test('the corridor south wall is flat: nobody can stand south of it', () => {
  const ground = navForFloor('ground');
  for (const [x, z] of [[-1.2, -13], [1.2, -13], [-6, -13.7], [6, -13.7]]) assert.ok(ground.isFree(x, z), `corridor at ${x},${z}`);
  for (const [x, z] of [[-1.2, -11.5], [0, -11.5], [1.2, -11.5], [2.5, -12], [3, -11.5], [0, -9.6]]) assert.ok(!ground.isFree(x, z), `wall or room behind at ${x},${z}`);
});

test('the ground stairs wind round a shaft: a long, even walk that never jumps', () => {
  for (const f of FLIGHTS.filter((x) => x.floor === 'ground')) {
    const way = stairTrip('ground', f.to)!.first;
    let len = 0;
    for (let i = 1; i < way.length; i++) { const step = Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z); assert.ok(step < 0.4, `${f.to}: a step of ${step} m`); len += step; }
    assert.ok(len > 9 && len < 13, `${f.to}: ${len} m is about ten seconds at a stair pace`);
    assert.ok(way.every((p) => p.z <= f.foot + 1e-6), 'the way goes north of the first step only');
    assert.ok(Math.abs(way.at(-1)!.y - (FLOOR_HEIGHT.ground + f.rise)) < 1e-6, 'ends at the full height');
  }
});

test('a lighter flame can only come from a bought lighter', async () => {
  const { lighterOf } = await import('./smoking');
  assert.equal(lighterOf({}), 'matches');
  assert.equal(lighterOf({ 'lighter-clip': 1 }), 'lighter-clip');
});

test('the ground stairs are tall: they climb a whole floor, with room for a hero\'s head over the turn below', () => {
  const [up, down] = FLIGHTS.filter((f) => f.floor === 'ground');
  assert.equal(up.rise, FLOOR_HEIGHT.upper);
  assert.equal(down.rise, FLOOR_HEIGHT.basement);
  for (const f of [up, down]) assert.ok(Math.abs(f.rise) / f.coil!.turns >= 2.4, 'height over one turn');
});

test('walking into a coil from the pad and from a little to the side takes it, with no wall before the first step', () => {
  const nav = navForFloor('ground');
  for (const f of FLIGHTS.filter((x) => x.coil)) {
    for (const dx of [-1.2, -0.6, 0, 0.6, 1.2]) {
      const at = { x: f.x + dx, z: f.foot + 0.8 };
      assert.ok(nav.isFree(at.x, at.z), `${f.to}: free in front at ${dx}`);
      assert.equal(stairEntry({ x: at.x, z: f.foot + 0.6 }, 'ground', 0, -1), f.to, `${f.to}: taken from ${dx} to the side`);
    }
    assert.ok(flightLength(f) > COIL_HALF);
  }
});
