import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_APPEARANCE } from '../models/look';
import { PROFESSIONS, asProfession, professionOf, professionPrice, professionsValid } from './professions';

test('every profession uses clothes that exist, for both genders', () => assert.ok(professionsValid()));
test('the first profession is free to everybody', () => {
  for (const g of ['female', 'male'] as const) assert.equal(professionPrice({ ...DEFAULT_APPEARANCE, gender: g }, PROFESSIONS[0].id, []), 0);
});
test('a profession keeps who the player is and is recognised again', () => {
  const me = { ...DEFAULT_APPEARANCE, name: 'Тест', gender: 'male' as const, skin: '#96623e', pet: 'dog-corgi', topColor: '#b3123d' };
  const a = asProfession(me, 'rocker');
  assert.equal(a.name, 'Тест'); assert.equal(a.skin, '#96623e'); assert.equal(a.pet, 'dog-corgi'); assert.equal(a.topColor, '');
  assert.equal(professionOf(a), 'rocker');
  assert.equal(professionOf({ ...a, hat: 'trucker' }), null);
});
test('a price counts only what is not owned', () => {
  const me = { ...DEFAULT_APPEARANCE, gender: 'male' as const };
  assert.equal(professionPrice(me, 'student', []), 200);
  assert.equal(professionPrice(me, 'student', ['outfit:student-m']), 0);
});
