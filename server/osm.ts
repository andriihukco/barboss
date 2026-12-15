/**
 * Fetches OSM data from Overpass, encodes it into compact binary tiles, and caches
 * them on disk.  All Overpass traffic is rate-limited, concurrent-limited, and
 * protected by a per-city circuit breaker.
 *
 * Tile coordinates (tileZ, tileX):
 *   origin = city centre
 *   tileZ increases southward  (matches Three.js z-axis convention)
 *   tileX increases eastward
 *   tile (tZ, tX) covers the 200 m × 200 m square whose NW corner is at
 *     lat  = centre.lat − tZ  × (200 / M_PER_DEG_LAT)
 *     lon  = centre.lon + tX  × (200 / mPerDegLon)
 */

import { mkdirSync, existsSync, writeFileSync, readFileSync, statSync, readdirSync, unlinkSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { buildCityMap, encodeCityMap } from '../src/game/cityMap.js';
import {
  decodeTile, encodeTile, TILE_SIZE_M,
  BUILD_GENERIC, BUILD_RESIDENTIAL, BUILD_COMMERCIAL, BUILD_INDUSTRIAL,
  SURF_UNKNOWN, SURF_ASPHALT, SURF_CONCRETE, SURF_PAVING, SURF_UNPAVED,
  type OsmTile, type BuildingTile, type RoadTile, type WaterTile,
} from '../src/game/osmTile.js';

// --- Configuration ----------------------------------------------------------------

const TILE_TTL_MS    = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_CACHE_BYTES = 200 * 1024 * 1024;        // 200 MB
const RIDE_RADIUS_M  = 2000;
const CONCURRENCY    = 2;    // max simultaneous Overpass requests
const RATE_MS        = 2000; // min gap between requests for one city
const CIRCUIT_FAIL   = 5;    // consecutive failures before opening
const CIRCUIT_WAIT   = 60_000; // ms before allowing a retry after open
const FETCH_TIMEOUT  = 5_000;
const USER_AGENT     = 'BarBoss-TileServer/1.0';
const M_PER_DEG_LAT  = 111320;

export const DEFAULT_CITY = 'Київ';

/** Known city centres.  Keys are Ukrainian city names as cityUk() returns them. */
export const CITY_CENTRES: Record<string, { lat: number; lon: number }> = {
  'Київ': { lat: 50.4501, lon: 30.5234 },
};

// --- Cache directory (overridable for tests) -------------------------------------

let cacheDir = '.data/osm';
export function setCacheDir(dir: string): void { cacheDir = dir; }

// --- Prebuilt directory (populated by scripts/build-osm-tiles.mjs) ---------------

let prebuiltDir = process.env.OSM_PREBUILT_DIR ?? 'server/osm-prebuilt';
export function setPrebuiltDir(dir: string): void { prebuiltDir = dir; }

function prebuiltTilePath(city: string, tileZ: number, tileX: number): string {
  const safe = city.replace(/[^\w-]/g, '_');
  return join(prebuiltDir, safe, `${tileZ}_${tileX}.tile`);
}

/** Returns true when a prebuilt tile directory exists for this city. */
function hasPrebuiltDir(city: string): boolean {
  const safe = city.replace(/[^\w-]/g, '_');
  return existsSync(join(prebuiltDir, safe));
}

// --- Module-level rate / concurrency / circuit state ----------------------------

interface CircuitState { failures: number; openAt: number | null }
const circuits    = new Map<string, CircuitState>();
const lastFetch   = new Map<string, number>();
const pending     = new Map<string, Promise<Buffer | null>>();
let   inFlight    = 0;

// Overridable fetch (swap out in unit tests).
let _fetch: typeof globalThis.fetch = globalThis.fetch;
export function setFetch(f: typeof globalThis.fetch): void { _fetch = f; }

// Overridable sleep (inject a no-op in tests to avoid real timeouts).
let _sleep = (ms: number): Promise<void> => new Promise<void>((r) => setTimeout(r, ms));
export function setSleep(fn: (ms: number) => Promise<void>): void { _sleep = fn; }

/** Resets all runtime state.  Call this in test suites only. */
export function _resetForTests(): void {
  circuits.clear(); lastFetch.clear(); pending.clear(); inFlight = 0;
  _sleep = (ms) => new Promise<void>((r) => setTimeout(r, ms));
}

// --- Helpers -------------------------------------------------------------------

/** Metres per degree of longitude at a given latitude. */
function mpl(lat: number): number {
  return M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
}

/** Returns the city key to use; falls back to DEFAULT_CITY. */
export function resolveCityKey(city: string): string {
  return city in CITY_CENTRES ? city : DEFAULT_CITY;
}

/** Checks whether any part of the tile is within the ride radius. */
export function withinRideRadius(tileZ: number, tileX: number, radiusM = RIDE_RADIUS_M): boolean {
  // Clamp city-centre origin (0, 0) to tile bounding box, then measure distance.
  const nearX = Math.max(tileX * TILE_SIZE_M, Math.min(0, (tileX + 1) * TILE_SIZE_M));
  const nearZ = Math.max(tileZ * TILE_SIZE_M, Math.min(0, (tileZ + 1) * TILE_SIZE_M));
  return nearX * nearX + nearZ * nearZ <= radiusM * radiusM;
}

/** WGS84 bounding box of a tile, with an optional metre buffer. */
function tileBoundsWgs(city: string, tileZ: number, tileX: number, bufM = 20) {
  const c = CITY_CENTRES[resolveCityKey(city)]!;
  const north = c.lat - tileZ       * TILE_SIZE_M / M_PER_DEG_LAT + bufM / M_PER_DEG_LAT;
  const south = c.lat - (tileZ + 1) * TILE_SIZE_M / M_PER_DEG_LAT - bufM / M_PER_DEG_LAT;
  const west  = c.lon + tileX       * TILE_SIZE_M / mpl(c.lat)     - bufM / mpl(c.lat);
  const east  = c.lon + (tileX + 1) * TILE_SIZE_M / mpl(c.lat)     + bufM / mpl(c.lat);
  return { south, west, north, east };
}

/** NW-corner origin of a tile in WGS84 (the local-frame origin stored in the header). */
function tileOrigin(city: string, tileZ: number, tileX: number) {
  const c = CITY_CENTRES[resolveCityKey(city)]!;
  const lat = c.lat - tileZ * TILE_SIZE_M / M_PER_DEG_LAT; // north edge
  const lon = c.lon + tileX * TILE_SIZE_M / mpl(c.lat);    // west edge
  return { lat, lon };
}

/** Convert WGS84 to local tile frame (x=east, z=south). */
function toLocal(lat: number, lon: number, oLat: number, oLon: number, latMpl: number): { x: number; z: number } {
  return {
    x: (lon - oLon) * latMpl,
    z: (oLat - lat) * M_PER_DEG_LAT, // north of origin = negative z
  };
}

// --- Cache helpers --------------------------------------------------------------

function tilePath(city: string, tileZ: number, tileX: number): string {
  const safe = city.replace(/[^\w-]/g, '_');
  const dir  = join(cacheDir, safe);
  mkdirSync(dir, { recursive: true });
  return join(dir, `${tileZ}_${tileX}.tile`);
}

/** Delete tiles older than TTL and evict the oldest if the total size exceeds the cap. */
export function cleanOsmCache(): void {
  if (!existsSync(cacheDir)) return;
  const now  = Date.now();
  const files: { path: string; mtime: number; size: number }[] = [];
  for (const city of readdirSync(cacheDir)) {
    const cityDir = join(cacheDir, city);
    if (!statSync(cityDir).isDirectory()) continue;
    for (const f of readdirSync(cityDir)) {
      if (!f.endsWith('.tile')) continue;
      const p = join(cityDir, f);
      try {
        const s = statSync(p);
        if (now - s.mtimeMs > TILE_TTL_MS) { unlinkSync(p); continue; }
        files.push({ path: p, mtime: s.mtimeMs, size: s.size });
      } catch { /* already gone */ }
    }
  }
  // Size cap: evict oldest first.
  files.sort((a, b) => a.mtime - b.mtime);
  let total = files.reduce((s, f) => s + f.size, 0);
  for (const f of files) {
    if (total <= MAX_CACHE_BYTES) break;
    try { unlinkSync(f.path); total -= f.size; } catch { /* already gone */ }
  }
}

// --- Circuit breaker ------------------------------------------------------------

function getCircuit(city: string): CircuitState {
  if (!circuits.has(city)) circuits.set(city, { failures: 0, openAt: null });
  return circuits.get(city)!;
}

function recordSuccess(city: string): void { const c = getCircuit(city); c.failures = 0; c.openAt = null; }
function recordFailure(city: string): void { const c = getCircuit(city); c.failures++; if (c.failures >= CIRCUIT_FAIL) c.openAt ??= Date.now(); }

export function circuitOpen(city: string, now = Date.now()): boolean {
  const c = getCircuit(city);
  if (!c.openAt) return false;
  return now - c.openAt < CIRCUIT_WAIT; // after CIRCUIT_WAIT the breaker resets for one test
}

// --- Overpass query & parse -----------------------------------------------------

// (sleep is now injectable via setSleep above)

function buildQuery(south: number, west: number, north: number, east: number): string {
  const bbox = `${south.toFixed(6)},${west.toFixed(6)},${north.toFixed(6)},${east.toFixed(6)}`;
  return `[out:json][timeout:5][bbox:${bbox}];(way[building];way[highway];way[natural=water];way[waterway=riverbank];);out geom;`;
}

interface OverpassPoint { lat: number; lon: number }
interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  geometry?: OverpassPoint[];
  tags?: Record<string, string>;
}
interface OverpassResponse { elements: OverpassElement[] }

async function overpassFetch(query: string, retries = 3): Promise<OverpassResponse> {
  const ctrl = new AbortController();
  const tid  = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
  try {
    const url  = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
    const r    = await _fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT },
      body:    `data=${encodeURIComponent(query)}`,
      signal:  ctrl.signal,
    });
    if (!r.ok) {
      if ((r.status === 429 || r.status >= 500) && retries > 0) {
        await _sleep(1000 * Math.pow(2, 3 - retries)); // 1 s, 2 s, 4 s
        return overpassFetch(query, retries - 1);
      }
      throw new Error(`Overpass ${r.status}`);
    }
    return r.json() as Promise<OverpassResponse>;
  } finally {
    clearTimeout(tid);
  }
}

// --- OBR (Oriented Bounding Rectangle) -----------------------------------------

/** Minimum-area bounding rectangle of a 2-D polygon. Returns null for degenerate input. */
function obrOf(pts: { x: number; z: number }[]): { cx: number; cz: number; w: number; d: number; yaw: number } | null {
  if (pts.length < 3) return null;
  let best: { cx: number; cz: number; w: number; d: number; yaw: number } | null = null;
  let minArea = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const j  = (i + 1) % pts.length;
    const ex = pts[j].x - pts[i].x, ez = pts[j].z - pts[i].z;
    const len = Math.sqrt(ex * ex + ez * ez);
    if (len < 1e-9) continue;
    const ux = ex / len, uz = ez / len; // along edge
    // perpendicular: rotate 90° CCW
    const vx = -uz, vz = ux;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const p of pts) {
      const u = p.x * ux + p.z * uz;
      const v = p.x * vx + p.z * vz;
      if (u < minU) minU = u; if (u > maxU) maxU = u;
      if (v < minV) minV = v; if (v > maxV) maxV = v;
    }
    const w = maxU - minU, d = maxV - minV, area = w * d;
    if (area < minArea) {
      minArea = area;
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
      best = { cx: cu * ux + cv * vx, cz: cu * uz + cv * vz, w, d, yaw: Math.atan2(uz, ux) };
    }
  }
  return best;
}

// --- Road width / surface tables ------------------------------------------------

function roadWidth(tags: Record<string, string>): number {
  if (tags.lanes) { const n = Number(tags.lanes); if (n > 0) return n * 3.5; }
  switch (tags.highway) {
    case 'motorway': case 'motorway_link': return 12;
    case 'trunk':    case 'trunk_link':    return 10;
    case 'primary':  case 'primary_link':  return 8;
    case 'secondary':case 'secondary_link':return 7;
    case 'tertiary': case 'tertiary_link': return 6;
    case 'residential': case 'living_street': return 5;
    case 'service':  return 3;
    case 'footway': case 'path': case 'cycleway': case 'pedestrian': return 2;
    default: return 4;
  }
}

function roadSurface(tags: Record<string, string>): number {
  switch (tags.surface) {
    case 'asphalt': case 'tarmac':          return SURF_ASPHALT;
    case 'concrete':                         return SURF_CONCRETE;
    case 'paving_stones': case 'cobblestone': return SURF_PAVING;
    case 'gravel': case 'unpaved': case 'dirt': case 'grass': return SURF_UNPAVED;
    default:
      // Infer asphalt for paved road classes if no surface tag present.
      if (!tags.surface) {
        const cls = tags.highway ?? '';
        if (['motorway','trunk','primary','secondary','tertiary','residential','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'].includes(cls)) return SURF_ASPHALT;
      }
      return SURF_UNKNOWN;
  }
}

function buildingType(tags: Record<string, string>): number {
  const v = tags.building ?? '';
  if (['house','residential','apartments','detached','semidetached_house','terrace','dormitory','bungalow'].includes(v)) return BUILD_RESIDENTIAL;
  if (['commercial','retail','office','supermarket','shop','bank','hotel'].includes(v)) return BUILD_COMMERCIAL;
  if (['industrial','warehouse','factory','storage_tank'].includes(v)) return BUILD_INDUSTRIAL;
  return BUILD_GENERIC;
}

function buildingHeight(tags: Record<string, string>): number {
  const h = parseFloat(tags.height ?? '');
  if (Number.isFinite(h) && h > 0) return h;
  const lvl = parseFloat(tags['building:levels'] ?? '');
  if (Number.isFinite(lvl) && lvl > 0) return lvl * 3;
  return 10; // default
}

// --- Main parse -----------------------------------------------------------------

/** Converts raw Overpass elements to a typed OsmTile record. */
export function parseOsmElements(
  elements: OverpassElement[],
  originLat: number,
  originLon: number,
  latMpl: number,
): { buildings: BuildingTile[]; roads: RoadTile[]; water: WaterTile[] } {
  const buildings: BuildingTile[] = [];
  const roads: RoadTile[] = [];
  const water: WaterTile[] = [];

  for (const el of elements) {
    if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;
    const tags = el.tags ?? {};

    // Drop the closing duplicate node (closed way) so the OBR sees a clean polygon.
    let geo = el.geometry;
    const first = geo[0], last = geo[geo.length - 1];
    if (first && last && Math.abs(first.lat - last.lat) < 1e-9 && Math.abs(first.lon - last.lon) < 1e-9) {
      geo = geo.slice(0, -1);
    }

    if (tags.building) {
      if (geo.length < 3) continue;
      const local = geo.map((p) => toLocal(p.lat, p.lon, originLat, originLon, latMpl));
      const obr   = obrOf(local);
      if (!obr) continue;
      buildings.push({
        x: obr.cx, z: obr.cz, w: obr.w, d: obr.d,
        h: buildingHeight(tags), yaw: obr.yaw,
        type: buildingType(tags),
      });
      continue;
    }

    if (tags.highway) {
      const pts = geo.map((p) => toLocal(p.lat, p.lon, originLat, originLon, latMpl));
      roads.push({ points: pts, width: roadWidth(tags), surface: roadSurface(tags) });
      continue;
    }

    if (tags.natural === 'water' || tags.waterway === 'riverbank') {
      if (geo.length < 3) continue;
      const pts = geo.map((p) => toLocal(p.lat, p.lon, originLat, originLon, latMpl));
      water.push({ points: pts });
    }
  }

  return { buildings, roads, water };
}

// --- Acquire / release fetch slot -----------------------------------------------

async function acquireSlot(city: string): Promise<void> {
  // Rate: at most 1 request per 2 s per city.
  const last = lastFetch.get(city) ?? 0;
  const wait = RATE_MS - (Date.now() - last);
  if (wait > 0) await _sleep(wait);
  // Concurrency: at most CONCURRENCY simultaneous requests globally.
  while (inFlight >= CONCURRENCY) await _sleep(50);
  inFlight++;
  lastFetch.set(city, Date.now());
}

function releaseSlot(): void { inFlight--; }

// --- Core fetch -----------------------------------------------------------------

async function doFetch(city: string, tileZ: number, tileX: number): Promise<Buffer | null> {
  if (circuitOpen(city)) return null;

  await acquireSlot(city);
  try {
    const { south, west, north, east } = tileBoundsWgs(city, tileZ, tileX);
    const query  = buildQuery(south, west, north, east);
    const data   = await overpassFetch(query);
    const origin = tileOrigin(city, tileZ, tileX);
    const latMpl  = mpl(origin.lat);
    const { buildings, roads, water } = parseOsmElements(data.elements, origin.lat, origin.lon, latMpl);
    const tile: OsmTile = { version: 1, originLat: origin.lat, originLon: origin.lon, scale: 1, buildings, roads, water };
    const encoded = Buffer.from(encodeTile(tile));
    const path = tilePath(city, tileZ, tileX);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, encoded);
    recordSuccess(city);
    return encoded;
  } catch (e) {
    recordFailure(city);
    throw e;
  } finally {
    releaseSlot();
  }
}

// --- Public API -----------------------------------------------------------------

/**
 * Returns the binary tile buffer for (city, tileZ, tileX), or null if the tile
 * is outside the ride radius.
 *
 * Cache behaviour:
 *   - Fresh (< 7 days): served from disk with no Overpass request.
 *   - Stale (≥ 7 days): served from disk immediately; Overpass re-fetch starts
 *     in the background (stale-while-revalidate).
 *   - Missing: an Overpass request is started; multiple callers share the same
 *     in-flight promise (deduplication).
 *   - Circuit open: null is returned immediately (no fetch).
 */
const maps = new Map<string, Promise<Buffer | null>>();
/** The whole city on one map for the navigator, gzipped; null for a city without prebuilt tiles. Made once from the files on the first request, a few at a time so the halls keep running. */
export function fetchCityMap(city: string): Promise<Buffer | null> {
  const key = resolveCityKey(city); let m = maps.get(key);
  if (!m) maps.set(key, m = (async () => {
    if (!hasPrebuiltDir(key)) return null;
    const tiles: { tz: number; tx: number; tile: OsmTile }[] = [], dir = dirname(prebuiltTilePath(key, 0, 0));
    for (const [i, f] of readdirSync(dir).entries()) {
      const at = /^(-?\d+)_(-?\d+)\.tile$/.exec(f); if (!at) continue;
      const b = await readFile(join(dir, f)); tiles.push({ tz: Number(at[1]), tx: Number(at[2]), tile: decodeTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer) });
      if (i % 20 === 19) await new Promise((r) => setImmediate(r));
    }
    return promisify(gzip)(Buffer.from(encodeCityMap(buildCityMap(tiles))));
  })().catch((e: Error) => { maps.delete(key); throw e; }));
  return m;
}

export async function fetchTile(city: string, tileZ: number, tileX: number): Promise<Buffer | null> {
  if (!withinRideRadius(tileZ, tileX)) return null;

  const resolved = resolveCityKey(city);

  // --- Prebuilt path: served from disk, never evicted, never re-fetched -----------
  if (hasPrebuiltDir(resolved)) {
    const ppath = prebuiltTilePath(resolved, tileZ, tileX);
    if (existsSync(ppath)) return readFileSync(ppath);
    // City has a prebuilt directory but this tile is absent → empty cell, return null.
    return null;
  }

  // --- Overpass path (only when no prebuilt directory exists for this city) ------
  const path     = tilePath(resolved, tileZ, tileX);
  const key      = `${resolved}/${tileZ}_${tileX}`;
  const now      = Date.now();

  if (existsSync(path)) {
    const { mtimeMs } = statSync(path);
    if (now - mtimeMs < TILE_TTL_MS) return readFileSync(path); // fresh
    // Stale: start background re-fetch, serve stale now.
    if (!pending.has(key)) {
      const p = doFetch(resolved, tileZ, tileX).catch(() => null);
      pending.set(key, p);
      void p.finally(() => pending.delete(key));
    }
    return readFileSync(path);
  }

  // Not on disk: share or start a fresh fetch.
  if (circuitOpen(resolved)) return null;
  if (!pending.has(key)) {
    const p = doFetch(resolved, tileZ, tileX).catch(() => null);
    pending.set(key, p);
    void p.finally(() => pending.delete(key));
  }
  return pending.get(key)!;
}
