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
  SURF_ASPHALT,
  SURF_CONCRETE,
  SURF_PAVING,
  SURF_UNPAVED,
} from '../game/osmTile';
import { color } from '../ui/tokens';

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
  if (type === BUILD_RESIDENTIAL) return color.cream2;
  if (type === BUILD_COMMERCIAL)  return color.wood2;
  return color.cream; // BUILD_GENERIC and BUILD_INDUSTRIAL
}

const ROAD_HEX: Record<number, string> = {
  [SURF_ASPHALT]:  '#2d2d30',
  [SURF_CONCRETE]: '#c0bbb4',
  [SURF_PAVING]:   '#b09880',
  [SURF_UNPAVED]:  '#8a6848',
};
function roadHex(surface: number, winter: boolean): string {
  if (winter) return '#d4d0c8';
  return ROAD_HEX[surface] ?? '#3a3830';
}
function waterHex(winter: boolean): string {
  return winter ? '#7aada0' : color.leaf;
}

// ---- building geometry ----
function buildingGeo(b: BuildingTile, wallColor: string): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(b.w, b.h, b.d).rotateY(b.yaw).translate(b.x, b.h / 2, b.z);
  const normals = g.getAttribute('normal');
  const n = normals.count;
  const c = new Float32Array(n * 3);
  _cWall.set(wallColor);
  _cRoof.set(wallColor).multiplyScalar(ROOF_FACTOR);
  for (let i = 0; i < n; i++) {
    // normal.y > 0.5 identifies the top (roof) face; rotateY keeps ny === 1 for top
    (normals.getY(i) > 0.5 ? _cRoof : _cWall).toArray(c, i * 3);
  }
  g.deleteAttribute('uv');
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
    // CCW winding when viewed from above
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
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
  // Build a Shape in the 2-D XY plane then lay it flat.
  // Using moveTo(p.x, p.z) in shape space: rotateX(+PI/2) maps (x, y, 0) → (x, 0, y),
  // so shape.y = tile.z — no negation needed for positions.
  const shape = new THREE.Shape(w.points.map(p => new THREE.Vector2(p.x, p.z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(Math.PI / 2);
  g.translate(0, WATER_Y, 0);
  // rotateX(+PI/2) flips the ShapeGeometry normal to (0,-1,0); override to (0,1,0).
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

  // ---- buildings ----
  const eligible = tile.buildings
    .filter(b => b.w * b.d >= MIN_FOOTPRINT)
    .sort((a, b) => (b.w * b.d) - (a.w * a.d)); // largest footprint first

  const accepted: BuildingTile[] = [];
  let triTotal = 0;
  let dropped  = 0;
  for (const b of eligible) {
    if (triTotal + 12 > MAX_TRIS) { dropped++; }
    else { triTotal += 12; accepted.push(b); }
  }
  if (dropped > 0) {
    console.warn(`[cityTile] triangle cap: dropped ${dropped} buildings (${triTotal} tris in tile)`);
  }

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

  // ---- roads ----
  const rGeos: THREE.BufferGeometry[] = [];
  for (const r of tile.roads) {
    const g = roadGeo(r, roadHex(r.surface, winter));
    if (g) rGeos.push(g);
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
