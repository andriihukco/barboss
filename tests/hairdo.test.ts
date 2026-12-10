import assert from 'node:assert/strict';
import test from 'node:test';
import { BEARD_IDS, HAIRDO_IDS, beard, hairdo } from '../src/models/hairdo';
import { BEARDS, DEFAULT_APPEARANCE, HAIR, sanitizeAppearance } from '../src/models/look';
import { WEAR } from '../src/game/wear';

const ids = (list: readonly (readonly string[])[]) => list.map(([id]) => id).filter((id) => id.startsWith('g-')).sort();

test('every made style in the lists has a generator, and the other way round', () => {
  assert.deepEqual(ids(HAIR), [...HAIRDO_IDS].sort());
  assert.deepEqual(ids(BEARDS), [...BEARD_IDS].sort());
});

test('each builds a mesh, shares it per colour, and the pack styles stay null', () => {
  for (const id of HAIRDO_IDS) assert.ok(hairdo(id, '#222222', 1.2));
  for (const id of BEARD_IDS) assert.ok(beard(id, '#222222', 1.2));
  const a = hairdo('g-afro', '#222222', 1) as any, b = hairdo('g-afro', '#222222', 2) as any;
  assert.equal(a.geometry, b.geometry);
  assert.equal(hairdo('commuter', '#222222', 1), null);
  assert.equal(beard('', '#222222', 1), null);
});

test('the server check accepts them, rejects unknown ones, and they are for sale', () => {
  const ok = sanitizeAppearance({ ...DEFAULT_APPEARANCE, hair: 'g-afro', beard: 'g-full' });
  assert.equal(ok?.hair, 'g-afro'); assert.equal(ok?.beard, 'g-full');
  assert.notEqual(sanitizeAppearance({ ...DEFAULT_APPEARANCE, hair: 'g-nope' })?.hair, 'g-nope');
  assert.ok(WEAR['hair:g-afro'].price > 0 && WEAR['beard:g-full'].price > 0);
});
