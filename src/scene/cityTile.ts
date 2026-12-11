/**
 * Builds Three.js meshes from an OsmTile: one merged building mesh,
 * one merged road mesh, one merged water mesh — max 3 draw calls per tile.
 * No imports from Engine, halls, or barrier.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  type OsmTile,
  type BuildingTile,
  type RoadTile,
  type WaterTile,
  BUILD_RESIDENTIAL,
  BUILD_COMMERCIAL,
  BUILD_INDUSTRIAL,
  SURF_ASPHALT,
  SURF_CONCRETE,
  SURF_PAVING,
  SURF_UNPAVED,
} from '../game/osmTile';
import { streetGeometry, STREET_PLAIN, STREET_SNOW } from './cityStreet';

// ---- module-level temps (rule: allocate nothing per frame) ----
const _cWall  = new THREE.Color();
const _cRoof  = new THREE.Color();
const _cFlat  = new THREE.Color();
const _vDir   = new THREE.Vector3();
const _vPerp  = new THREE.Vector3();

// ---- shared materials: vertex colours + Lambert, never disposed per tile ----
export const buildingMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const roadMat     = new THREE.MeshLambertMaterial({ vertexColors: true });
export const waterMat    = new THREE.MeshLambertMaterial({ vertexColors: true });

// ---- constants ----
const MIN_FOOTPRINT = 12; // m² — skip buildings below this
const MAX_TRIS      = 20_000;
const ROAD_Y        = 0.02; // slightly above ground to avoid z-fighting
const WATER_Y       = 0.01; // below roads
const ROOF_FACTOR   = 0.78; // roof is slightly darker than walls

// ---- colour helpers ----
function bldHex(type: number, winter: boolean): string {
  if (winter) return '#f2efe9'; // cream2 + white tint for snow
  if (type === BUILD_RESIDENTIAL) return '#e6d9c4';
  if (type === BUILD_COMMERCIAL)  return '#c8a27c';
  if (type === BUILD_INDUSTRIAL)  return '#b5b1ab';
  return '#dcd3c6'; // BUILD_GENERIC
}

const ROAD_HEX: Record<number, string> = {
  [SURF_ASPHALT]:  STREET_PLAIN.asphalt,
  [SURF_CONCRETE]: '#b9b6b0',
  [SURF_PAVING]:   '#cfc4b4',
  [SURF_UNPAVED]:  '#b7a888',
};
function roadHex(surface: number, winter: boolean): string {
  if (winter) return '#d4d0c8';
  return ROAD_HEX[surface] ?? '#8e8f8a';
}
function waterHex(winter: boolean): string {
  return winter ? '#7aada0' : '#2a7a9a'; // blue-grey water
}

// ---- building geometry ----
/** One storey of facade is 3.2 m high and one window bay 3 m wide, as in the bar's street. */
const BAY_W = 3, FLOOR_H = 3.2;

/** A tiling facade: a window with a sill on a plain wall. It is white where there is wall, so the wall colour of each building tints it. Roofs sample its plain corner. */
function facadeTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); if (!x) return null;
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#bdb6aa'; x.fillRect(14, 12, 36, 40);   // the frame
  x.fillStyle = '#516f8b'; x.fillRect(17, 15, 30, 31);   // the glass
  x.fillStyle = '#7f9db6'; x.fillRect(17, 15, 30, 9);    // sky in the glass
  x.fillStyle = '#d9d2c4'; x.fillRect(12, 50, 40, 4);    // the sill
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let facade: THREE.Texture | null | undefined;
function facadeMap(): THREE.Texture | null {
  if (facade === undefined) { facade = facadeTexture(); if (facade) { buildingMat.map = facade; buildingMat.needsUpdate = true; } }
  return facade;
}

function buildingGeo(b: BuildingTile, wallColor: string): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(b.w, b.h, b.d);
  const normals = g.getAttribute('normal'), pos = g.getAttribute('position'), uv = g.getAttribute('uv');
  const n = normals.count;
  const c = new Float32Array(n * 3);
  _cWall.set(wallColor);
  _cRoof.set(wallColor).multiplyScalar(ROOF_FACTOR);
  for (let i = 0; i < n; i++) {
    // normal.y > 0.5 identifies the top (roof) face
    const roof = normals.getY(i) > 0.5, floor = normals.getY(i) < -0.5;
    (roof ? _cRoof : _cWall).toArray(c, i * 3);
    if (roof || floor) uv.setXY(i, 0.03, 0.03);
    else if (Math.abs(normals.getX(i)) > 0.5) uv.setXY(i, (pos.getZ(i) + b.d / 2) / BAY_W, (pos.getY(i) + b.h / 2) / FLOOR_H);
    else uv.setXY(i, (pos.getX(i) + b.w / 2) / BAY_W, (pos.getY(i) + b.h / 2) / FLOOR_H);
  }
  g.rotateY(b.yaw).translate(b.x, b.h / 2, b.z);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// ---- road ribbon geometry ----
function roadGeo(road: RoadTile, hex: string): THREE.BufferGeometry | null {
  if (road.points.length < 2) return null;
  const halfW = Math.max(road.width / 2, 0.5); // at least 0.5 m so roads are always visible
  const positions: number[] = [];
  const normals:   number[] = [];
  const cols:      number[] = [];
  const indices:   number[] = [];
  _cFlat.set(hex);
  for (let i = 0; i < road.points.length - 1; i++) {
    const p0 = road.points[i], p1 = road.points[i + 1];
    _vDir.set(p1.x - p0.x, 0, p1.z - p0.z).normalize();
    _vPerp.set(-_vDir.z, 0, _vDir.x);
    const base = positions.length / 3;
    // 4 vertices: (p0-left, p0-right, p1-left, p1-right)
    positions.push(
      p0.x - _vPerp.x * halfW, ROAD_Y, p0.z - _vPerp.z * halfW,
      p0.x + _vPerp.x * halfW, ROAD_Y, p0.z + _vPerp.z * halfW,
      p1.x - _vPerp.x * halfW, ROAD_Y, p1.z - _vPerp.z * halfW,
      p1.x + _vPerp.x * halfW, ROAD_Y, p1.z + _vPerp.z * halfW,
    );
    for (let j = 0; j < 4; j++) {
      normals.push(0, 1, 0);
      _cFlat.toArray(cols, (base + j) * 3);
    }
    // Counter-clockwise seen from above, so the face looks UP: (L0, R0, L1) and (R0, R1, L1). The old order faced down and the ground hid every road.
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal',   new THREE.Float32BufferAttribute(normals,   3));
  g.setAttribute('color',    new THREE.Float32BufferAttribute(cols,      3));
  g.setIndex(indices);
  return g;
}

// ---- water polygon geometry ----
function waterGeo(w: WaterTile, hex: string): THREE.BufferGeometry | null {
  if (w.points.length < 3) return null;
  _cFlat.set(hex);
  // A shape in the XY plane (y = -z), laid flat with rotateX(-PI/2): (x, y, 0) lands on (x, 0, -y) = (x, 0, z) and the face looks up.
  const shape = new THREE.Shape(w.points.map(p => new THREE.Vector2(p.x, -p.z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(0, WATER_Y, 0);
  const n = g.getAttribute('position').count;
  const nArr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) nArr[i * 3 + 1] = 1;
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
  // Vertex colours
  const cArr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) _cFlat.toArray(cArr, i * 3);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
  return g;
}

// ---- public API ----

/**
 * Converts an OsmTile into at most 3 Three.js meshes (buildings, roads, water),
 * all using vertex colours and shared Lambert materials.
 * The returned Group's position is (0,0,0) — apply tilePosition() externally.
 */
export function buildTileMesh(tile: OsmTile, opts: { winter: boolean }): THREE.Group {
  const { winter } = opts;
  const group = new THREE.Group();

  // ---- roads ----
  const rGeos: THREE.BufferGeometry[] = [];
  for (const r of tile.roads) {
    const g = roadGeo(r, roadHex(r.surface, winter));
    if (g) rGeos.push(g);
  }
  const dress = streetGeometry(tile.roads, winter ? STREET_SNOW : STREET_PLAIN);
  if (dress) rGeos.push(dress);
  const roadTris = rGeos.reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0);

  // ---- buildings ----
  const eligible = tile.buildings
    .filter(b => b.w * b.d >= MIN_FOOTPRINT)
    .sort((a, b) => (b.w * b.d) - (a.w * a.d)); // largest footprint first

  const accepted: BuildingTile[] = [];
  let triTotal = roadTris + 300; // the water takes the rest of the tile's share
  let dropped  = 0;
  for (const b of eligible) {
    if (triTotal + 12 > MAX_TRIS) { dropped++; }
    else { triTotal += 12; accepted.push(b); }
  }
  if (dropped > 0) {
    console.warn(`[cityTile] triangle cap: dropped ${dropped} buildings (${triTotal} tris in tile)`);
  }

  facadeMap();
  const bGeos = accepted.map(b => buildingGeo(b, bldHex(b.type, winter)));
  if (bGeos.length) {
    const merged = mergeGeometries(bGeos);
    bGeos.forEach(g => g.dispose());
    if (merged) {
      const mesh = new THREE.Mesh(merged, buildingMat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false; mesh.name = 'buildings';
      group.add(mesh);
    }
  }

  if (rGeos.length) {
    const merged = mergeGeometries(rGeos);
    rGeos.forEach(g => g.dispose());
    if (merged) {
      const mesh = new THREE.Mesh(merged, roadMat);
      mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'roads';
      group.add(mesh);
    }
  }

  // ---- water ----
  const wGeos: THREE.BufferGeometry[] = [];
  for (const w of tile.water) {
    const g = waterGeo(w, waterHex(winter));
    if (g) wGeos.push(g);
  }
  if (wGeos.length) {
    const merged = mergeGeometries(wGeos);
    wGeos.forEach(g => g.dispose());
    if (merged) {
      const mesh = new THREE.Mesh(merged, waterMat);
      mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'water';
      group.add(mesh);
    }
  }

  return group;
}

/** Disposes geometries owned by a tile group. Does NOT dispose the shared materials. */
export function disposeTile(group: THREE.Group): void {
  for (const child of group.children) {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      // buildingMat / roadMat / waterMat are shared — never dispose them here
    }
  }
}

/** Total triangle count across all meshes in the tile group. */
export function tileTriangles(group: THREE.Group): number {
  let n = 0;
  for (const child of group.children) {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry;
      if (geo.index) {
        n += geo.index.count / 3;
      } else {
        n += geo.getAttribute('position').count / 3;
      }
    }
  }
  return n;
}
