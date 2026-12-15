/**
 * Builds Three.js meshes from an OsmTile: two merged building meshes (cityFacade.ts),
 * one merged road mesh, one merged water mesh — max 4 draw calls per tile.
 * No imports from Engine, halls, or barrier.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ownSpot,
  type OsmTile,
  type BuildingTile,
  type RoadTile,
  type WaterTile,
  SURF_ASPHALT,
  SURF_CONCRETE,
  SURF_PAVING,
  SURF_UNPAVED,
} from '../game/osmTile';
import { placeProps, type Prop } from './cityProps';
import { placeHouses, type House } from './cityHouses';
import { CAR_ROAD_MIN_W, NO_JOINT, streetGeometry, STREET_PLAIN, STREET_SNOW } from './cityStreet';
import { overStreets } from '../game/citySolids';
import { buildFacades, dressFacades, groundMat, upperMat } from './cityFacade';

// ---- module-level temps (rule: allocate nothing per frame) ----
const _cFlat  = new THREE.Color();
const _vDir   = new THREE.Vector3();
const _vPerp  = new THREE.Vector3();

// ---- shared materials: vertex colours + Lambert, never disposed per tile ----
/** Upper floors and ground floors have their own painted materials (cityFacade.ts). */
export const buildingMat = upperMat;
export const roadMat     = new THREE.MeshLambertMaterial({ vertexColors: true });
/** A dark line where two slabs of the pavement meet, every metre, as on the bar's street; it fades where it would be thinner than a dot. */
roadMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float joint;\nvarying float vJoint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJoint = joint;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vJoint;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n{ float w = max(fwidth(vJoint), 0.0001), d = abs(fract(vJoint + 0.5) - 0.5); diffuseColor.rgb *= 1.0 - 0.16 * (1.0 - smoothstep(0.018, 0.018 + w, d)) * clamp(0.12 / w, 0.0, 1.0); }');
};
export const waterMat    = new THREE.MeshLambertMaterial({ vertexColors: true });

// ---- constants ----
const MIN_FOOTPRINT = 12; // m² — skip buildings below this
const MAX_TRIS      = 20_000;
const ROAD_Y        = 0.02; // slightly above ground to avoid z-fighting
const PATH_Y        = 0.012; // paths under streets: two surfaces at one height would flicker where they cross
const WATER_Y       = 0.006; // below roads
const YARD_Y = -0.03, YARD = 4; // the paving round a house: under everything else, over the grass; how far it reaches

// ---- colour helpers ----
const ROAD_HEX: Record<number, string> = {
  [SURF_ASPHALT]:  STREET_PLAIN.asphalt,
  [SURF_CONCRETE]: STREET_PLAIN.asphalt,
  [SURF_PAVING]:   '#cfc4b4',
  [SURF_UNPAVED]:  '#b7a888',
};
/** Paths and yards' ways: the bar park's path. */
const PATH_HEX = '#cfc6b2';
function roadHex(surface: number, winter: boolean): string {
  if (winter) return '#d4d0c8';
  return ROAD_HEX[surface] ?? STREET_PLAIN.asphalt;
}
function waterHex(winter: boolean): string {
  return winter ? '#7aada0' : '#2a7a9a'; // blue-grey water
}

// ---- road ribbon geometry ----
function roadGeo(road: RoadTile, hex: string): THREE.BufferGeometry | null {
  if (road.points.length < 2) return null;
  const halfW = Math.max(road.width / 2, 0.5); // at least 0.5 m so roads are always visible
  const positions: number[] = [];
  const normals:   number[] = [];
  const cols:      number[] = [];
  const indices:   number[] = [];
  const car = road.width >= CAR_ROAD_MIN_W;
  // Cobbles and gravel lie a little lower than asphalt: two colours at one height would flicker where they cross.
  const y = !car ? PATH_Y : hex === ROAD_HEX[SURF_PAVING] || hex === ROAD_HEX[SURF_UNPAVED] ? (ROAD_Y + PATH_Y) / 2 : ROAD_Y;
  _cFlat.set(hex);
  for (let i = 0; i < road.points.length - 1; i++) {
    const p0 = road.points[i], p1 = road.points[i + 1];
    _vDir.set(p1.x - p0.x, 0, p1.z - p0.z).normalize();
    _vPerp.set(-_vDir.z, 0, _vDir.x);
    const base = positions.length / 3;
    // 4 vertices: (p0-left, p0-right, p1-left, p1-right)
    positions.push(
      p0.x - _vPerp.x * halfW, y, p0.z - _vPerp.z * halfW,
      p0.x + _vPerp.x * halfW, y, p0.z + _vPerp.z * halfW,
      p1.x - _vPerp.x * halfW, y, p1.z - _vPerp.z * halfW,
      p1.x + _vPerp.x * halfW, y, p1.z + _vPerp.z * halfW,
    );
    for (let j = 0; j < 4; j++) {
      normals.push(0, 1, 0);
      _cFlat.toArray(cols, (base + j) * 3);
    }
    // Counter-clockwise seen from above, so the face looks UP: (L0, R0, L1) and (R0, R1, L1). The old order faced down and the ground hid every road.
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  // A round patch at every bend and end, so no grass shows between two stretches of a road.
  if (car) for (const p of road.points) {
    if (!ownSpot(p.x, p.z)) continue;
    const base = positions.length / 3, N = 10;
    for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2; positions.push(p.x + Math.sin(a) * halfW, y, p.z + Math.cos(a) * halfW); normals.push(0, 1, 0); _cFlat.toArray(cols, (base + k) * 3); }
    for (let k = 1; k < N - 1; k++) indices.push(base, base + k, base + k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal',   new THREE.Float32BufferAttribute(normals,   3));
  g.setAttribute('color',    new THREE.Float32BufferAttribute(cols,      3));
  g.setIndex(indices);
  return g;
}

// ---- paving round the houses ----
function yardGeo(buildings: readonly BuildingTile[], hex: string): THREE.BufferGeometry | null {
  if (!buildings.length) return null;
  const g = mergeGeometries(buildings.map((b) => new THREE.PlaneGeometry(b.w + YARD * 2, b.d + YARD * 2).rotateX(-Math.PI / 2).rotateY(b.yaw).translate(b.x, YARD_Y, b.z)));
  const n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  _cFlat.set(hex);
  for (let i = 0; i < n; i++) _cFlat.toArray(col, i * 3);
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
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

/** The part of a tile that collisions need, kept on its group (`userData.solid`). */
export interface TileSolid { buildings: BuildingTile[]; roads: RoadTile[]; props: Prop[]; /** Houses with a street under them. */ raised: BuildingTile[]; houses: House[] }

/**
 * Converts an OsmTile into at most 4 Three.js meshes (upper floors, shop fronts, roads, water),
 * all using vertex colours and shared Lambert materials.
 * The returned Group's position is (0,0,0) — apply tilePosition() externally.
 */
export function buildTileMesh(tile: OsmTile, opts: { winter: boolean }): THREE.Group {
  const { winter } = opts;
  const group = new THREE.Group();

  // ---- roads ----
  const rGeos: THREE.BufferGeometry[] = [];
  for (const r of tile.roads) {
    const g = roadGeo(r, r.width < CAR_ROAD_MIN_W ? (winter ? '#e1e7ed' : PATH_HEX) : roadHex(r.surface, winter));
    if (g) rGeos.push(g);
  }
  const yards = yardGeo(tile.buildings.filter((b) => ownSpot(b.x, b.z)), (winter ? STREET_SNOW : STREET_PLAIN).pave);
  if (yards) rGeos.push(yards);
  const dress = streetGeometry(tile.roads, winter ? STREET_SNOW : STREET_PLAIN, ownSpot);
  if (dress) rGeos.push(dress);
  const roadTris = rGeos.reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0);

  // ---- buildings ----
  const eligible = tile.buildings
    .filter(b => b.w * b.d >= MIN_FOOTPRINT && ownSpot(b.x, b.z))
    .sort((a, b) => (b.w * b.d) - (a.w * a.d)); // largest footprint first

  const raised = overStreets(eligible, tile.roads);
  const accepted: BuildingTile[] = [];
  let triTotal = roadTris + 300; // the water takes the rest of the tile's share
  let dropped  = 0;
  for (const b of eligible) {
    // Roof, four walls and four shop fronts: 18 triangles at most. Over a street: roof, walls, underside and four pillars, 44.
    const cost = raised.has(b) ? 44 : 18;
    if (triTotal + cost > MAX_TRIS) { dropped++; }
    else { triTotal += cost; accepted.push(b); }
  }
  if (dropped > 0) {
    console.warn(`[cityTile] triangle cap: dropped ${dropped} buildings (${triTotal} tris in tile)`);
  }

  // What is drawn is what stops a rider: the buildings left out above stop nobody.
  group.userData.solid = { buildings: accepted.filter((b) => !raised.has(b)), roads: tile.roads, props: placeProps({ roads: tile.roads, buildings: accepted }), raised: accepted.filter((b) => raised.has(b)), houses: placeHouses(accepted, raised, tile.roads, tile.originLon * 1000, tile.originLat * 1000) } satisfies TileSolid;

  dressFacades();
  const f = buildFacades(accepted, raised, tile.roads, tile.originLon * 1000, tile.originLat * 1000, winter);
  for (const [g, mat, name] of [[f.upper, upperMat, 'buildings'], [f.ground, groundMat, 'shops']] as const) {
    if (!g) continue;
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.name = name;
    group.add(mesh);
  }

  for (const g of rGeos) if (!g.getAttribute('joint')) g.setAttribute('joint', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(NO_JOINT), 1));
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
