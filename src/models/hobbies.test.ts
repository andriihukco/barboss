import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customHobby, hobbyLabel, normalizeProfileDetails } from './profile';

test('a hobby the player writes is kept as ~Text, and only in a good form', () => {
  assert.equal(customHobby('  йога  '), '~йога');
  assert.equal(customHobby('x'), null);
  assert.equal(customHobby('<b>'), null);
  assert.equal(customHobby('а'.repeat(21)), null);
});
test('a profile keeps at most two own hobbies and five in all', () => {
  const d = normalizeProfileDetails({ hobbies: ['music', '~Йога', '~Біг', '~Сон', 'dice'] });
  assert.deepEqual(d.hobbies, ['music', 'dice', '~Йога', '~Біг']);
  assert.equal(normalizeProfileDetails({ hobbies: ['music', 'dice', 'wine', 'coffee', 'tech', 'cars'] }).hobbies.length, 5);
  assert.deepEqual(normalizeProfileDetails({ hobbies: ['~x<y', 'nope'] }).hobbies, []);
});
test('a label reads well for both kinds', () => {
  assert.equal(hobbyLabel('~Йога'), 'Йога');
  assert.equal(hobbyLabel('karaoke'), 'Караоке');
});
