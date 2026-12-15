import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { CitySolids } from '../src/game/citySolids';
import { decodeTile, TILE_SIZE_M, type BuildingTile, type OsmTile, type RoadTile } from '../src/game/osmTile';
import { CityRide } from '../src/scene/CityRide';
import { buildTileMesh } from '../src/scene/cityTile';
import { BoxGeometry, BufferAttribute } from 'three';
import { styleOf } from '../src/scene/cityFacade';
import { placeHouses, slice } from '../src/scene/cityHouses';
import { createNav, FAR, outOfCity, PROPS, ROAD } from '../src/game/layout';

const house = (o: Partial<BuildingTile> = {}): BuildingTile => ({ x: 0, z: 20, w: 20, d: 10, h: 12, yaw: 0, type: 0, ...o });
const road = (width: number, ...points: [number, number][]): RoadTile => ({ points: points.map(([x, z]) => ({ x, z })), width, surface: 1 });
const city = (buildings: BuildingTile[], roads: RoadTile[] = []) => { const s = new CitySolids(); s.add('a', buildings, roads, 0, 0); return s; };

test('a wall stops a rider who meets it head-on, at any frame rate', () => {
  for (const step of [0.05, 0.65, 40]) {
    const s = city([house()]); let at = { x: 0, z: 0 };
    for (let d = 0; d < 40; d += step) at = s.move(at, 0, step);
    assert.ok(at.z > 14 && at.z < 15, `step ${step}: stopped at ${at.z}`); assert.equal(at.x, 0);
  }
});

test('a rider slides along a wall, straight or turned, and rides on past its corner', () => {
  for (const yaw of [0, 0.5, -0.5]) {
    const s = city([house({ yaw })]); let at = { x: -4, z: 0 };
    for (let i = 0; i < 400; i++) { at = s.move(at, 0.08, 0.1); assert.ok(s.free(at.x, at.z)); }
    assert.ok(at.z > 30, `yaw ${yaw}: got past, z ${at.z}`);
  }
});

test('a turned building is solid where it is drawn', () => {
  // The drawn box is turned with three.js rotateY: its long side points to (cos, -sin).
  const s = city([house({ x: 0, z: 0, w: 40, d: 4, yaw: 0.6 })]), on = (k: number) => [Math.cos(0.6) * k, -Math.sin(0.6) * k] as const;
  assert.equal(s.free(...on(18)), false); assert.equal(s.free(...on(-18)), false);
  assert.equal(s.free(on(18)[0], -on(18)[1]), true, 'the mirrored place is open');
});

test('a street through a building stays open; a footpath does not', () => {
  const ride = (width: number) => { const s = city([house()], [road(width, [0, 0], [0, 60])]); let at = { x: 0, z: 0 }; for (let i = 0; i < 400; i++) at = s.move(at, 0, 0.1); return at.z; };
  assert.ok(ride(6) > 39); assert.ok(ride(2) < 15);
});

test('a tile that is gone takes its walls with it', () => {
  const s = city([house()]); assert.equal(s.free(0, 20), false); s.remove('a'); assert.equal(s.free(0, 20), true);
});

const settle = () => new Promise((ok) => setImmediate(ok));
test('a rider who turns up inside a building goes on from the nearest street', async () => {
  const tile: OsmTile = { version: 1, originLat: 50, originLon: 30, scale: 1, buildings: [house({ x: 100, z: 100, w: 30, d: 30 })], roads: [road(8, [0, 60], [200, 60])], water: [] };
  const ride = new CityRide({ loader: async (z, x) => (z === 0 && x === 0 ? tile : null), clock: () => 0 });
  ride.setRiderPos(100, 100); for (let i = 0; i < 6; i++) await settle();
  ride.update(0.016, { forward: 0, turn: 0 });
  assert.deepEqual(ride.riderPos, { x: 100, z: 60 });
  ride.dispose();
});

const ROOT = 'server/osm-prebuilt', dir = readdirSync(ROOT, { withFileTypes: true }).find((e) => e.isDirectory())!.name;
const read = (z: number, x: number): OsmTile | null => { const f = join(ROOT, dir, `${z}_${x}.tile`); if (!existsSync(f)) return null; const b = readFileSync(f); return decodeTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };

test('the real Kyiv: random rides never end inside a house and are never trapped', () => {
  const s = new CitySolids(), starts: { x: number; z: number }[] = [];
  for (let z = -3; z < 3; z++) for (let x = -3; x < 3; x++) {
    const t = read(z, x); if (!t) continue;
    const g = buildTileMesh(t, { winter: false }), solid = g.userData.solid as { buildings: BuildingTile[]; roads: RoadTile[] };
    s.add(`${z}:${x}`, solid.buildings, solid.roads, x * TILE_SIZE_M, z * TILE_SIZE_M);
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) starts.push(s.street((rnd() - 0.5) * 800, (rnd() - 0.5) * 800)!);
  let trapped = 0;
  for (const a of starts) {
    let best = 0;
    for (let k = 0; k < 8; k++) {
      let at = a;
      for (let i = 0; i < 90; i++) at = s.move(at, Math.sin((k * Math.PI) / 4) * 0.2, Math.cos((k * Math.PI) / 4) * 0.2);
      assert.ok(s.free(at.x, at.z)); best = Math.max(best, Math.hypot(at.x - a.x, at.z - a.z));
    }
    if (best < 5) trapped++;
  }
  assert.equal(trapped, 0);
});

test('a house over a street stands on pillars and stops nobody; its neighbour is solid', () => {
  const over = house({ x: 100, z: 100, w: 30, d: 14 }), beside = house({ x: 40, z: 60, w: 12, d: 12 }), low = house({ x: 160, z: 100, w: 10, d: 10, h: 3 }), roads = [road(8, [100, 0], [100, 200]), road(8, [160, 0], [160, 200])];
  const g = buildTileMesh({ version: 1, originLat: 50, originLon: 30, scale: 1, buildings: [over, beside, low], roads, water: [] }, { winter: false });
  assert.deepEqual((g.userData.solid as { buildings: BuildingTile[] }).buildings, [beside]);
  const pos = (g.children.find((c) => c.name === 'buildings') as import('three').Mesh).geometry.getAttribute('position');
  // Nothing of the raised house hangs lower than the ground floor over the street itself.
  for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getX(i) - 100) < 5 && Math.abs(pos.getZ(i) - 100) < 20) assert.ok(pos.getY(i) >= 3.5);
  for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getX(i) - 160) > 6, 'a low house over a street is not drawn');
  // A wide road under the corners: no pillar stands in it.
  const wide = buildTileMesh({ version: 1, originLat: 50, originLon: 30, scale: 1, buildings: [over], roads: [road(40, [100, 0], [100, 200])], water: [] }, { winter: false });
  const all = (wide.children.find((c) => c.name === 'buildings') as import('three').Mesh).geometry.getAttribute('position');
  for (let i = 0; i < all.count; i++) assert.ok(all.getY(i) >= 3.5, 'no pillar in the road');
});

test('house models line the walls on a car road, as high as the map says, and none stands in the road', () => {
  const b = house({ x: 100, z: 100, w: 24, d: 12, h: 16 }), other = house({ x: 100, z: 60, w: 24, d: 12, h: 16 });
  const all = placeHouses([b, other], new Set(), [road(8, [0, 114], [200, 114])], 5, 9), row = all.filter((h) => Math.abs(h.yaw) < 1e-6);
  assert.ok(all.every((h) => h.z > 90), 'the side walls by the road get models too, the far house none');
  assert.equal(row.length, 4, 'four models of 6 m on the side of the road');
  for (const h of row) { assert.ok(Math.abs(h.z - 106.3) < 0.01); assert.ok(Math.abs(h.sy * (3.45 + 0.6 + h.floors * 3.05) - 16) < 1e-6); }
  assert.equal(placeHouses([b], new Set([b]), [road(8, [0, 114], [200, 114])], 5, 9).length, 0, 'a house over a street has its pillars instead');
  assert.equal(placeHouses([b], new Set(), [road(3, [0, 114], [200, 114])], 5, 9).length, 0, 'a path is no street');
  assert.deepEqual(styleOf(b, 5, 9), styleOf({ ...b }, 5, 9));
});

test('a model is cut at the floors: nothing sticks out of the slice', () => {
  const g = slice(new BoxGeometry(2, 10, 2).translate(0, 5, 0).deleteAttribute('uv').setAttribute('color', new BufferAttribute(new Float32Array(72), 3)), 3, 6, 0), p = g.getAttribute('position');
  let top = 0;
  for (let i = 0; i < p.count; i++) { assert.ok(p.getY(i) >= -1e-6 && p.getY(i) <= 3 + 1e-6 && p.getZ(i) >= -1e-6); top = Math.max(top, p.getY(i)); }
  assert.ok(Math.abs(top - 3) < 1e-6);
});

test('a parked car stops a rider on the street, not one above it, and not the giant', () => {
  const s = new CitySolids(); s.add('0:0', [], [road(10, [0, 50], [200, 50])], 0, 0, [{ x: 50, z: 50, w: 2, d: 4, yaw: 0, h: 1.5 }]);
  assert.equal(s.free(50, 50), false); assert.equal(s.free(50, 50, 9), true); assert.equal(s.free(50, 50, 0, false), true);
  const p = s.nearby(50, 50)!; assert.ok(s.free(p.x, p.z));
});

test('a roof carries a rider who comes down on it, and a low rider still meets the wall', () => {
  const s = new CitySolids(); s.add('0:0', [house({ x: 50, z: 50, w: 20, d: 20, h: 12 })], [], 0, 0);
  assert.equal(s.roof(50, 50), 12); assert.equal(s.roof(50, 50, 5), 0); assert.equal(s.free(50, 50, 12), true); assert.equal(s.free(50, 50, 8), false);
});

test('a rider comes back from the city to free ground on the pavement, facing the bar', () => {
  const nav = createNav(0);
  for (const from of [{ x: 12.7, z: 7.8, yaw: Math.PI / 2 }, { x: 12.7, z: 12, yaw: Math.PI / 2 }, { x: 12.7, z: 19 + FAR, yaw: Math.PI / 2 }, { x: -12, z: 7, yaw: -Math.PI / 2 }]) {
    const p = outOfCity(nav, from);
    assert.ok(nav.isFree(p.x, p.z), JSON.stringify(p)); assert.ok(p.z < ROAD.z0 || p.z > ROAD.z1, 'not on the road');
    assert.ok(Math.sign(Math.sin(p.yaw)) === -Math.sign(Math.sin(from.yaw)), 'turned round');
    for (const q of PROPS) if (q.model === 'planter-box' || q.model === 'street-bench') assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 1, `clear of ${q.model}`);
  }
});
