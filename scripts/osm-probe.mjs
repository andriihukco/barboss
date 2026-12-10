/**
 * Fetches one central-Kyiv tile from the live Overpass API and prints element counts.
 * Run with:  node scripts/osm-probe.mjs
 * No imports from TypeScript files so it works with plain Node.js (v18+).
 */

const OVERPASS_URL = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';

// Tile (0, 0) in the BarBoss convention: NW corner at Kyiv centre (50.4501, 30.5234),
// 200 m × 200 m block going south-east, with a 20 m buffer on each side.
const CENTRE_LAT = 50.4501, CENTRE_LON = 30.5234;
const M_PER_DEG  = 111320;
const BUF        = 20;
const SIZE       = 200;
const cosLat     = Math.cos(CENTRE_LAT * Math.PI / 180);

const north = CENTRE_LAT                             + BUF  / M_PER_DEG;
const south = CENTRE_LAT - SIZE / M_PER_DEG          - BUF  / M_PER_DEG;
const west  = CENTRE_LON                             - BUF  / (M_PER_DEG * cosLat);
const east  = CENTRE_LON + SIZE / (M_PER_DEG * cosLat) + BUF / (M_PER_DEG * cosLat);

const bbox  = `${south.toFixed(6)},${west.toFixed(6)},${north.toFixed(6)},${east.toFixed(6)}`;
const query = `[out:json][timeout:10][bbox:${bbox}];(way[building];way[highway];way[natural=water];way[waterway=riverbank];);out geom;`;

console.log('Querying Overpass for central-Kyiv tile (0,0)…');
console.log(`Bounding box: ${bbox}`);

const ctrl = new AbortController();
setTimeout(() => ctrl.abort(), 10_000);

try {
  const r = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'BarBoss-TileServer/1.0' },
    body: `data=${encodeURIComponent(query)}`,
    signal: ctrl.signal,
  });

  if (!r.ok) { console.error('HTTP', r.status, await r.text()); process.exit(1); }

  const json   = await r.text();
  const bytes  = Buffer.byteLength(json, 'utf8');
  const data   = JSON.parse(json);
  const els    = data.elements ?? [];

  const buildings = els.filter((e) => e.tags?.building).length;
  const roads     = els.filter((e) => e.tags?.highway).length;
  const water     = els.filter((e) => e.tags?.natural === 'water' || e.tags?.waterway === 'riverbank').length;
  const total     = els.length;

  // Rough binary tile size estimate (buildings: ~25 B, roads: ~20 B per 2 pts, water: ~16 B)
  const estBin = 21 + 4 + buildings * 25 + 4 + roads * (4 + 4 * 2 + 4 + 1) + 4 + water * (4 + 4 * 3);

  console.log('');
  console.log(`Buildings : ${buildings}`);
  console.log(`Roads     : ${roads}`);
  console.log(`Water     : ${water}`);
  console.log(`Total ways: ${total}`);
  console.log(`JSON size : ${(bytes / 1024).toFixed(1)} kB`);
  console.log(`Est. tile : ~${(estBin / 1024).toFixed(1)} kB (binary)`);
} catch (e) {
  console.error('Fetch failed:', e.message);
  process.exit(1);
}
