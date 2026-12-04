import assert from 'node:assert/strict';
import test from 'node:test';
import { PET_FOOD } from '../src/game/content';
import { Appetite, CAT_COOLDOWN, MEAL_MOOD, PET_COOLDOWN, fade, feedRefusal, happier } from '../src/game/feeding';
import { PARK_PATCH, STATIONS, START_OUT, ZOO, createNav } from '../src/game/layout';

test('a pet eats once, then stays full until its cooldown has passed', () => {
  const cat = new Appetite(CAT_COOLDOWN);
  assert.equal(cat.feed(), true); assert.equal(cat.feed(), false, 'still full');
  assert.equal(cat.wait, CAT_COOLDOWN);
  cat.tick(CAT_COOLDOWN - 0.5); assert.equal(cat.wait, 1); assert.equal(cat.feed(), false);
  cat.tick(1); assert.equal(cat.wait, 0); assert.equal(cat.feed(), true);
  assert.ok(CAT_COOLDOWN > PET_COOLDOWN, 'the street cat waits longer than a pet that is brought along');
});

test('a meal raises the mood, which never goes above 1 and fades to 0', () => {
  assert.equal(happier(0), MEAL_MOOD); assert.equal(happier(0.8), 1);
  assert.ok(fade(1, 10) < 1 && fade(1, 10) > 0); assert.equal(fade(0.01, 1000), 0);
});

test('the player is told why feeding did not happen', () => {
  assert.equal(feedRefusal(0, true), null);
  assert.match(feedRefusal(0, false)!, /зоомагазині/); assert.match(feedRefusal(30, true)!, /30 с/); assert.match(feedRefusal(-1, true)!, /поруч/);
});

test('the zoo shop stands behind the park, sells food from the shop list and can be reached', () => {
  const zoo = STATIONS.find((s) => s.id === 'zoo')!;
  assert.equal(zoo.title, 'Зоомагазин'); assert.equal(zoo.outside, true); assert.deepEqual(zoo.actions, [['petfood', 'Купити корм']]);
  assert.ok(Math.abs(zoo.spot.x - PARK_PATCH.x) < PARK_PATCH.w / 2, 'its door is on the park path');
  assert.ok(zoo.spot.z > PARK_PATCH.z && zoo.spot.z < ZOO.z, 'the customer stands between the park and the front');
  const end = createNav(0).path(START_OUT, zoo.spot).at(-1);
  assert.ok(end && Math.hypot(end.x - zoo.spot.x, end.z - zoo.spot.z) < 0.3, 'a path leads to the door');
  assert.ok(PET_FOOD.length >= 2 && PET_FOOD.every((f) => f.stock === 'pet_food' && f.price > 0 && f.qty > 0 && /[а-яіїєґ]/i.test(f.name)));
});
