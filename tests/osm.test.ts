import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { after, before, test } from 'node:test';
import { decodeTile, encodeTile } from '../src/game/osmTile';
import {
  fetchTile, parseOsmElements, withinRideRadius, circuitOpen,
  setCacheDir, setFetch, setSleep, setPrebuiltDir, _resetForTests, CITY_CENTRES, DEFAULT_CITY,
} from '../server/osm';

// --- Canned Overpass response ---------------------------------------------------

/** Two buildings, one road, one pond. */
const CANNED_ELEMENTS = [
  {
    type: 'way' as const, id: 1,
    tags: { building: 'residential', 'building:levels': '3', height: '9' } as Record<string, string>,
    geometry: [
      { lat: 50.4502, lon: 30.5236 },
      { lat: 50.4503, lon: 30.5236 },
      { lat: 50.4503, lon: 30.5238 },
      { lat: 50.4502, lon: 30.5238 },
      { lat: 50.4502, lon: 30.5236 }, // closing node
    ],
  },
  {
    type: 'way' as const, id: 2,
    tags: { building: 'commercial' } as Record<string, string>,
    geometry: [
      { lat: 50.4504, lon: 30.5234 },
      { lat: 50.4506, lon: 30.5234 },
      { lat: 50.4506, lon: 30.5236 },
      { lat: 50.4504, lon: 30.5236 },
      { lat: 50.4504, lon: 30.5234 },
    ],
  },
  {
    type: 'way' as const, id: 3,
    tags: { highway: 'primary', surface: 'asphalt' } as Record<string, string>,
    geometry: [
      { lat: 50.4501, lon: 30.5234 },
      { lat: 50.4505, lon: 30.5240 },
    ],
  },
  {
    type: 'way' as const, id: 4,
    tags: { natural: 'water' } as Record<string, string>,
    geometry: [
      { lat: 50.4508, lon: 30.5234 },
      { lat: 50.4509, lon: 30.5234 },
      { lat: 50.4509, lon: 30.5236 },
      { lat: 50.4508, lon: 30.5234 },
    ],
  },
];

const CANNED_RESPONSE = { elements: CANNED_ELEMENTS };

function mockFetch(_url: unknown, _init: unknown): Promise<Response> {
  return Promise.resolve(new Response(JSON.stringify(CANNED_RESPONSE), { status: 200, headers: { 'Content-Type': 'application/json' } }));
}

function failingFetch(_url: unknown, _init: unknown): Promise<Response> {
  return Promise.resolve(new Response('', { status: 429 }));
}

// --- Test setup -----------------------------------------------------------------

let tmpDir: string;
before(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'osm-test-'));
  setCacheDir(tmpDir);
  // Point prebuilt dir at a non-existent path so these tests always go through Overpass.
  setPrebuiltDir(join(tmpDir, 'no-prebuilt'));
  setFetch(mockFetch as typeof globalThis.fetch);
  _resetForTests();
});

after(() => {
  try { rmSync(tmpDir, { recursive: true }); } catch { /* already gone */ }
});

function reset() {
  _resetForTests();
  // Remove cached files but keep the dir.
  try {
    for (const f of (require('node:fs') as typeof import('node:fs')).readdirSync(tmpDir)) {
      const p = join(tmpDir, f);
      rmSync(p, { recursive: true });
    }
  } catch { /* empty */ }
}

// --- Tests ----------------------------------------------------------------------

test('round-trip: encodeTile / decodeTile preserves all fields', () => {
  const tile = {
    version: 1, originLat: 50.45, originLon: 30.52, scale: 1,
    buildings: [{ x: 10, z: 20, w: 15, d: 8, h: 9, yaw: 0.3, type: 1 }],
    roads:     [{ points: [{ x: 0, z: 0 }, { x: 50, z: 30 }], width: 8, surface: 1 }],
    water:     [{ points: [{ x: 100, z: 50 }, { x: 120, z: 50 }, { x: 110, z: 70 }] }],
  };
  const decoded = decodeTile(encodeTile(tile));
  assert.equal(decoded.version, 1);
  assert.ok(Math.abs(decoded.originLat - 50.45) < 1e-9);
  assert.ok(Math.abs(decoded.originLon - 30.52) < 1e-9);
  assert.equal(decoded.buildings.length, 1);
  assert.ok(Math.abs(decoded.buildings[0]!.h - 9) < 0.01);
  assert.equal(decoded.buildings[0]!.type, 1);
  assert.equal(decoded.roads.length, 1);
  assert.equal(decoded.roads[0]!.points.length, 2);
  assert.ok(Math.abs(decoded.roads[0]!.width - 8) < 0.01);
  assert.equal(decoded.roads[0]!.surface, 1);
  assert.equal(decoded.water.length, 1);
  assert.equal(decoded.water[0]!.points.length, 3);
});

test('parseOsmElements strips closing node and returns correct counts', () => {
  const c = CITY_CENTRES[DEFAULT_CITY]!;
  const latMpl = 111320 * Math.cos((c.lat * Math.PI) / 180);
  const { buildings, roads, water } = parseOsmElements(CANNED_ELEMENTS, c.lat, c.lon, latMpl);
  assert.equal(buildings.length, 2, 'two buildings');
  assert.equal(roads.length, 1, 'one road');
  assert.equal(water.length, 1, 'one pond');
  // height from the height tag (9 m), not levels (3 × 3 = 9 m) — same in this case
  assert.ok(Math.abs(buildings[0]!.h - 9) < 0.1);
  // road width for primary
  assert.equal(roads[0]!.width, 8);
  // road surface = asphalt
  assert.equal(roads[0]!.surface, 1);
});

test('default height rule: no height/levels tag → 10 m', () => {
  const elements = [{
    type: 'way' as const, id: 10,
    tags: { building: 'yes' },
    geometry: [
      { lat: 50.4501, lon: 30.5234 },
      { lat: 50.4502, lon: 30.5234 },
      { lat: 50.4502, lon: 30.5236 },
      { lat: 50.4501, lon: 30.5234 },
    ],
  }];
  const { buildings } = parseOsmElements(elements, 50.4502, 30.5234, 70000);
  assert.equal(buildings.length, 1);
  assert.equal(buildings[0]!.h, 10);
});

test('withinRideRadius: tiles at and beyond the boundary', () => {
  // Centre tile touches the city centre (NW corner) → within
  assert.ok(withinRideRadius(0, 0));
  // Tile fully north-west of centre
  assert.ok(withinRideRadius(-1, -1));
  // Tile 10 steps south: nearest point exactly 2000 m away → within
  assert.ok(withinRideRadius(10, 0));
  // Tile 11 steps south: nearest point 2200 m → outside
  assert.ok(!withinRideRadius(11, 0));
  // Diagonal far away
  assert.ok(!withinRideRadius(15, 15));
});

test('fetchTile: writes file to cache on first call', async () => {
  reset();
  const buf = await fetchTile(DEFAULT_CITY, 0, 0);
  assert.ok(buf instanceof Buffer && buf.length > 0, 'returned a buffer');
  // Decode it to verify it was actually encoded properly.
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  const tile = decodeTile(ab);
  assert.equal(tile.version, 1);
  assert.ok(tile.buildings.length >= 2);
  assert.ok(tile.roads.length >= 1);
});

test('fetchTile: second call served from disk with no fetch', async () => {
  reset();
  // Prime the cache.
  await fetchTile(DEFAULT_CITY, 1, 0);
  let fetched = 0;
  setFetch(((...args) => { fetched++; return mockFetch(...args as [unknown, unknown]); }) as typeof globalThis.fetch);
  await fetchTile(DEFAULT_CITY, 1, 0);
  assert.equal(fetched, 0, 'cache hit: no Overpass request');
  setFetch(mockFetch as typeof globalThis.fetch);
});

test('fetchTile: stale tile is returned immediately while re-fetch happens in background', async () => {
  reset();
  // Create an artificially old tile.
  const { mkdirSync: md, writeFileSync: wf } = await import('node:fs');
  const tileDir = join(tmpDir, DEFAULT_CITY.replace(/[^\w-]/g, '_'));
  md(tileDir, { recursive: true });
  const tilePath = join(tileDir, '2_0.tile');
  const fakeData = Buffer.from(encodeTile({ version: 1, originLat: 50.44, originLon: 30.52, scale: 1, buildings: [], roads: [], water: [] }));
  wf(tilePath, fakeData);
  // Age it past the TTL (use a time 8 days ago).
  const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  utimesSync(tilePath, old, old);

  let fetchCalled = false;
  setFetch(((...args) => { fetchCalled = true; return mockFetch(...args as [unknown, unknown]); }) as typeof globalThis.fetch);
  const buf = await fetchTile(DEFAULT_CITY, 2, 0);
  // Should return the stale tile immediately.
  assert.ok(buf instanceof Buffer && buf.length > 0);
  assert.deepEqual(buf, fakeData, 'returned stale tile');
  // A background re-fetch may or may not have been called yet, but should start.
  // Wait a tick to let the promise queue drain.
  await new Promise((r) => setImmediate(r));
  assert.ok(fetchCalled, 'background re-fetch was triggered');
  setFetch(mockFetch as typeof globalThis.fetch);
});

test('fetchTile: in-flight de-duplication — two callers share one Overpass request', async () => {
  reset();
  let fetchCount = 0;
  setFetch(((...args) => { fetchCount++; return mockFetch(...args as [unknown, unknown]); }) as typeof globalThis.fetch);
  const [a, b] = await Promise.all([fetchTile(DEFAULT_CITY, 3, 0), fetchTile(DEFAULT_CITY, 3, 0)]);
  assert.ok(a && b, 'both returned a buffer');
  assert.equal(fetchCount, 1, 'only one Overpass request fired');
  setFetch(mockFetch as typeof globalThis.fetch);
});

test('fetchTile: out-of-radius tile returns null', async () => {
  reset();
  const result = await fetchTile(DEFAULT_CITY, 20, 20);
  assert.equal(result, null);
});

test('circuit breaker opens after 5 consecutive failures and blocks further requests', async () => {
  _resetForTests();
  setCacheDir(tmpDir);
  setFetch(failingFetch as typeof globalThis.fetch);
  // Inject a no-op sleep so the exponential-backoff retries in overpassFetch and
  // the 2-second rate limiter in acquireSlot complete instantly.
  setSleep(() => Promise.resolve());

  // Fire 5 unique tile requests (each within radius) to accumulate 5 consecutive failures.
  const requests: Array<Promise<Buffer | null>> = [];
  for (let i = 0; i < 5; i++) requests.push(fetchTile(DEFAULT_CITY, i, 1).catch(() => null));
  await Promise.allSettled(requests);

  assert.ok(circuitOpen(DEFAULT_CITY), 'circuit is open after 5 failures');

  // A within-radius tile should return null immediately (no Overpass hit).
  let probeHit = false;
  setFetch(((_u: unknown, _i: unknown) => { probeHit = true; return mockFetch(_u, _i); }) as typeof globalThis.fetch);
  const r = await fetchTile(DEFAULT_CITY, 0, 2);
  assert.equal(r, null, 'null returned while circuit is open');
  assert.equal(probeHit, false, 'no Overpass request while circuit is open');

  setFetch(mockFetch as typeof globalThis.fetch);
  _resetForTests(); // also resets _sleep to default
});

test('concurrency limit: at most 2 simultaneous Overpass requests', async () => {
  reset();
  let concurrent = 0, maxConcurrent = 0;
  const slowFetch = ((_url: unknown, _init: unknown) => {
    concurrent++;
    if (concurrent > maxConcurrent) maxConcurrent = concurrent;
    return new Promise<Response>((resolve) => {
      setTimeout(() => { concurrent--; resolve(new Response(JSON.stringify(CANNED_RESPONSE), { status: 200 })); }, 50);
    });
  }) as typeof globalThis.fetch;
  setFetch(slowFetch);

  // Fire 4 unique tile requests at once.
  await Promise.all([
    fetchTile(DEFAULT_CITY, 0, 1),
    fetchTile(DEFAULT_CITY, 1, 1),
    fetchTile(DEFAULT_CITY, 0, 2),
    fetchTile(DEFAULT_CITY, 1, 2),
  ]);
  assert.ok(maxConcurrent <= 2, `max concurrent was ${maxConcurrent}, want ≤ 2`);
  setFetch(mockFetch as typeof globalThis.fetch);
});

test('tile size: a 200 m Kyiv tile has a reasonable byte count (> 50 B)', async () => {
  reset();
  const buf = await fetchTile(DEFAULT_CITY, 0, 0);
  assert.ok(buf && buf.length > 50, `tile is ${buf?.length ?? 0} bytes`);
});
