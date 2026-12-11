import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bounceOff } from './ricochet';
import { ray } from './shoot';
import { MIRROR_SEED } from './arena';
import { mirrorBarWalls } from './mirrorbar';

const wall = { x: 10, z: 0, w: 0.4, d: 20 };

test('a shot at a wall at 45 degrees comes back at 45 degrees, keeping its way along the wall', () => {
  const b = bounceOff([wall], { x: 0, z: 0 }, Math.PI / 4, Math.hypot(9.8, 9.8));
  assert.ok(b);
  assert.ok(Math.abs(b.at.x - 9.8) < 0.1 && Math.abs(b.at.z - 9.8) < 0.1);
  assert.ok(Math.sin(b.yaw) < 0 && Math.cos(b.yaw) > 0, 'it should go back (-x) and on (+z)');
  assert.ok(Math.abs(Math.sin(b.yaw) + Math.cos(b.yaw)) < 1e-9 || Math.abs(Math.abs(Math.sin(b.yaw)) - Math.abs(Math.cos(b.yaw))) < 1e-9);
});

test('a shot straight at a wall comes straight back; one at a wall facing the other way bounces off the right face', () => {
  const b = bounceOff([wall], { x: 0, z: 0 }, Math.PI / 2, 9.8);
  assert.ok(b && Math.abs(Math.sin(b.yaw) + 1) < 1e-9);
  const top = { x: 0, z: -5, w: 20, d: 0.4 };
  const c = bounceOff([top], { x: 0, z: 0 }, Math.atan2(1, -1), Math.hypot(4.8, 4.8));
  assert.ok(c && Math.sin(c.yaw) > 0 && Math.cos(c.yaw) > 0, 'a wall across z flips z, not x');
});

test('no bounce when no wall is where the shot ends', () => {
  assert.equal(bounceOff([wall], { x: 0, z: 0 }, Math.PI / 4, 3), null);
  assert.equal(bounceOff([wall], { x: 0, z: 0 }, -Math.PI / 2, 5), null);
});

test('on the real map a bounce starts in free air and carries on', () => {
  const from = { x: -10, z: -8 }, yaw = Math.PI / 3, first = ray(MIRROR_SEED, from, yaw, 60, []);
  const b = bounceOff(mirrorBarWalls(), from, yaw, first.wall);
  assert.ok(b);
  const second = ray(MIRROR_SEED, b.at, b.yaw, 60, []);
  assert.ok(second.wall > 0.5, 'the bounced shot starts inside a wall');
});
