import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, latin, mrz } from './mrz';

test('check digits follow ICAO 9303', () => {
  // The worked example of ICAO 9303 part 3: document number L898902C3 has check digit 6, birth date 740812 has 2.
  assert.equal(check('L898902C3'), '6');
  assert.equal(check('740812'), '2');
  assert.equal(check('<<<<<<'), '0');
});

test('nicknames turn into Latin letters and fillers', () => {
  assert.equal(latin('ВеселаВишня'), 'VESELAVYSHNIA');
  assert.equal(latin('Їжак_77'), 'IZHAK<77');
  assert.equal(latin('Щука'), 'SHCHUKA');
});

test('the card has three lines of thirty, issued by the bar', () => {
  const lines = mrz('ВеселаВишня', 'BB07133809', new Date(2031, 11, 5));
  assert.deepEqual(lines.map((l) => l.length), [30, 30, 30]);
  assert.match(lines[0], /^I<BARBB0713380/);
  assert.match(lines[1], /^<{8}311205/);
  assert.match(lines[2], /^VESELAVYSHNIA<<BARBOSS<+$/);
  assert.ok(!lines.join('').includes('UKR'));
});
