import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF_X, HALF_Z, SITE_R, mirrorBarBlocked, mirrorBarSpawns, mirrorBarWalls, siteAt } from './mirrorbar';
import { rayRect, clear, ray } from './shoot';
import { MIRROR_SEED, connected, raidBlocked, raidWalls, spawns } from './arena';
import { cellAt } from '../maze';
import type { Point } from '../logic';

const BODY = 0.4, STEP = 0.5;
const { atk, def, sites } = mirrorBarSpawns();

/** Walking distance, in half-metre steps, from `from` to every cell a body can reach. */
function distances(from: Point): Map<string, number> {
  const key = (i: number, j: number): string => `${i},${j}`;
  const seen = new Map<string, number>([[key(Math.round(from.x / STEP), Math.round(from.z / STEP)), 0]]);
  const todo: [number, number][] = [[Math.round(from.x / STEP), Math.round(from.z / STEP)]];
  for (let n = 0; n < todo.length; n++) {
    const [i, j] = todo[n], d = seen.get(key(i, j))!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(i + di, j + dj);
      if (!seen.has(k) && !mirrorBarBlocked((i + di) * STEP, (j + dj) * STEP, BODY)) { seen.set(k, d + 1); todo.push([i + di, j + dj]); }
    }
  }
  return seen;
}
const at = (m: Map<string, number>, p: Point): number | undefined => m.get(`${Math.round(p.x / STEP)},${Math.round(p.z / STEP)}`);

test('the map is 60 by 40 metres and nothing leaves it', () => {
  assert.equal(HALF_X * 2, 60);
  assert.equal(HALF_Z * 2, 40);
  for (const [x, z] of [[HALF_X + 1, 0], [-HALF_X - 1, 0], [0, HALF_Z + 1], [0, -HALF_Z - 1], [HALF_X, 0], [0, HALF_Z]]) assert.ok(mirrorBarBlocked(x, z), `${x},${z} is open`);
  assert.ok(!mirrorBarBlocked(0, 10));
});

test('the map is a mirror of itself across z = 0: every wall has its reflection', () => {
  const walls = mirrorBarWalls(), same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  for (const r of walls) assert.ok(walls.some((o) => same(o.x, r.x) && same(o.z, -r.z) && same(o.w, r.w) && same(o.d, r.d)), `no reflection of ${JSON.stringify(r)}`);
});

test('three bodies a side begin in free ground, and both sites are free and lie in the defenders\' half', () => {
  assert.equal(atk.length, 3);
  assert.equal(def.length, 3);
  for (const p of [...atk, ...def, ...sites]) assert.ok(!mirrorBarBlocked(p.x, p.z, BODY), `${p.x},${p.z} is blocked`);
  for (const p of atk) assert.ok(p.x < -HALF_X / 2);
  for (const p of def) assert.ok(p.x > HALF_X / 2);
  for (const s of sites) assert.ok(s.x > 0);
  assert.equal(sites[0].x, sites[1].x);
  assert.equal(sites[0].z, -sites[1].z);
});

test('every spawn walks to every spawn and to both sites', () => {
  for (const from of [...atk, ...def]) {
    const m = distances(from);
    for (const to of [...atk, ...def, ...sites]) assert.notEqual(at(m, to), undefined, `${from.x},${from.z} cannot reach ${to.x},${to.z}`);
  }
});

test('the two sites are the same walk from the attackers and from the defenders', () => {
  const a = distances(atk[1]), d = distances(def[1]);
  assert.equal(at(a, sites[0]), at(a, sites[1]));
  assert.equal(at(d, sites[0]), at(d, sites[1]));
});

test('no spawn sees an enemy spawn along a straight line', () => {
  for (const a of atk) for (const b of def) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), dir = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
    assert.ok(mirrorBarWalls().some((r) => { const t = rayRect(a, dir, r); return t !== null && t < len; }), `${a.z} sees ${b.z}`);
  }
});

test('a site is a site within its radius, and only there', () => {
  assert.equal(siteAt(sites[0]), 0);
  assert.equal(siteAt(sites[1]), 1);
  assert.equal(siteAt({ x: sites[0].x + SITE_R - 0.1, z: sites[0].z }), 0);
  assert.equal(siteAt({ x: 0, z: 0 }), -1);
});

test('the arena answers for the hand-made map by its reserved seed, and agrees with the map itself', () => {
  for (let x = -31; x <= 31; x += 0.7) for (let z = -21; z <= 21; z += 0.7) assert.equal(raidBlocked(MIRROR_SEED, x, z, 0.3), mirrorBarBlocked(x, z, 0.3));
  assert.deepEqual(spawns(MIRROR_SEED), [atk[1], def[1]]);
});

test('every wall is handed out by the rooms it crosses, and a room hands out only walls that touch it', () => {
  const given = new Set<object>();
  for (let i = -6; i <= 6; i++) for (let j = -4; j <= 4; j++) for (const r of raidWalls(MIRROR_SEED, { i, j })) given.add(r);
  for (const r of mirrorBarWalls()) assert.ok(given.has(r), `${JSON.stringify(r)} is in no room`);
  for (const r of raidWalls(MIRROR_SEED, cellAt(0, 0))) assert.ok(Math.abs(r.x) < 3.4 + r.w / 2 && Math.abs(r.z) < 3.4 + r.d / 2);
});

test('a shot stops at the middle block, and flies free down an open lane', () => {
  assert.equal(clear(MIRROR_SEED, { x: -8, z: 0 }, { x: 8, z: 0 }), false);
  assert.equal(clear(MIRROR_SEED, { x: -26, z: 19 }, { x: 26, z: 19 }), true);
  assert.ok(ray(MIRROR_SEED, { x: -8, z: 0 }, Math.PI / 2, 40, []).wall < 6);
});

test('the arena\'s flood walks the hand-made map from the attackers\' base to every spawn and both sites', () => {
  for (const p of [...atk, ...def, ...sites]) assert.ok(connected(MIRROR_SEED, p.x, p.z), `${p.x},${p.z}`);
  assert.equal(connected(MIRROR_SEED, 0, 0), false);
});
