import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DRINKS, EFFECTS, MENU } from './content';
import { judgeMix } from './logic';

test('every drink on the menu is sold by the server at the price shown', () => {
  const sql = readFileSync(new URL('../../server/migrations/049_full_bar.sql', import.meta.url), 'utf8');
  const sold = new Map([...sql.matchAll(/\('([a-z-]+)', (\d+)\)/g)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(sold, new Map(DRINKS.map((d) => [d.id, d.price])));
  assert.equal(new Set(MENU.map((d) => d.id)).size, MENU.length);
  for (const d of MENU) assert.ok(EFFECTS[d.kind], d.id);
});

test('a drink that is not a cocktail is one choice and pays as a simple serve', () => {
  const [beer, other] = DRINKS.filter((d) => d.kind === 'beer');
  assert.equal(judgeMix(beer, { base: beer.name, mixer: null, garnish: null }), 'serve_ok');
  assert.equal(judgeMix(beer, { base: other.name, mixer: null, garnish: null }), null);
  assert.equal(judgeMix(beer, { base: null, mixer: null, garnish: null }), null);
});
