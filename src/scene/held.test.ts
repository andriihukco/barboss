import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COCKTAILS } from '../game/content';
import { heldOf, heldThing, sameGlass } from './held';

test('what is in both hands goes to the others and comes back the same', () => {
  for (const right of [null, 'phone', 'cig', 'stick', 'vape', 'snow'] as const) for (const glass of [null, COCKTAILS[2]]) {
    const back = heldThing(heldOf(right, glass), 'idle')!;
    assert.equal(back.right, right, heldOf(right, glass)); assert.ok(sameGlass(back.glass, glass), heldOf(right, glass));
  }
  assert.ok(heldOf('cig', COCKTAILS[0]).length <= 48, 'fits what the hall keeps');
  assert.equal(heldThing(undefined, 'phone'), undefined, 'an older page: the pose decides');
  assert.equal(heldThing('glass:nope', 'sip')!.glass, null, 'an unknown cocktail is no glass');
  assert.equal(heldThing('', 'smoke')!.right, 'cig', 'a smoker holds the cigarette');
  assert.equal(heldThing('glass:try-vyshni', 'idle')!.glass?.id, 'try-vyshni', 'an older page with a glass alone');
  assert.ok(sameGlass({ ...COCKTAILS[0] }, COCKTAILS[0]));
  assert.ok(!sameGlass(COCKTAILS[0], COCKTAILS[1]));
});
