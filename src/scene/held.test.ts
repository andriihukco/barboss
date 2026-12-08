import assert from 'node:assert/strict';
import test from 'node:test';
import { COCKTAILS } from '../game/content';
import { heldOf, heldThing, sameHeld } from './held';

test('what is in the hand reaches the others as it is', () => {
  for (const h of [null, 'phone', 'cig', 'snow', COCKTAILS[2]] as const) assert.ok(sameHeld(heldThing(heldOf(h), 'idle')!, h), String(heldOf(h)));
  assert.equal(heldThing(undefined, 'phone'), undefined, 'an older page: the pose decides');
  assert.equal(heldThing('glass:nope', 'sip'), null, 'an unknown cocktail is no glass');
  assert.equal(heldThing('', 'smoke'), 'cig', 'a smoker holds the cigarette');
  assert.equal(heldThing('', 'idle'), null);
  assert.ok(sameHeld({ ...COCKTAILS[0] }, COCKTAILS[0]));
  assert.ok(!sameHeld(COCKTAILS[0], COCKTAILS[1]));
});
