/**
 * Build offline OSM tiles from a PBF extract.
 *
 * Usage:
 *   npx tsx scripts/build-osm-tiles.mjs <input.pbf> [--city Київ] [--out server/osm-prebuilt]
 *
 * What it does:
 *   1. Runs `osmium tags-filter` to keep only building / highway / water ways.
 *   2. Runs `osmium export -f geojson` to convert the filtered PBF to newline-delimited GeoJSON.
 *   3. Streams the GeoJSON, converts each feature to the Overpass element shape that
 *      `parseOsmElements` already understands, and groups elements by tile.
 *   4. For each non-empty tile within the 2 km ride radius, encodes a binary .tile file
 *      with `encodeTile` and writes it to `<out>/<cityKey>/<z>_<x>.tile`.
 *
 * Multipolygon handling:
 *   Simple closed ways → MultiPolygon with one ring (osmium export default).
 *   Multipolygon relations → MultiPolygon with one or more outer rings.
 *   Only the outer ring of the first polygon is used (the building footprint).
 *   Inner rings (courtyards) are silently ignored.
 *   Open water linestrings (natural=water / waterway=riverbank) are included.
 *
 * Licence: source data is OpenStreetMap ODbL.  Add an attribution line wherever
 *   the city-ride scene is shown: "© OpenStreetMap contributors".
 */

import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';
import { spawnSync, spawn } from 'node:child_process';

// TypeScript imports — run with: npx tsx scripts/build-osm-tiles.mjs
import { encodeTile } from '../src/game/osmTile.js';
import {
  parseOsmElements,
  CITY_CENTRES,
  withinRideRadius,
} from '../server/osm.js';

// ---------------------------------------------------------------------------
// Constants (mirror osm.ts values without importing private state)
// ---------------------------------------------------------------------------

const TILE_SIZE_M    = 200;
const M_PER_DEG_LAT  = 111320;
const RIDE_RADIUS_M  = 2000;

const OSMIUM = process.env.OSMIUM ?? '/opt/homebrew/bin/osmium';

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const inputPbf = args[0];
if (!inputPbf) {
  console.error('Usage: npx tsx scripts/build-osm-tiles.mjs <input.pbf> [--city Київ] [--out server/osm-prebuilt]');
  process.exit(1);
}

let city    = 'Київ';
let outBase = 'server/osm-prebuilt';
for (let i = 1; i < args.length; i++) {
  if (args[i] === '--city' && args[i + 1]) city = args[++i];
  else if (args[i] === '--out' && args[i + 1]) outBase = args[++i];
}

const centre = CITY_CENTRES[city];
if (!centre) {
  console.error(`Unknown city "${city}". Known cities: ${Object.keys(CITY_CENTRES).join(', ')}`);
  process.exit(1);
}

/** Metres per degree of longitude at the city centre latitude. */
const MPL = M_PER_DEG_LAT * Math.cos(centre.lat * Math.PI / 180);

/** City key used for directory names (matches osm.ts convention). */
const cityKey = city.replace(/[^\w-]/g, '_');

// ---------------------------------------------------------------------------
// Tile coordinate helpers (mirror osm.ts, not exported from there)
// ---------------------------------------------------------------------------

/**
 * WGS84 bounding box → tile coordinates.
 * tZ increases southward, tX increases eastward, origin at city centre.
 */
function wgsToTileCoords(lat, lon) {
  return {
    tZ: Math.floor((centre.lat - lat) * M_PER_DEG_LAT / TILE_SIZE_M),
    tX: Math.floor((lon - centre.lon) * MPL / TILE_SIZE_M),
  };
}

/** NW corner (origin) of a tile in WGS84, mirroring osm.ts tileOrigin(). */
function tileOrigin(tZ, tX) {
  return {
    lat: centre.lat - tZ * TILE_SIZE_M / M_PER_DEG_LAT,
    lon: centre.lon + tX * TILE_SIZE_M / MPL,
  };
}

// ---------------------------------------------------------------------------
// Step 1: tags-filter — keep only ways we care about
// ---------------------------------------------------------------------------

const tmpBase = mkdtempSync(join(tmpdir(), 'osm-build-'));
const filteredPbf = join(tmpBase, 'filtered.pbf');

console.log(`Filtering ${inputPbf} → relevant ways only…`);
const filterResult = spawnSync(OSMIUM, [
  'tags-filter',
  inputPbf,
  'w/building',
  'w/highway',
  'w/natural=water',
  'w/waterway=riverbank',
  '-f', 'pbf',
  '-o', filteredPbf,
  '--overwrite',
], { stdio: ['ignore', 'inherit', 'inherit'] });

if (filterResult.status !== 0) {
  rmSync(tmpBase, { recursive: true, force: true });
  process.exit(filterResult.status ?? 1);
}

// ---------------------------------------------------------------------------
// Step 2: export to GeoJSON and stream-process line by line
// ---------------------------------------------------------------------------

console.log('Exporting filtered PBF to GeoJSON (streaming)…');

/** Map from tile key `${tZ}_${tX}` to list of Overpass-style elements. */
const tileElements = new Map();

let featureCount = 0, skipped = 0;

const exportProc = spawn(OSMIUM, [
  'export',
  '-f', 'geojson',
  filteredPbf,
], { stdio: ['ignore', 'pipe', 'inherit'] });

const rl = createInterface({ input: exportProc.stdout, crlfDelay: Infinity });

for await (const rawLine of rl) {
  // Skip FeatureCollection header and closing line.
  const line = rawLine.trim();
  if (!line.startsWith('{') || !line.includes('"Feature"')) continue;

  // Strip trailing comma (all feature lines except the last have one).
  const jsonStr = line.endsWith(',') ? line.slice(0, -1) : line;
  let feature;
  try { feature = JSON.parse(jsonStr); } catch { skipped++; continue; }

  const tags = feature.properties;
  if (!tags) { skipped++; continue; }

  const hasBuilding = !!tags.building;
  const hasHighway  = !!tags.highway;
  const hasWater    = tags.natural === 'water' || tags.waterway === 'riverbank';
  if (!hasBuilding && !hasHighway && !hasWater) { skipped++; continue; }

  const geo = feature.geometry;
  if (!geo) { skipped++; continue; }

  // Extract coordinate ring from the geometry.
  // All geometry is [lon, lat] in GeoJSON; parseOsmElements wants {lat, lon}.
  let coords;
  if (geo.type === 'LineString') {
    coords = geo.coordinates;                       // [[lon, lat], …]
  } else if (geo.type === 'MultiPolygon') {
    coords = geo.coordinates[0]?.[0];               // outer ring of first polygon
  } else if (geo.type === 'Polygon') {
    coords = geo.coordinates[0];                    // outer ring
  } else {
    skipped++; continue;                            // skip Points etc.
  }

  if (!coords || coords.length < 2) { skipped++; continue; }

  const geometry = coords.map(([lon, lat]) => ({ lat, lon }));

  // Bounding box in WGS84.
  let minLat = Infinity, maxLat = -Infinity;
  let minLon = Infinity, maxLon = -Infinity;
  for (const { lat, lon } of geometry) {
    if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon; if (lon > maxLon) maxLon = lon;
  }

  // Tile range that covers this feature's bounding box.
  const { tZ: tZmin, tX: tXmin } = wgsToTileCoords(maxLat, minLon); // NW corner → smallest tZ/tX
  const { tZ: tZmax, tX: tXmax } = wgsToTileCoords(minLat, maxLon); // SE corner → largest tZ/tX

  const el = { type: /** @type {'way'} */ ('way'), id: featureCount, geometry, tags };

  for (let tZ = tZmin; tZ <= tZmax; tZ++) {
    for (let tX = tXmin; tX <= tXmax; tX++) {
      if (!withinRideRadius(tZ, tX, RIDE_RADIUS_M)) continue;
      const key = `${tZ}_${tX}`;
      let bucket = tileElements.get(key);
      if (!bucket) { bucket = []; tileElements.set(key, bucket); }
      bucket.push(el);
    }
  }

  featureCount++;
}

await new Promise((resolve, reject) => {
  exportProc.on('close', (code) => (code === 0 ? resolve(undefined) : reject(new Error(`osmium export exited ${code}`))));
  exportProc.on('error', reject);
});

// ---------------------------------------------------------------------------
// Step 3: encode and write tile files
// ---------------------------------------------------------------------------

const outDir = join(outBase, cityKey);
mkdirSync(outDir, { recursive: true });

let tilesWritten = 0, totalBuildings = 0, totalRoads = 0, totalWater = 0;
let totalBytes = 0, largestBytes = 0, largestKey = '';

for (const [key, elements] of tileElements) {
  const [tZStr, tXStr] = key.split('_');
  const tZ = Number(tZStr), tX = Number(tXStr);

  const origin = tileOrigin(tZ, tX);
  const latMpl  = M_PER_DEG_LAT * Math.cos(origin.lat * Math.PI / 180);

  const { buildings, roads, water } = parseOsmElements(elements, origin.lat, origin.lon, latMpl);

  if (buildings.length === 0 && roads.length === 0 && water.length === 0) continue;

  const tile = {
    version: 1,
    originLat: origin.lat,
    originLon: origin.lon,
    scale: 1,
    buildings,
    roads,
    water,
  };

  const encoded = Buffer.from(encodeTile(tile));
  writeFileSync(join(outDir, `${key}.tile`), encoded);

  tilesWritten++;
  totalBuildings += buildings.length;
  totalRoads     += roads.length;
  totalWater     += water.length;
  totalBytes     += encoded.length;
  if (encoded.length > largestBytes) {
    largestBytes = encoded.length;
    largestKey   = key;
  }
}

// ---------------------------------------------------------------------------
// Step 4: cleanup temp files
// ---------------------------------------------------------------------------

try { rmSync(tmpBase, { recursive: true, force: true }); } catch { /* already gone */ }

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const avgTri = tilesWritten > 0
  ? Math.round((totalBuildings * 12 + totalRoads * 4 + totalWater * 4) / tilesWritten)
  : 0;
const largestTri = (() => {
  if (!largestKey) return 0;
  const els = tileElements.get(largestKey) ?? [];
  const tZ = Number(largestKey.split('_')[0]);
  const tX = Number(largestKey.split('_')[1]);
  const o = tileOrigin(tZ, tX);
  const lmp = M_PER_DEG_LAT * Math.cos(o.lat * Math.PI / 180);
  const { buildings: lb, roads: lr, water: lw } = parseOsmElements(els, o.lat, o.lon, lmp);
  return lb.length * 12 + lr.length * 4 + lw.length * 4;
})();

console.log('');
console.log(`City         : ${city} (${cityKey})`);
console.log(`Out dir      : ${outDir}`);
console.log(`Tiles written: ${tilesWritten}`);
console.log(`Buildings    : ${totalBuildings}`);
console.log(`Roads        : ${totalRoads}`);
console.log(`Water        : ${totalWater}`);
console.log(`Total bytes  : ${(totalBytes / 1024).toFixed(1)} kB`);
console.log(`Largest tile : ${largestKey} → ${(largestBytes / 1024).toFixed(1)} kB,  ~${largestTri} triangles`);
console.log(`Triangle est : ~${avgTri} per tile on average (budget 20 000)`);
console.log(`Features read: ${featureCount}  (${skipped} skipped)`);
