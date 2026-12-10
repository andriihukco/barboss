import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMap, MIN_PIN } from '../server/playerMap';
import { searchPlaces } from '../server/places';

const id = (q: string) => searchPlaces(q, 1)[0].id;

test('a settlement gets a pin only from three people; smaller groups count in the total alone', () => {
  const lviv = id('Львів'), bucha = id('Буча');
  const m = buildMap([[lviv, 5], [bucha, 2]]);
  assert.equal(m.total, 7);
  assert.deepEqual(m.pins.map((p) => [p.name, p.n]), [['Львів', 5]]);
  assert.equal(MIN_PIN, 3);
});

test('an oblast shows its total from three people, and the part without a pin of its own as one pin', () => {
  const a = id('Буча'), b = id('Ірпінь');
  const m = buildMap([[a, 2], [b, 2], [id('Львів'), 1]]);
  const kyiv = m.oblasts.find((o) => o.name.startsWith('Київська'));
  assert.equal(kyiv?.n, 4);
  assert.equal(kyiv?.rest, 4, 'two small groups together are four people with no pin of their own');
  assert.equal(m.oblasts.some((o) => o.name.startsWith('Львівська')), false, 'one person in an oblast is never shown');
  assert.equal(m.total, 5);
});

test('unknown ids and empty counts are ignored', () => {
  assert.deepEqual(buildMap([[999999999, 9], [id('Львів'), 0]]), { total: 0, pins: [], oblasts: [] });
});
