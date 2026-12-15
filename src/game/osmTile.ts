/**
 * Binary tile format for city-ride OSM data.
 * No Node-only imports: safe to use in both server and browser.
 *
 * Coordinate convention (matches Three.js scene):
 *   origin = NW corner of the tile (highest lat, lowest lon)
 *   x  = metres east of origin  (positive = east)
 *   z  = metres south of origin (positive = south, like Three.js z)
 *
 * Wire layout (all little-endian):
 *   Header  : version(u8) originLat(f64) originLon(f64) scale(f32)
 *   Buildings: count(u32)  [x,z,w,d,h,yaw : f32 × 6, type : u8] × count
 *   Roads   : count(u32)  per road: ptCount(u32) [x,z : f32×2]×ptCount width(f32) surface(u8)
 *   Water   : count(u32)  per polygon: ptCount(u32) [x,z : f32×2]×ptCount
 */

export const TILE_VERSION = 1;
/** Edge length of one tile in metres. */
export const TILE_SIZE_M = 200;
/** Roads and houses that cross an edge are in the tiles on both sides. Whatever is put down along them belongs to the tile its spot is in, so it is there once. */
export const ownSpot = (x: number, z: number, edge = 0): boolean => x >= edge && z >= edge && x < TILE_SIZE_M - edge && z < TILE_SIZE_M - edge;

// Building type codes.
export const BUILD_GENERIC = 0, BUILD_RESIDENTIAL = 1, BUILD_COMMERCIAL = 2, BUILD_INDUSTRIAL = 3;

// Road surface codes.
export const SURF_UNKNOWN = 0, SURF_ASPHALT = 1, SURF_CONCRETE = 2, SURF_PAVING = 3, SURF_UNPAVED = 4;

export interface BuildingTile {
  x: number; z: number;   // centre, metres from tile origin
  w: number; d: number;   // dimensions along first/second OBR axis
  h: number;              // height in metres
  yaw: number;            // rotation of the first axis from x-axis, radians
  type: number;           // BUILD_* constant
}

export interface RoadTile {
  points: { x: number; z: number }[];
  width: number;    // metres
  surface: number;  // SURF_* constant
}

export interface WaterTile {
  points: { x: number; z: number }[];
}

export interface OsmTile {
  version: number;
  originLat: number;
  originLon: number;
  scale: number;    // metres per unit (always 1.0)
  buildings: BuildingTile[];
  roads: RoadTile[];
  water: WaterTile[];
}

export function encodeTile(tile: OsmTile): ArrayBuffer {
  // Pre-compute size to avoid reallocation.
  let size = 1 + 8 + 8 + 4; // header
  size += 4 + tile.buildings.length * 25; // 6×f32 + u8
  size += 4;
  for (const r of tile.roads) size += 4 + r.points.length * 8 + 4 + 1;
  size += 4;
  for (const w of tile.water) size += 4 + w.points.length * 8;

  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  let o = 0;

  v.setUint8(o, tile.version); o += 1;
  v.setFloat64(o, tile.originLat, true); o += 8;
  v.setFloat64(o, tile.originLon, true); o += 8;
  v.setFloat32(o, tile.scale, true); o += 4;

  v.setUint32(o, tile.buildings.length, true); o += 4;
  for (const b of tile.buildings) {
    v.setFloat32(o, b.x, true); o += 4;
    v.setFloat32(o, b.z, true); o += 4;
    v.setFloat32(o, b.w, true); o += 4;
    v.setFloat32(o, b.d, true); o += 4;
    v.setFloat32(o, b.h, true); o += 4;
    v.setFloat32(o, b.yaw, true); o += 4;
    v.setUint8(o, b.type); o += 1;
  }

  v.setUint32(o, tile.roads.length, true); o += 4;
  for (const r of tile.roads) {
    v.setUint32(o, r.points.length, true); o += 4;
    for (const p of r.points) {
      v.setFloat32(o, p.x, true); o += 4;
      v.setFloat32(o, p.z, true); o += 4;
    }
    v.setFloat32(o, r.width, true); o += 4;
    v.setUint8(o, r.surface); o += 1;
  }

  v.setUint32(o, tile.water.length, true); o += 4;
  for (const w of tile.water) {
    v.setUint32(o, w.points.length, true); o += 4;
    for (const p of w.points) {
      v.setFloat32(o, p.x, true); o += 4;
      v.setFloat32(o, p.z, true); o += 4;
    }
  }

  return buf;
}

/** Ride radius in metres around city centre (tile (0,0) NW corner = world origin). */
export const RIDE_RADIUS_M = 2000;

/**
 * Returns true when any part of the tile overlaps the ride radius.
 * Clamps the city-centre origin (0, 0) to the tile bounding box, then measures
 * distance.  Matches the server implementation in server/osm.ts; keep in sync.
 */
export function withinRideRadius(tileZ: number, tileX: number, radiusM = RIDE_RADIUS_M): boolean {
  const nearX = Math.max(tileX * TILE_SIZE_M, Math.min(0, (tileX + 1) * TILE_SIZE_M));
  const nearZ = Math.max(tileZ * TILE_SIZE_M, Math.min(0, (tileZ + 1) * TILE_SIZE_M));
  return nearX * nearX + nearZ * nearZ <= radiusM * radiusM;
}

export function decodeTile(buf: ArrayBuffer): OsmTile {
  const v = new DataView(buf);
  let o = 0;

  const version = v.getUint8(o); o += 1;
  const originLat = v.getFloat64(o, true); o += 8;
  const originLon = v.getFloat64(o, true); o += 8;
  const scale = v.getFloat32(o, true); o += 4;

  const bCount = v.getUint32(o, true); o += 4;
  const buildings: BuildingTile[] = [];
  for (let i = 0; i < bCount; i++) {
    const x = v.getFloat32(o, true); o += 4;
    const z = v.getFloat32(o, true); o += 4;
    const w = v.getFloat32(o, true); o += 4;
    const d = v.getFloat32(o, true); o += 4;
    const h = v.getFloat32(o, true); o += 4;
    const yaw = v.getFloat32(o, true); o += 4;
    const type = v.getUint8(o); o += 1;
    buildings.push({ x, z, w, d, h, yaw, type });
  }

  const rCount = v.getUint32(o, true); o += 4;
  const roads: RoadTile[] = [];
  for (let i = 0; i < rCount; i++) {
    const ptCount = v.getUint32(o, true); o += 4;
    const points: { x: number; z: number }[] = [];
    for (let j = 0; j < ptCount; j++) {
      const x = v.getFloat32(o, true); o += 4;
      const z = v.getFloat32(o, true); o += 4;
      points.push({ x, z });
    }
    const width = v.getFloat32(o, true); o += 4;
    const surface = v.getUint8(o); o += 1;
    roads.push({ points, width, surface });
  }

  const wCount = v.getUint32(o, true); o += 4;
  const water: WaterTile[] = [];
  for (let i = 0; i < wCount; i++) {
    const ptCount = v.getUint32(o, true); o += 4;
    const points: { x: number; z: number }[] = [];
    for (let j = 0; j < ptCount; j++) {
      const x = v.getFloat32(o, true); o += 4;
      const z = v.getFloat32(o, true); o += 4;
      points.push({ x, z });
    }
    water.push({ points });
  }

  return { version, originLat, originLon, scale, buildings, roads, water };
}
