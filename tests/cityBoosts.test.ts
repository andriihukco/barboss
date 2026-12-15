import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOSTS, BOOST_KINDS, Boosts, placeBoosts } from '../src/game/cityBoosts';
import { SURF_ASPHALT } from '../src/game/osmTile';

const way = (...points: [number, number][]) => ({ points: points.map(([x, z]) => ({ x, z })), width: 10, surface: SURF_ASPHALT });
const roads = [way([-300, 40], [500, 40]), way([-300, 160], [500, 160])];

test('boosts lie along car roads, apart from each other, every kind, always in the same places', () => {
  // Four tiles side by side whose data all hold the same long roads, as on the real map.
  const a = [0, 1, 2, 3].flatMap((i) => placeBoosts(roads.map((r) => ({ ...r, points: r.points.map((p) => ({ x: p.x - i * 200, z: p.z })) })), `0:${i}`, i * 200, 0));
  assert.ok(a.length >= 4 && a.length <= 16, `${a.length}`); assert.deepEqual(placeBoosts(roads, 't', 0, 0), placeBoosts(roads, 't', 0, 0));
  assert.ok(new Set(a.map((s) => s.kind)).size >= 3);
  for (const s of a) { assert.ok(Math.min(Math.abs(s.z - 40), Math.abs(s.z - 160)) < 5, 'on the road'); for (const o of a) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) >= 40, 'apart'); }
  assert.equal(placeBoosts(roads.map((r) => ({ ...r, width: 3 })), 't', 0, 0).length, 0);
});

test('a boost works for its time, its spot waits longer, and the wait outlives the tile', () => {
  for (const kind of BOOST_KINDS) {
    const b = new Boosts(), spot = { id: 't:0', kind, x: 10, z: 10 }; b.add('t', [spot]);
    assert.equal(b.take(20, 10, 0, 0), null, 'too far'); assert.equal(b.take(10, 10, 9, 0), null, 'too high');
    assert.equal(b.take(11, 10, 0, 0), kind); assert.equal(b.take(10, 10, 0, 1), null, 'already taken');
    assert.equal(b.on(kind, BOOSTS[kind].ms - 1), true); assert.equal(b.on(kind, BOOSTS[kind].ms), false); assert.deepEqual(b.active(BOOSTS[kind].ms), []);
    b.remove('t'); b.add('t', [spot]);
    assert.ok(b.wait(spot, 1000) > 0, 'riding off and back does not refill it');
    assert.equal(b.wait(spot, BOOSTS[kind].wait), 0); assert.equal(b.take(10, 10, 0, BOOSTS[kind].wait), kind);
    assert.ok(BOOSTS[kind].wait > BOOSTS[kind].ms);
  }
});

test('different boosts work together, and a second one of the same kind adds its time, up to double', () => {
  const b = new Boosts(), ms = BOOSTS.turbo.ms; b.add('t', [{ id: 'a', kind: 'turbo', x: 0, z: 0 }, { id: 'b', kind: 'turbo', x: 50, z: 0 }, { id: 'c', kind: 'turbo', x: 100, z: 0 }, { id: 'd', kind: 'giant', x: 150, z: 0 }]);
  b.take(0, 0, 0, 0); b.take(50, 0, 0, 1000); assert.equal(b.active(1000)[0].left, 2 * ms - 1000); b.take(100, 0, 0, 1000); assert.equal(b.active(1000)[0].left, 2 * ms);
  b.take(150, 0, 0, 2000); assert.ok(b.on('turbo', 2000) && b.on('giant', 2000));
});

test('nitro on nitro counts the bottles, up to three, and starts again from one when it has burnt out', () => {
  const b = new Boosts(), ms = BOOSTS.turbo.ms; b.add('t', [0, 1, 2, 3, 4].map((i) => ({ id: `${i}`, kind: 'turbo' as const, x: i * 50, z: 0 })));
  assert.equal(b.nitro(0), 0);
  for (const [i, n] of [1, 2, 3, 3].entries()) { assert.equal(b.take(i * 50, 0, 0, i * 100), 'turbo'); assert.equal(b.nitro(i * 100), n); assert.equal(b.active(i * 100)[0].level, n); }
  assert.equal(b.nitro(300 + 2 * ms), 0); b.take(200, 0, 0, 400 + 2 * ms); assert.equal(b.nitro(400 + 2 * ms), 1);
});
