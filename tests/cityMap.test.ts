import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { along, buildCityMap, decodeCityMap, encodeCityMap, far, Streets, type At } from '../src/game/cityMap';
import { decodeTile, RIDE_RADIUS_M } from '../src/game/osmTile';

const road = (width: number, ...points: [number, number][]) => ({ width, points: points.map(([x, z]) => ({ x, z })) });
const length = (w: At[]) => w.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - w[i].x, p.z - w[i].z), 0);

test('the route follows the streets, the short way, and only where they meet', () => {
  // A square block with a long way round, a footpath across it, and a street that meets nothing.
  const s = new Streets([road(7, [0, 0], [100, 0], [100, 100]), road(7, [0, 0], [0, 300], [100, 300], [100, 100]), road(3, [0, 0], [100, 100]), road(7, [500, 500], [600, 500])]);
  const w = s.route({ x: 10, z: 4 }, { x: 96, z: 90 })!;
  assert.deepEqual(w[0], { x: 10, z: 0 }); assert.deepEqual(w.at(-1), { x: 100, z: 90 }); assert.equal(length(w), 180);
  assert.ok(Math.hypot(s.snap({ x: 550, z: 500 })!.x - 550) > 100, 'a street that cannot be reached is not offered');
  assert.deepEqual(s.route({ x: 20, z: 0 }, { x: 60, z: 0 }), [{ x: 20, z: 0 }, { x: 60, z: 0 }]);
  const a = along(w, { x: 60, z: 8 }); assert.equal(a.off, 8); assert.equal(a.left, 130);
  assert.equal(new Streets([]).route({ x: 0, z: 0 }, { x: 1, z: 1 }), null);
});
test('distances read well', () => { assert.equal(far(3), '10 м'); assert.equal(far(234), '230 м'); assert.equal(far(1260), '1,3 км'); });

test('the map of Kyiv: every road once, small to send, and any two places joined by a way', () => {
  const dir = 'server/osm-prebuilt/____', tiles = readdirSync(dir).flatMap((f) => { const m = /^(-?\d+)_(-?\d+)\.tile$/.exec(f); if (!m) return []; const b = readFileSync(`${dir}/${f}`); return [{ tz: +m[1], tx: +m[2], tile: decodeTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer) }]; });
  const m = buildCityMap(tiles), buf = encodeCityMap(m), back = decodeCityMap(buf);
  assert.equal(new Set(m.roads.map((r) => JSON.stringify(r.points))).size, m.roads.length); assert.ok(buf.byteLength < 300_000, `${buf.byteLength}`);
  assert.deepEqual([back.roads.length, back.water.length, back.houses.length], [m.roads.length, m.water.length, m.houses.length]);
  assert.ok(Math.abs(back.roads[5].points[0].x - m.roads[5].points[0].x) <= 0.13 && Math.abs(back.houses[7].w - m.houses[7].w) <= 0.13);
  const s = new Streets(back.roads); assert.ok(s.size > 3000, `${s.size}`);
  let slow = 0;
  for (let i = 0; i < 40; i++) {
    const p = (k: number) => ({ x: Math.cos(i * k) * 1500, z: Math.sin(i * k * 1.7) * 1200 }), a = p(1.3), b = p(2.9), t = performance.now(), w = s.route(a, b); slow = Math.max(slow, performance.now() - t);
    assert.ok(w && w.length > 1, `${i}`); const f = s.snap(a)!, g = s.snap(b)!, air = Math.hypot(f.x - g.x, f.z - g.z);
    assert.ok(length(w) >= air - 1 && length(w) < air * 4 + 1200, `${i}: ${length(w)} for ${air}`); for (const q of w) assert.ok(Math.hypot(q.x, q.z) < RIDE_RADIUS_M);
  }
  console.log({ bytes: buf.byteLength, nodes: s.size, slowestMs: Math.round(slow) });
  assert.ok(slow < 150, `${slow}`);
});
