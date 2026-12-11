import test from 'node:test';
import assert from 'node:assert/strict';
import { streetGeometry, STREET_PLAIN } from '../src/scene/cityStreet';
import { SURF_ASPHALT } from '../src/game/osmTile';

const road = (pts: [number, number][], width: number) => ({ points: pts.map(([x, z]) => ({ x, z })), width, surface: SURF_ASPHALT });
const tris = (g: { index: { count: number } | null } | null) => (g?.index?.count ?? 0) / 3;

test('a car road gets pavements; a footpath gets nothing', () => {
  assert.ok(tris(streetGeometry([road([[0, 0], [0, 80]], 8)], STREET_PLAIN)) > 20);
  assert.equal(streetGeometry([road([[0, 0], [0, 80]], 2)], STREET_PLAIN), null);
});

test('a side street ending on a road gets a zebra, and pavement stops at the crossing', () => {
  const main = road([[-100, 0], [100, 0]], 10), side = road([[0, 60], [0, 0]], 7);
  const alone = tris(streetGeometry([side], STREET_PLAIN)), both = tris(streetGeometry([main, side], STREET_PLAIN));
  assert.ok(both > alone, 'the main road and the zebra add triangles');
  const g = streetGeometry([main, side], STREET_PLAIN)!, pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    // no pavement slab (y = 0.14) lies on the crossing road's asphalt
    if (Math.abs(pos.getY(i) - 0.14) < 1e-6 && Math.abs(pos.getX(i)) < 3 && Math.abs(pos.getZ(i)) < 4) assert.fail('pavement across the junction');
  }
});
