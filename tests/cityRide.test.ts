/**
 * Tests for TileManager and CityRide boundary logic.
 *
 * Run (from repo root):
 *   npx tsx --test --test-concurrency=1 tests/cityRide.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { type OsmTile, RIDE_RADIUS_M } from '../src/game/osmTile';
import {
  TileManager,
  type TileLoader,
  type TileBuilder,
  type TileClock,
} from '../src/scene/TileManager';
import { CityRide } from '../src/scene/CityRide';

// ---- shared test helpers ----------------------------------------------------

/** Minimal tile that satisfies the OsmTile type. */
const FIXTURE: OsmTile = {
  version: 1, originLat: 50.45, originLon: 30.52, scale: 1,
  buildings: [{ x: 100, z: 100, w: 20, d: 15, h: 12, yaw: 0, type: 0 }],
  roads:     [{ points: [{ x: 0, z: 100 }, { x: 200, z: 100 }], width: 10, surface: 1 }],
  water:     [],
};

/** Instant-resolve loader that returns FIXTURE for every tile. */
const resolveAll: TileLoader = async () => FIXTURE;

/** Loader that returns null (empty cell) for every tile. */
const resolveEmpty: TileLoader = async () => null;

/** Minimal builder — returns a bare Group (no geometry allocated). */
const noopBuilder: TileBuilder = () => new THREE.Group();

/** Stationary clock. */
const zeroClock: TileClock = () => 0;

type Resolver = () => void;

/** Returns a loader where each pending call waits until the caller resolves it. */
function hangingLoader(): { loader: TileLoader; resolvers: Resolver[] } {
  const resolvers: Resolver[] = [];
  const loader: TileLoader = (_tz, _tx) =>
    new Promise<OsmTile | null>(resolve => resolvers.push(() => resolve(FIXTURE)));
  return { loader, resolvers };
}

/** Waits one microtask tick (lets pending promises settle). */
const nextTick = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

/** Create a TileManager with the given loader and return its helper objects. */
function makeManager(loader: TileLoader, clock: TileClock = zeroClock) {
  const added:   Array<{ tz: number; tx: number }> = [];
  const removed: Array<{ tz: number; tx: number }> = [];
  const mgr = new TileManager(
    loader,
    noopBuilder,
    clock,
    (_g, tz, tx) => added.push({ tz, tx }),
    (_g, tz, tx) => removed.push({ tz, tx }),
    () => {},
  );
  return { mgr, added, removed };
}

// ============================================================================
// TileManager — 3×3 window on start
// ============================================================================

test('3×3 window: requests all 9 tiles within radius at start', async () => {
  const { mgr, added } = makeManager(resolveAll);
  mgr.update(0, 0);
  await nextTick();

  // All 9 tiles in the [-1,1] × [-1,1] window should be in the map.
  for (let tz = -1; tz <= 1; tz++) {
    for (let tx = -1; tx <= 1; tx++) {
      const t = mgr.tiles.get(`${tz}:${tx}`);
      assert.ok(t, `tile (${tz},${tx}) should be tracked`);
    }
  }
  // And they should all resolve to 'ready' (or 'empty' — here all resolve to FIXTURE).
  for (const t of mgr.tiles.values()) {
    assert.equal(t.status, 'ready', `tile (${t.tz},${t.tx}) should be ready, got ${t.status}`);
  }
  // onAdd called 9 times.
  assert.equal(added.length, 9, `expected 9 adds, got ${added.length}`);
  mgr.dispose();
});

// ============================================================================
// TileManager — moving one tile east
// ============================================================================

test('moving one tile east loads 3 new tiles and keeps the rest', async () => {
  const { mgr, added } = makeManager(resolveAll);

  // Load 3×3 at (0,0).
  mgr.update(0, 0);
  await nextTick();
  assert.equal(mgr.tiles.size, 9, 'should have 9 tiles after first update');
  const addedAfterFirst = added.length;

  // Move to tile (0, 1).
  mgr.update(0, 1);
  await nextTick();

  // 3 new tiles: (-1,2), (0,2), (1,2).
  for (let tz = -1; tz <= 1; tz++) {
    const t = mgr.tiles.get(`${tz}:2`);
    assert.ok(t, `new tile (${tz},2) should be in map`);
  }
  // Original 9 tiles remain (all within Chebyshev ≤ 3 of (0,1)).
  for (let tz = -1; tz <= 1; tz++) {
    for (let tx = -1; tx <= 1; tx++) {
      assert.ok(mgr.tiles.has(`${tz}:${tx}`), `old tile (${tz},${tx}) should still be in map`);
    }
  }
  // 3 new loads.
  assert.equal(added.length - addedAfterFirst, 3, `expected 3 new adds, got ${added.length - addedAfterFirst}`);
  mgr.dispose();
});

// ============================================================================
// TileManager — far tiles disposed
// ============================================================================

test('tiles beyond Chebyshev > 3 are disposed', async () => {
  const { mgr, removed } = makeManager(resolveAll);

  // Load at (0,0).
  mgr.update(0, 0);
  await nextTick();
  assert.equal(mgr.tiles.size, 9);

  // Move to (10, 10) — all original tiles are now at Chebyshev ≥ 10 > 3.
  mgr.update(10, 10);
  await nextTick();

  // All 9 original tiles should be gone from the map.
  for (let tz = -1; tz <= 1; tz++) {
    for (let tx = -1; tx <= 1; tx++) {
      assert.ok(!mgr.tiles.has(`${tz}:${tx}`), `old tile (${tz},${tx}) should be disposed`);
    }
  }
  // onRemove called for each tile that had a group (resolved tiles).
  assert.equal(removed.length, 9, `expected 9 removes, got ${removed.length}`);
  mgr.dispose();
});

// ============================================================================
// TileManager — no duplicate concurrent loads
// ============================================================================

test('no tile is started twice concurrently', async () => {
  const { loader, resolvers } = hangingLoader();
  const { mgr } = makeManager(loader);

  mgr.update(0, 0);
  mgr.update(0, 0); // second call before anything resolves

  // Three in-flight (the cap).
  assert.equal(mgr.inflightCount, 3, `expected 3 in-flight after two updates, got ${mgr.inflightCount}`);

  // All tiles should be either 'loading' (3) or 'pending' (remaining 6).
  let loadingCount = 0;
  let pendingCount = 0;
  for (const t of mgr.tiles.values()) {
    if (t.status === 'loading') loadingCount++;
    else if (t.status === 'pending') pendingCount++;
  }
  assert.equal(loadingCount, 3);
  assert.equal(pendingCount, 6);

  // Resolve them all to clean up.
  resolvers.forEach(r => r());
  await nextTick();
  mgr.dispose();
});

// ============================================================================
// TileManager — concurrency cap = 3
// ============================================================================

test('concurrency cap: at most 3 fetches in flight at once', async () => {
  const { loader, resolvers } = hangingLoader();
  const { mgr } = makeManager(loader);

  mgr.update(0, 0);
  assert.equal(mgr.inflightCount, 3, `should start exactly 3 (cap), got ${mgr.inflightCount}`);

  // Resolve one; a pending tile should immediately start.
  resolvers[0]!();
  await nextTick();
  assert.equal(mgr.inflightCount, 3, `after resolving one, should still have 3 in-flight (a pending one started)`);

  resolvers.forEach(r => r());
  await nextTick();
  mgr.dispose();
});

// ============================================================================
// TileManager — failure then auto-retry then success
// ============================================================================

test('failed tile retries with back-off and eventually succeeds', async () => {
  let now = 0;
  const clock: TileClock = () => now;

  // Fail (0,0) the first time.
  const failCountMap = new Map<string, number>();
  const loader: TileLoader = async (tz, tx) => {
    const k  = `${tz}:${tx}`;
    const n  = failCountMap.get(k) ?? 0;
    failCountMap.set(k, n + 1);
    if (n === 0) throw new Error('first failure');
    return FIXTURE;
  };

  const { mgr } = makeManager(loader, clock);
  mgr.update(0, 0);
  await nextTick();

  // All 9 tiles attempted; (0,0) failed on first call.
  const target = mgr.tiles.get('0:0')!;
  assert.ok(target, 'tile (0,0) must be tracked');
  assert.equal(target.status, 'failed', `expected failed, got ${target.status}`);
  assert.equal(target.retries, 1);
  // nextRetryAt should be ~RETRY_BASE_MS in the future.
  assert.ok(target.nextRetryAt > 0, 'nextRetryAt should be set');

  // Advance clock past the back-off.
  now = target.nextRetryAt + 1;
  mgr.update(0, 0);
  await nextTick();

  assert.equal(target.status, 'ready', `after retry, tile should be ready, got ${target.status}`);
  mgr.dispose();
});

// ============================================================================
// TileManager — outside-radius tiles never requested
// ============================================================================

test('tiles outside the ride radius are never requested', async () => {
  let calledWithOuter = false;
  const loader: TileLoader = async (tz, tx) => {
    // tile (11, 0): nearZ = 11*200 = 2200, dist > 2000 m — outside radius
    if (Math.abs(tz) >= 11 || Math.abs(tx) >= 11) calledWithOuter = true;
    return FIXTURE;
  };

  const { mgr } = makeManager(loader);
  // Rider at tile (10, 0): 3×3 window = tz ∈ [9,11], tx ∈ [-1,1].
  // tile (11, *) is outside the ride radius.
  mgr.update(10, 0);
  await nextTick();

  assert.ok(!calledWithOuter, 'should never request a tile outside the ride radius');
  assert.ok(!mgr.tiles.has('11:0'), 'tile (11,0) should not be in the map');
  assert.ok(!mgr.tiles.has('11:-1'), 'tile (11,-1) should not be in the map');
  assert.ok(!mgr.tiles.has('11:1'), 'tile (11,1) should not be in the map');
  mgr.dispose();
});

// ============================================================================
// TileManager — dispose() frees all
// ============================================================================

test('dispose() removes all tiles and clears the map', async () => {
  const removed: number[] = [];
  const mgr = new TileManager(
    resolveAll,
    noopBuilder,
    zeroClock,
    () => {},
    () => { removed.push(1); },
    () => {},
  );
  mgr.update(0, 0);
  await nextTick();

  const preCount = mgr.tiles.size;
  assert.ok(preCount > 0, 'should have tiles before dispose');

  mgr.dispose();
  assert.equal(mgr.tiles.size, 0, 'map must be empty after dispose');
  assert.equal(removed.length, preCount, `onRemove called ${removed.length} times, expected ${preCount}`);
});

// ============================================================================
// CityRide — boundary clamp
// ============================================================================

test('boundary clamp: position stays within 2 km radius', async () => {
  const ride = new CityRide({ loader: resolveEmpty, tileBuilder: noopBuilder });

  // Inject a position outside the boundary by directly calling update with a
  // large forward input for a large dt — the physics caps at RIDE speed.
  // We'll use a very large dt to push the rider far out.
  // With RIDE=6.5 m/s and dt=400s the rider would travel 2600 m from origin.
  ride.update(400, { forward: 1, turn: 0 });
  await nextTick();

  const { x, z } = ride.riderPos;
  const dist = Math.sqrt(x * x + z * z);
  assert.ok(
    dist <= RIDE_RADIUS_M + 0.01,
    `rider at dist=${dist.toFixed(1)} must be ≤ ${RIDE_RADIUS_M} m`,
  );
  ride.dispose();
});

// ============================================================================
// CityRide — boundary event rate limit
// ============================================================================

test('boundary event fires at most once per 1.5 s', async () => {
  let now = 0;
  const clock: TileClock = () => now;
  const ride = new CityRide({ loader: resolveEmpty, tileBuilder: noopBuilder, clock });

  let events = 0;
  ride.onBoundary(() => { events++; });

  // Large dt pushes rider well past the 2 km boundary (RIDE=6.5 × 400 = 2600 m).
  ride.update(400, { forward: 1, turn: 0 });
  await nextTick();
  assert.equal(events, 1, 'first hit should fire');

  // Second large push: within cooldown (now still = 0).
  ride.update(400, { forward: 1, turn: 0 });
  await nextTick();
  assert.equal(events, 1, 'second hit within cooldown should not fire');

  // Advance clock past the cooldown, then push again.
  now = 1_600;
  ride.update(400, { forward: 1, turn: 0 });
  await nextTick();
  assert.equal(events, 2, 'hit after cooldown should fire again');

  ride.dispose();
});

// ============================================================================
// CityRide — dispose() frees all tiles
// ============================================================================

test('CityRide dispose() clears all tile groups', async () => {
  const groups: THREE.Group[] = [];
  const builder: TileBuilder = () => { const g = new THREE.Group(); groups.push(g); return g; };
  const ride = new CityRide({ loader: resolveAll, tileBuilder: builder });

  // Trigger a couple of tile loads.
  ride.update(0.016, { forward: 0, turn: 0 });
  await nextTick();

  const before = groups.length;
  assert.ok(before > 0, 'some tiles should have been built');

  ride.dispose();
  // The root group should be cleared (no children after dispose).
  assert.equal(ride.root.children.length, 0, 'root should have no children after dispose');
});

// ============================================================================
// Performance: triangle count for a 3×3 window of prebuilt tiles
// ============================================================================

test('triangle budget: 3×3 real prebuilt tiles fit within 200 k', async t => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { join }  = await import('node:path');
  const { decodeTile, buildTileMesh, disposeTile, tileTriangles } =
    await Promise.all([
      import('../src/game/osmTile'),
      import('../src/scene/cityTile'),
    ]).then(([game, scene]) => ({ ...game, ...scene }));

  const prebuilt = join(import.meta.dirname, '../server/osm-prebuilt/____');
  if (!existsSync(prebuilt)) {
    t.skip('no prebuilt tiles on this machine');
    return;
  }

  let total = 0;
  let loaded = 0;
  const groups: ReturnType<typeof buildTileMesh>[] = [];

  for (let tz = -1; tz <= 1; tz++) {
    for (let tx = -1; tx <= 1; tx++) {
      const path = join(prebuilt, `${tz}_${tx}.tile`);
      if (!existsSync(path)) continue;
      const buf   = readFileSync(path);
      // buf is a Node Buffer (a view into a pooled ArrayBuffer); slice out the exact bytes.
      const ab    = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      const tile  = decodeTile(ab);
      const group = buildTileMesh(tile, { winter: false });
      const tris  = tileTriangles(group);
      total += tris;
      loaded++;
      groups.push(group);
    }
  }

  for (const g of groups) disposeTile(g);

  assert.ok(loaded > 0, 'at least one prebuilt tile should exist');
  // Per-tile budget: 2 900 tris × 9 tiles = 26 100; actual budget 200 k.
  assert.ok(
    total <= 200_000,
    `3×3 window totals ${total.toLocaleString()} tris, budget is 200 000`,
  );

  // Log for the report.
  console.log(`[triangle budget] ${loaded} tiles loaded, total tris: ${total.toLocaleString()}`);
});

test('steering: D turns the rider to the right, A to the left', () => {
  // x east, z south: a positive yaw turns left, so D must lower it.
  const turned = (turn: number): number => {
    const ride = new CityRide({ loader: resolveEmpty, tileBuilder: noopBuilder });
    const y0 = ride.riderYaw;
    for (let i = 0; i < 120; i++) ride.update(0.016, { forward: 1, turn });
    return ride.riderYaw - y0;
  };
  assert.ok(turned(1) < 0, 'D lowers the yaw (right)');
  assert.ok(turned(-1) > 0, 'A raises the yaw (left)');
});
