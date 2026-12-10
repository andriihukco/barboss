import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fold, placeById, placeIdOf, searchPlaces } from '../server/places';

test('typing the start of a name finds big places first', () => {
  const r = searchPlaces('льв');
  assert.equal(r[0].name, 'Львів');
  assert.ok(r.length <= 8);
});
test('apostrophes, case and hyphens do not matter', () => {
  assert.equal(fold("Кам’янець-Подільський"), fold("кам'янець подільський"));
  assert.ok(searchPlaces("кам'янець-по").some((p) => p.name.startsWith('Кам')));
});
test('villages are there too, and an oblast narrows the search', () => {
  assert.ok(searchPlaces('Яцьки').length >= 1);
  const all = searchPlaces('Нова', 8), one = searchPlaces('Нова, Харків', 8);
  assert.ok(one.every((p) => p.oblast.startsWith('Харків')));
  assert.ok(all.length > 0);
});
test('an id gives back the same place, and a made-up id gives nothing', () => {
  const id = placeIdOf('Київ');
  assert.ok(id);
  assert.equal(placeById(id!)?.name, 'Київ');
  assert.equal(placeById(-5), null);
  assert.equal(searchPlaces('').length, 0);
});
