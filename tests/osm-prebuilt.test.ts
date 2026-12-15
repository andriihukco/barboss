/**
 * Tests for the prebuilt-tile path in server/osm.ts.
 *
 * Rules under test:
 *  1. A prebuilt tile is served from disk with no Overpass (fetch) call.
 *  2. A missing tile in a city that has a prebuilt directory returns null — no fetch.
 *  3. A city with no prebuilt directory still falls through to the Overpass path.
 *  4. cleanOsmCache does not touch the prebuilt directory.
 */

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { after, before, test } from 'node:test';
import { encodeTile } from '../src/game/osmTile';
import {
  fetchTile,
  setCacheDir, setFetch, setSleep, setPrebuiltDir,
  cleanOsmCache, _resetForTests, DEFAULT_CITY,
} from '../server/osm';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function emptyTile(): Buffer {
  return Buffer.from(
    encodeTile({ version: 1, originLat: 50.45, originLon: 30.52, scale: 1,
                 buildings: [], roads: [], water: [] }),
  );
}

function mockFetch(_url: unknown, _init: unknown): Promise<Response> {
  return Promise.resolve(new Response(JSON.stringify({ elements: [] }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }));
}

// ---------------------------------------------------------------------------
// Test setup
// ---------------------------------------------------------------------------

let cacheBase: string;
let prebuiltBase: string;

before(() => {
  cacheBase    = mkdtempSync(join(tmpdir(), 'osm-cache-'));
  prebuiltBase = mkdtempSync(join(tmpdir(), 'osm-prebuilt-'));
  setCacheDir(cacheBase);
  setPrebuiltDir(prebuiltBase);
  setFetch(mockFetch as typeof globalThis.fetch);
  setSleep(() => Promise.resolve()); // no real waits in these tests
  _resetForTests();
});

after(() => {
  try { rmSync(cacheBase,    { recursive: true }); } catch { /* gone */ }
  try { rmSync(prebuiltBase, { recursive: true }); } catch { /* gone */ }
});

function reset() {
  _resetForTests();
  // Wipe cache but leave the prebuilt base intact.
  try {
    for (const f of (require('node:fs') as typeof import('node:fs')).readdirSync(cacheBase)) {
      rmSync(join(cacheBase, f), { recursive: true });
    }
  } catch { /* empty */ }
}

/** Create a prebuilt tile file at <prebuiltBase>/<cityKey>/<z>_<x>.tile. */
function writePrebuilt(cityKey: string, tZ: number, tX: number): Buffer {
  const dir = join(prebuiltBase, cityKey);
  mkdirSync(dir, { recursive: true });
  const buf = emptyTile();
  writeFileSync(join(dir, `${tZ}_${tX}.tile`), buf);
  return buf;
}

const SAFE_KEY = DEFAULT_CITY.replace(/[^\w-]/g, '_');

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test('prebuilt tile is served from disk with no Overpass call', async () => {
  reset();
  const expected = writePrebuilt(SAFE_KEY, 0, 0);

  let fetchCalled = false;
  setFetch(((...a) => { fetchCalled = true; return mockFetch(...a as [unknown, unknown]); }) as typeof globalThis.fetch);

  const buf = await fetchTile(DEFAULT_CITY, 0, 0);

  assert.ok(buf instanceof Buffer && buf.length > 0, 'returned a buffer');
  assert.deepEqual(buf, expected, 'returned the prebuilt tile exactly');
  assert.equal(fetchCalled, false, 'no Overpass request fired');

  setFetch(mockFetch as typeof globalThis.fetch);
  // Clean up the prebuilt dir for subsequent tests.
  rmSync(join(prebuiltBase, SAFE_KEY), { recursive: true });
});

test('missing tile in a city with a prebuilt directory returns null — no Overpass call', async () => {
  reset();
  // Create the city directory but do NOT write any tile files.
  mkdirSync(join(prebuiltBase, SAFE_KEY), { recursive: true });

  let fetchCalled = false;
  setFetch(((...a) => { fetchCalled = true; return mockFetch(...a as [unknown, unknown]); }) as typeof globalThis.fetch);

  const result = await fetchTile(DEFAULT_CITY, 0, 0);

  assert.equal(result, null, 'null for absent tile in prebuilt city');
  assert.equal(fetchCalled, false, 'no Overpass request');

  setFetch(mockFetch as typeof globalThis.fetch);
  rmSync(join(prebuiltBase, SAFE_KEY), { recursive: true });
});

test('city with no prebuilt directory falls through to the Overpass path', async () => {
  reset();
  // No prebuilt directory for DEFAULT_CITY.  The Overpass mock returns an empty
  // elements list, so a valid (empty) tile is written and returned.

  let fetchCalled = false;
  setFetch(((...a) => { fetchCalled = true; return mockFetch(...a as [unknown, unknown]); }) as typeof globalThis.fetch);

  const buf = await fetchTile(DEFAULT_CITY, 0, 0);

  assert.ok(buf instanceof Buffer && buf.length > 0, 'buffer returned via Overpass path');
  assert.equal(fetchCalled, true, 'Overpass request was made');

  setFetch(mockFetch as typeof globalThis.fetch);
});

test('cleanOsmCache does not touch the prebuilt directory', async () => {
  reset();
  const expected = writePrebuilt(SAFE_KEY, 1, 0);

  // Calling cleanOsmCache should leave the prebuilt file intact.
  cleanOsmCache();

  // The prebuilt tile must still be readable.
  const buf = await fetchTile(DEFAULT_CITY, 1, 0);
  assert.deepEqual(buf, expected, 'prebuilt tile survived cache eviction');

  rmSync(join(prebuiltBase, SAFE_KEY), { recursive: true });
});

test('the navigator gets the whole city in one gzipped file, made once, and other cities get Kyiv', async () => {
  const { fetchCityMap } = await import('../server/osm'), { decodeCityMap } = await import('../src/game/cityMap'), { gunzipSync } = await import('node:zlib');
  setPrebuiltDir(join(import.meta.dirname, '../server/osm-prebuilt'));
  const a = await fetchCityMap('Київ'); assert.ok(a && a.length < 150_000, `${a?.length}`); assert.equal(await fetchCityMap('Львів'), a);
  const b = gunzipSync(a); assert.ok(decodeCityMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer).roads.length > 500);
});
