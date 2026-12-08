import assert from 'node:assert/strict';
import test from 'node:test';
import { KEPT, STOCK_EFFECT, carried, carriedCount } from '../src/game/bag';
import { MEDICINE, SECRETS, SHOP } from '../src/game/content';

const none = { cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: {} };

test('every vending item that is not a pocket stock, every medicine and every secret cocktail can be kept and used', () => {
  const ids = [...SHOP.filter((s) => !s.stock && !s.gear && !s.needs).map((s) => s.id), ...MEDICINE.map((m) => m.id), ...SECRETS.map((s) => s.id)];
  assert.deepEqual(KEPT.map((k) => k.id), ids);
  assert.ok(KEPT.every((k) => k.verb && Object.keys(k.gives).length > 0));
  assert.deepEqual(KEPT.filter((k) => k.verb === 'Випити').map((k) => k.id), ['red-bull', 'zhyvchyk', 'kvas', 'soda', ...SECRETS.map((s) => s.id)]);
});

test('the inventory lists only what the player has, with a number for the bag button', () => {
  assert.deepEqual(carried(none), []); assert.equal(carriedCount(none), 0);
  const list = carried({ ...none, cigarettes: 20, coffee: 1, bag: { 'red-bull': 2, charcoal: 1, gone: 5 } });
  assert.deepEqual(list.map((c) => [c.id, c.count, c.kind]), [['cigarettes', 20, 'cigarettes'], ['coffee', 1, 'stock'], ['red-bull', 2, 'bag'], ['charcoal', 1, 'bag']], 'unknown ids are ignored');
  assert.equal(carriedCount({ ...none, snack: 2, bag: { kvas: 3 } }), 5);
  assert.equal(list.find((c) => c.id === 'coffee')!.gives, STOCK_EFFECT.coffee);
});

test('smoking gear shows in the inventory: a device is smoked, a lighter picked; sticks and liquid are lit', () => {
  const list = carried({ ...none, bag: { heater: 1, 'heat-sticks': 20, vape: 1, 'vape-liquid': 3, 'lighter-clip': 1 } });
  assert.deepEqual(list.map((c) => [c.id, c.kind, c.verb]), [['heat-sticks', 'smoke', 'Закурити'], ['vape-liquid', 'smoke', 'Подимити'], ['heater', 'gear', 'Закурити'], ['vape', 'gear', 'Подимити'], ['lighter-clip', 'gear', 'Взяти']]);
});
