import assert from 'node:assert/strict';
import test from 'node:test';
import { Streets } from '../src/game/cityMap';
import { laneOf, Traffic } from '../src/game/cityTraffic';

const line = [-400, -200, 0, 200, 400];
const net = new Streets(line.flatMap((n) => [{ width: 10, points: line.map((x) => ({ x, z: n })) }, { width: 7, points: line.map((z) => ({ x: n, z })) }]));
const seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const far = { x: 0, z: 0, yaw: 0, speed: 0, half: null };
const run = (t: Traffic, seconds: number, me: Parameters<Traffic['update']>[1] = far, each?: () => void) => { for (let i = 0; i < seconds * 30; i++) { t.update(1 / 30, me); each?.(); } };

test('cars keep to the right of their street, drive on and never jump', () => {
  const t = new Traffic(net, 16, seeded()); let moving = 0, all = 0; run(t, 2);
  let was = new Map(t.cars.map((c) => [c.id, { x: c.x, z: c.z }]));
  run(t, 60, far, () => { for (const c of t.cars) { const w = was.get(c.id); if (w) assert.ok(Math.hypot(c.x - w.x, c.z - w.z) < 1.2); all++; if (c.v > 1) moving++; const s = net.snap(c)!; assert.ok(Math.hypot(s.x - c.x, s.z - c.z) < 4.5, 'on the road'); } was = new Map(t.cars.map((c) => [c.id, { x: c.x, z: c.z }])); });
  assert.equal(t.cars.length, 16); assert.ok(moving / all > 0.9, `${moving / all}`); assert.ok(laneOf(10) > 1 && laneOf(7) > 1);
});
test('a car stops short of somebody in its lane and drives on when they have gone', () => {
  const t = new Traffic(net, 1, seeded()); run(t, 1); const c = t.cars[0]; while (c.s < 20 || c.s > 120) t.update(1 / 30, far); // in the middle of a street, so it cannot turn off
  const me = { x: c.x + Math.sin(c.yaw) * 22, z: c.z + Math.cos(c.yaw) * 22, yaw: 0, speed: 0, half: 0.3 };
  let nearest = Infinity; run(t, 8, me, () => { nearest = Math.min(nearest, Math.hypot(c.x - me.x, c.z - me.z)); });
  assert.ok(c.v < 0.5, `${c.v}`); assert.ok(nearest > c.len / 2 + 0.5, `${nearest}`); run(t, 4); assert.ok(c.v > 3);
});
test('cars far behind are put away and new ones come round the rider', () => {
  const t = new Traffic(net, 8, seeded()); run(t, 1); const old = new Set(t.cars.map((c) => c.id)), me = { ...far, x: 380, z: 380 }; for (const c of t.cars) { c.x = -390; c.z = -390; }
  t.update(1 / 30, me); assert.ok(!t.cars.some((c) => old.has(c.id))); run(t, 4, me); assert.ok(t.cars.length >= 6);
});
