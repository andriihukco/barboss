import assert from 'node:assert/strict';
import test from 'node:test';
import { Coins, placeCoins } from '../src/game/cityCoins';
import { SURF_ASPHALT } from '../src/game/osmTile';

const road = (z: number, width = 10) => ({ points: [{ x: -300, z }, { x: 500, z }], width, surface: SURF_ASPHALT });
const tile = (i: number) => placeCoins([road(40), road(160)], `0:${i}`, i * 200, 0);

test('coins lie in rows on car roads, the same for everyone, some of them in the air', () => {
  const all = [0, 1, 2, 3].flatMap(tile); assert.deepEqual(tile(0), tile(0)); assert.ok(all.length > 40, `${all.length}`);
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const c of all) { assert.ok(Math.min(Math.abs(c.z - 40), Math.abs(c.z - 160)) < 5, 'on the road'); assert.ok(c.y >= 1 && c.y <= 18); }
  assert.ok(all.some((c) => c.y > 12) && all.some((c) => c.y === 1));
  assert.equal(placeCoins([road(40, 3)], 't', 0, 0).length, 0, 'not on paths');
});
test('a fast rider takes every coin on the way, one who passes beside or above takes none', () => {
  const row = [0, 4, 8, 12].map((x, i) => ({ id: `${i}`, x, y: 1, z: 0 })), at = (z: number, y = 0, size = 1) => { const c = new Coins(); c.add('t', row); return c.take({ x: -2, z }, { x: 14, y, z }, size, 0).length; };
  assert.equal(at(0), 4); assert.equal(at(3), 0, 'beside'); assert.equal(at(0, 9), 0, 'above'); assert.equal(at(3, 0, 2.4), 4, 'the giant reaches');
});
test('a taken coin counts once, comes back after a minute, and riding off and back does not refill it', () => {
  const c = new Coins(), one = [{ id: 'a', x: 0, y: 1, z: 0 }], go = (now: number) => c.take({ x: -1, z: 0 }, { x: 1, y: 0, z: 0 }, 1, now).length; c.add('t', one);
  assert.equal(go(0), 1); assert.equal(go(100), 0); c.remove('t'); assert.equal(c.near(0, 0, 50, 0).length, 0); c.add('t', one); assert.equal(go(200), 0); assert.equal(go(60_000), 1); assert.equal(c.count, 2);
});
