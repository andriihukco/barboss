import assert from 'node:assert/strict';
import test from 'node:test';
import { createNav, STATIONS, START_IN } from '../src/game/layout';

test('every back room place can be walked to from the entrance', () => {
  const nav = createNav(0);
  for (const id of ['staff', 'security', 'wc', 'tv']) {
    const spot = STATIONS.find((s) => s.id === id)!.spot;
    assert.ok(nav.isFree(spot.x, spot.z), `${id}: the spot is inside something`);
    const path = nav.path(START_IN, spot);
    const end = path[path.length - 1];
    assert.ok(end && Math.hypot(end.x - spot.x, end.z - spot.z) < 0.3, `${id}: no way there`);
  }
});
