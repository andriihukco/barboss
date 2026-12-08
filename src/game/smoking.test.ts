import assert from 'node:assert/strict';
import test from 'node:test';
import { KIT, cannotSmoke, firstSmokable, lightSeconds, lighterOf, DRAW, coughAt, drawHurt, isLighter } from './smoking';

test('the best lighter owned lights it; with none, the free matches do', () => {
  assert.equal(lighterOf({}), 'matches');
  assert.equal(lighterOf({ lighter: 1 }), 'lighter');
  assert.equal(lighterOf({ lighter: 1, 'lighter-petrol': 1, 'lighter-clip': 1 }), 'lighter-petrol');
  assert.ok(lightSeconds('cig', 'matches') > lightSeconds('cig', 'lighter'), 'striking a match takes longer');
  assert.ok(lightSeconds('vape', 'matches') < 1, 'a vape needs no flame');
});

test('a device is needed before its refills, and the reason is said', () => {
  const none = { cigarettes: 0, bag: {} };
  assert.match(cannotSmoke('stick', { ...none, bag: { 'heat-sticks': 5 } })!, /нагрівач/);
  assert.match(cannotSmoke('vape', none)!, /вейп/);
  assert.match(cannotSmoke('cig', none)!, /Цигарок немає/);
  assert.equal(cannotSmoke('stick', { ...none, bag: { heater: 1, 'heat-sticks': 1 } }), null);
  assert.equal(firstSmokable({ ...none, bag: { vape: 1, 'vape-liquid': 2 } }), 'vape');
  assert.equal(firstSmokable({ cigarettes: 3, bag: { vape: 1, 'vape-liquid': 2 } }), 'cig');
  assert.deepEqual([KIT.cig.butt, KIT.stick.butt, KIT.vape.butt], [true, true, false]);
  assert.deepEqual([KIT.cig.ash, KIT.stick.ash, KIT.vape.ash], [true, false, false]);
});

test('a picked lighter is used while it is owned; matches can be picked; otherwise the best one owned', () => {
  const bag = { lighter: 1, 'lighter-petrol': 1 };
  assert.equal(lighterOf(bag, 'lighter'), 'lighter');
  assert.equal(lighterOf(bag, 'matches'), 'matches');
  assert.equal(lighterOf(bag, 'lighter-clip'), 'lighter-petrol'); // picked, then sold or lost
  assert.equal(lighterOf({}, null), 'matches');
  assert.ok(isLighter('lighter-clip') && isLighter('matches') && !isLighter('heater'));
});

test('a held drag: free up to a second and a half, then the lungs pay per second; weak lungs cough twice as soon', () => {
  assert.equal(drawHurt(0.4), 0);
  assert.equal(drawHurt(DRAW.long), 0);
  assert.equal(drawHurt(DRAW.long + 1), DRAW.perSecond);
  assert.equal(coughAt(80), DRAW.cough);
  assert.equal(coughAt(20), DRAW.cough / 2);
});
