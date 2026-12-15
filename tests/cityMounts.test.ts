import assert from 'node:assert/strict';
import test from 'node:test';
import { placeProps, CityProps, propSolids } from '../src/scene/cityProps';
import { driveOf, halfOf, isMount, kindIn, offText, onText } from '../src/scene/cityMounts';
import { CitySolids } from '../src/game/citySolids';
import { SURF_ASPHALT } from '../src/game/osmTile';

const roads = [60, 140].map((z) => ({ points: [{ x: -300, z }, { x: 500, z }], width: 12, surface: SURF_ASPHALT })), props = placeProps({ roads, buildings: [] });

test("the vehicles of the bar's street and parked cars stand in the city, and each can be ridden", () => {
  const mounts = props.filter((p) => isMount(p.key)), kinds = new Set(mounts.map((p) => kindIn(p.key)));
  assert.ok(kinds.size >= 4, [...kinds].join()); assert.ok(kinds.has(null), 'cars too');
  for (const p of mounts) { assert.ok(driveOf(p.key).kmh > driveOf(null).kmh, p.key); assert.ok(halfOf(p.key) > 0.3); assert.ok(onText(p.key) && offText(p.key)); }
  const cars = placeProps({ roads: [...roads, { ...roads[0], points: roads[0].points.map((p) => ({ x: p.x + 2, z: p.z + 3 })) }], buildings: [] }).filter((p) => isMount(p.key) && !kindIn(p.key));
  for (const a of cars) for (const b of cars) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) >= 9, 'room to drive off');
  assert.ok(!isMount('street-tree') && !isMount('street-bench'));
});
test('a car that was taken is gone from its place, also when its tile comes back, and stands where it was left', () => {
  const c = new CityProps(null, false, 40), here = c.add('0:0', props, 200, 0), car = props.find((p) => isMount(p.key) && !kindIn(p.key))!, p = c.nearest(200 + car.x + 1, car.z)!;
  assert.equal(p.key, car.key); assert.equal(here.length, props.length); c.take(p); assert.notEqual(c.nearest(200 + car.x, car.z), p);
  c.remove('0:0'); assert.equal(c.add('0:0', props, 200, 0).length, props.length - 1);
  c.leave({ ...p, x: -50, z: -50 }); assert.equal(c.nearest(-49, -50)?.key, car.key); assert.equal(c.left.length, 1);
});
test('a taken car blocks nobody any more, and one that drives blocks while it is there', () => {
  const s = new CitySolids(), car = props.find((p) => isMount(p.key) && !kindIn(p.key))!; s.add('t', [], roads, 0, 0, propSolids([car]));
  assert.equal(s.free(car.x, car.z), false); s.take(car.x, car.z); assert.equal(s.free(car.x, car.z), true);
  s.setMoving([{ x: 50, z: 60, yaw: 0, w: 1.9, d: 4.6, h: 1.5 }]); assert.equal(s.free(50, 60), false); assert.equal(s.free(50, 60, 3), true, 'flown over'); assert.equal(s.free(50, 60, 0, false), true, 'the giant');
  s.setMoving([]); assert.equal(s.free(50, 60), true);
});
