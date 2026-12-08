import test from 'node:test';
import assert from 'node:assert/strict';
import { BAR_END, BAR_GATE, KEEPER, START_IN, createNav } from './layout';

test('the bar is shut on the left, and the way behind it goes through the half-door on the right', () => {
  const nav = createNav(), z = (BAR_GATE.z0 + BAR_GATE.z1) / 2;
  assert.ok(!nav.isFree(BAR_END.x, -3.8), 'the solid end');
  assert.ok(nav.isFree(BAR_GATE.x, z - 0.1) || nav.isFree(BAR_GATE.x, z + 0.1), 'the half-door stops nobody');
  assert.ok(nav.isFree(KEEPER.x, KEEPER.z), 'the barman still has his spot');
  assert.ok(nav.path(START_IN, KEEPER).some((p) => p.x > BAR_GATE.x), 'and the way to it goes round by the half-door');
  assert.ok(nav.isFree(-3.4, -5), 'the games doorway beside the solid end stays open');
});
