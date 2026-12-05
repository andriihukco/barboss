import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clothe } from '../server/halls';
import { DEFAULT_APPEARANCE, petNameOk, sanitizeAppearance } from '../src/models/look';

const card = { nick: 'Гість', aura: 0, owned: [] as string[] };

test('a pet name is kept only for a hero who has a pet, and only when it is a plain name', () => {
  assert.equal(sanitizeAppearance({ ...DEFAULT_APPEARANCE, pet: 'dog-corgi', petName: '  Рекс ' }).petName, 'Рекс');
  assert.equal(sanitizeAppearance({ ...DEFAULT_APPEARANCE, pet: '', petName: 'Рекс' }).petName, undefined);
  for (const bad of ['', '1', 'x'.repeat(17), '<b>', 'Рекс\nА']) assert.equal(sanitizeAppearance({ ...DEFAULT_APPEARANCE, pet: 'cat-grey', petName: bad }).petName, undefined, JSON.stringify(bad));
  assert.equal(petNameOk({ petName: '' }), true); assert.equal(petNameOk({ petName: '<b>' }), false);
});

test('the server drops a pet name that breaks the rule against rude words', () => {
  const ok = clothe({ ...DEFAULT_APPEARANCE, pet: 'dog-lab', petName: 'Бублик' }, card) as { petName?: string };
  assert.equal(ok.petName, 'Бублик');
  const rude = clothe({ ...DEFAULT_APPEARANCE, pet: 'dog-lab', petName: 'хуй' }, card) as { petName?: string };
  assert.equal(rude.petName, undefined);
});
