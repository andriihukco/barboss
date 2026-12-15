import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import {
  buildTileMesh, disposeTile, tileTriangles,
  buildingMat, roadMat, waterMat,
} from '../src/scene/cityTile';
import { type OsmTile, BUILD_GENERIC, BUILD_RESIDENTIAL, BUILD_COMMERCIAL, SURF_ASPHALT } from '../src/game/osmTile';

// ---- fixture tile for all tests ----
const BASE_TILE: OsmTile = {
  version: 1, originLat: 50.45, originLon: 30.52, scale: 1,
  buildings: [
    { x:  30, z:  30, w: 20, d: 15, h: 12, yaw: 0,   type: BUILD_GENERIC },      // 300 m²
    { x:  80, z:  60, w: 25, d: 18, h: 20, yaw: 0.3, type: BUILD_RESIDENTIAL },   // 450 m²
    { x: 140, z:  90, w: 30, d: 22, h: 10, yaw: 0,   type: BUILD_COMMERCIAL },    // 660 m²
    { x: 190, z: 190, w:  2, d:  2, h:  3, yaw: 0,   type: BUILD_GENERIC },      // 4 m² — too small
  ],
  roads: [
    { points: [{ x: 0, z: 100 }, { x: 200, z: 100 }], width: 10, surface: SURF_ASPHALT },
  ],
  water: [
    { points: [{ x: 140, z: 120 }, { x: 180, z: 120 }, { x: 180, z: 160 }, { x: 140, z: 160 }] },
  ],
};

function meshByName(group: THREE.Group, name: string): THREE.Mesh | undefined {
  return group.children.find(c => c.name === name) as THREE.Mesh | undefined;
}

// ---- building mesh ----

test('buildTileMesh: returns a THREE.Group with building, road and water meshes', () => {
  const group = buildTileMesh(BASE_TILE, { winter: false });
  assert.ok(group instanceof THREE.Group);
  assert.ok(meshByName(group, 'buildings'), 'has buildings mesh');
  assert.ok(meshByName(group, 'roads'),     'has roads mesh');
  assert.ok(meshByName(group, 'water'),     'has water mesh');
  disposeTile(group);
});

test('buildings with footprint < 12 m² are dropped', () => {
  // Without the road: a house over a street gets pillars, which would blur the count.
  const group = buildTileMesh({ ...BASE_TILE, roads: [] }, { winter: false });
  const bld = meshByName(group, 'buildings')!;
  // 3 buildings pass (footprints 300, 450, 660 m²); 1 is too small (4 m²)
  // A roof and four walls = 10 triangles → 30 total; the shop fronts are a mesh of their own
  const tris = bld.geometry.index!.count / 3;
  assert.equal(tris, 30, `expected 30 triangles for 3 buildings, got ${tris}`);
  disposeTile(group);
});

test('tileTriangles counts correctly', () => {
  const group = buildTileMesh(BASE_TILE, { winter: false });
  const n = tileTriangles(group);
  assert.ok(n > 0, 'at least some triangles');
  assert.ok(n <= 20_000, `total ${n} must not exceed cap`);
  disposeTile(group);
});

// ---- triangle cap ----

test('triangle cap: drops smallest buildings and warns when hit', () => {
  // 2 500 buildings × 12 tris = 30 000 > 20 000 cap
  const bigTile: OsmTile = {
    ...BASE_TILE,
    buildings: Array.from({ length: 2500 }, (_, i) => ({
      x: (i % 50) * 4, z: Math.floor(i / 50) * 4,
      w: 4, d: 4, h: 10, yaw: 0, type: BUILD_GENERIC,
    })),
  };

  const msgs: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => { msgs.push(String(args[0])); };

  const group = buildTileMesh(bigTile, { winter: false });

  console.warn = origWarn;

  const tris = tileTriangles(group);
  assert.ok(tris <= 20_000, `capped tile has ${tris} tris, expected ≤ 20 000`);
  assert.ok(msgs.some(m => m.includes('[cityTile]')), 'should warn when cap is hit');
  disposeTile(group);
});

// ---- dispose ----

test('disposeTile: does not throw', () => {
  const group = buildTileMesh(BASE_TILE, { winter: false });
  assert.doesNotThrow(() => disposeTile(group));
  // calling twice must also be safe (geometry.dispose() is idempotent)
  assert.doesNotThrow(() => disposeTile(group));
});

// ---- winter vs summer colours ----

test('winter and summer produce different building vertex colours', () => {
  const summer = buildTileMesh(BASE_TILE, { winter: false });
  const winter  = buildTileMesh(BASE_TILE, { winter: true  });

  const sc = meshByName(summer, 'buildings')!.geometry.getAttribute('color');
  const wc = meshByName(winter,  'buildings')!.geometry.getAttribute('color');

  let differ = false;
  for (let i = 0; i < sc.count; i++) {
    if (sc.getX(i) !== wc.getX(i)) { differ = true; break; }
  }
  assert.ok(differ, 'summer and winter building colours must differ');

  disposeTile(summer);
  disposeTile(winter);
});

// ---- shared materials are not disposed ----

test('disposeTile does not fire dispose on shared materials', () => {
  // Three.js Material fires a 'dispose' event when mat.dispose() is called.
  // Listen for it; if it fires, the tile logic is incorrectly releasing shared assets.
  const group = buildTileMesh(BASE_TILE, { winter: false });
  let fired = false;
  const handler = () => { fired = true; };
  buildingMat.addEventListener('dispose', handler);
  roadMat.addEventListener('dispose', handler);
  waterMat.addEventListener('dispose', handler);

  disposeTile(group);

  buildingMat.removeEventListener('dispose', handler);
  roadMat.removeEventListener('dispose', handler);
  waterMat.removeEventListener('dispose', handler);

  assert.ok(!fired, 'shared materials must not receive a dispose event when a tile is released');
});

/** Every triangle of a flat mesh must look up: a face that looks down is culled from above and the road or pond is not seen at all. */
/** No triangle looks down. Kerb faces stand upright, so they pass when `upright` is set. */
function allFacesUp(mesh: THREE.Mesh, upright = false): boolean {
  const g = mesh.geometry, pos = g.getAttribute('position'), idx = g.getIndex();
  const n = idx ? idx.count : pos.count, at = (i: number) => (idx ? idx.getX(i) : i);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, at(i)); b.fromBufferAttribute(pos, at(i + 1)); c.fromBufferAttribute(pos, at(i + 2));
    e1.subVectors(b, a); e2.subVectors(c, a);
    const y = e1.cross(e2).y;
    if (upright ? y < -1e-6 : y <= 0) return false;
  }
  return n > 0;
}

test('roads and water face up so they are seen from above', () => {
  const g = buildTileMesh(BASE_TILE, { winter: false });
  assert.ok(allFacesUp(meshByName(g, 'roads')!, true), 'road triangles look down');
  assert.ok(allFacesUp(meshByName(g, 'water')!), 'water triangles look down');
});
