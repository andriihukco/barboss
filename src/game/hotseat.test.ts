import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MATCHES } from './games';
import { canHotseat, higher, HOTSEAT, said } from './hotseat';

test('the higher score wins, the same score is a draw, and it is said in words', () => {
  assert.equal(higher(10, 4), 0);
  assert.equal(higher(4, 10), 1);
  assert.equal(higher(0, 0), 'draw');
  assert.equal(said(1), 'Гравець 2 виграв');
  assert.equal(said('draw'), 'Нічия');
});

test('two on one device is offered for open games only: no hidden fleets, no physics shots', () => {
  for (const g of HOTSEAT) assert.ok(g in MATCHES, g);
  assert.equal(canHotseat('chess'), true);
  assert.equal(canHotseat('sea'), false, 'each side hides a fleet');
  assert.equal(canHotseat('pool'), false);
  assert.equal(canHotseat('hockey'), false);
  assert.equal(canHotseat('dice'), false, 'against the bar');
});
