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

test('the map has a border for every oblast the server knows, under the same name, and nothing else', async () => {
  const { readFileSync } = await import('node:fs');
  const borders = JSON.parse(readFileSync('src/ui/oblasts.json', 'utf8')) as { regions: { n: string; rings: number[][][] }[] };
  const known = (JSON.parse(readFileSync('server/data/places.json', 'utf8')) as { oblasts: string[] }).oblasts;
  assert.deepEqual(borders.regions.map((r) => r.n).sort(), [...known].sort());
  for (const r of borders.regions) {
    assert.ok(r.rings.length > 0 && r.rings.every((g) => g.length >= 3), `${r.n} has a ring`);
    assert.ok(r.rings.flat().every(([lo, la]) => lo > 21 && lo < 41 && la > 44 && la < 53), `${r.n} lies in Ukraine`);
  }
});
