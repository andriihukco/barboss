import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_APPEARANCE, sanitizeAppearance } from '../src/models/look';
import { dress, has, unpaid } from '../src/game/wear';

test('any six-digit colour is kept for clothes and hats, anything else is dropped', () => {
  const a = sanitizeAppearance({ ...DEFAULT_APPEARANCE, topColor: '#2a9d8f', bottomColor: '#8A2BE2', shoeColor: '#123456', outerColor: '#abcdef', hatColor: '#e63946' });
  assert.deepEqual([a.topColor, a.bottomColor, a.shoeColor, a.outerColor, a.hatColor], ['#2a9d8f', '#8A2BE2', '#123456', '#abcdef', '#e63946']);
  const bad = sanitizeAppearance({ ...DEFAULT_APPEARANCE, topColor: 'red', hatColor: 'javascript:1' });
  assert.equal(bad.topColor, ''); assert.equal(bad.hatColor, undefined);
});

test('a colour of your own is free to wear: it is not stripped and not asked for', () => {
  const look = { ...DEFAULT_APPEARANCE, topColor: '#2a9d8f', hatColor: '#e63946' };
  assert.ok(has([], 'colour:#2a9d8f'));
  assert.equal(dress(look, []).topColor, '#2a9d8f');
  assert.equal(dress(look, []).hatColor, '#e63946');
  assert.equal(unpaid(look, []), null);
});

test('a paid swatch is still stripped when not owned', () => {
  const look = { ...DEFAULT_APPEARANCE, hatColor: '#6a4a8a' };
  assert.equal(dress(look, []).hatColor, '');
});
