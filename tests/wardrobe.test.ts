import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXTRA_IDS } from '../src/models/extras';
import { DEFAULT_APPEARANCE, EXTRAS, NEW_YEAR, OUTERS, SCARVES, sanitizeAppearance } from '../src/models/look';
import { OUTER_IDS, SCARF_IDS, outerMesh } from '../src/models/outer';
import { PET_COATS, PET_HATS, PET_SCARVES } from '../src/models/pets';
import { petWearPieces } from '../src/models/petwear';
import { WEAR, dress, unpaid } from '../src/game/wear';

const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
const bone = (n: string) => BONES.indexOf(n);

test('every item in the builder can be drawn, and every drawable item is in the builder', () => {
  assert.deepEqual(OUTERS.slice(1).map(([id]) => id).sort(), [...OUTER_IDS].sort());
  assert.deepEqual(SCARVES.slice(1).map(([id]) => id).sort(), [...SCARF_IDS].sort());
  assert.deepEqual(EXTRAS.slice(1).map(([id]) => id).sort(), [...EXTRA_IDS].sort());
});

test('every item that is not free has a price, and the winter ones are marked', () => {
  for (const [field, list] of [['outer', OUTERS], ['scarf', SCARVES], ['extra', EXTRAS], ['petHat', PET_HATS], ['petScarf', PET_SCARVES], ['petCoat', PET_COATS]] as const)
    for (const [id] of list.slice(1)) assert.ok(WEAR[`${field}:${id}`]?.price > 0, `${field}:${id} has no price`);
  for (const id of NEW_YEAR) assert.ok(Object.hasOwn(WEAR, id), `${id} is a winter item without a price`);
});

test('a scarf is checked, paid for and drawn like the rest of the clothes', () => {
  assert.equal(sanitizeAppearance({ ...DEFAULT_APPEARANCE, scarf: 'knit' }).scarf, 'knit');
  assert.equal(sanitizeAppearance({ ...DEFAULT_APPEARANCE, scarf: 'boa-of-doom' }).scarf, '');
  assert.equal(sanitizeAppearance({ name: 'Старий гравець' }).scarf, '', 'looks saved before scarves existed still load');
  const look = sanitizeAppearance({ ...DEFAULT_APPEARANCE, scarf: 'red' });
  assert.equal(unpaid(look, []), 'scarf:red'); assert.equal(dress(look, []).scarf, ''); assert.equal(dress(look, ['scarf:red']).scarf, 'red');
  for (const id of SCARF_IDS) {
    const alone = outerMesh({ ...DEFAULT_APPEARANCE, scarf: id }, bone)!, over = outerMesh({ ...DEFAULT_APPEARANCE, scarf: id, outer: 'coat' }, bone)!, coat = outerMesh({ ...DEFAULT_APPEARANCE, outer: 'coat' }, bone)!;
    assert.ok(alone.pos.length > 0, id);
    assert.equal(over.pos.length, coat.pos.length + alone.pos.length, `${id}: the scarf goes on top of the coat`);
  }
});

test('designs are carried by the cloth only: trim stays plain, and plain garments carry none', () => {
  const trees = outerMesh({ ...DEFAULT_APPEARANCE, outer: 'xmas-trees' }, bone)!, plain = outerMesh({ ...DEFAULT_APPEARANCE, outer: 'jacket' }, bone)!;
  assert.equal(trees.uv.length, (trees.pos.length / 3) * 2); assert.equal(trees.motif.length, trees.pos.length / 3);
  assert.ok(trees.motif.some((m) => m > 100), 'the tree band does not repeat upwards');
  assert.ok(trees.motif.some((m) => m === 0), 'the rib at the hem and the cuffs is plain');
  assert.ok(plain.motif.every((m) => m === 0));
});

test('every piece of pet clothing is drawn, with or without the pet\'s mesh to measure', () => {
  const fit = { body: { min: [-0.16, 0.08, -0.29], size: [0.32, 0.38, 0.62] }, head: { min: [-0.17, 0.25, 0.14], size: [0.34, 0.37, 0.4] } };
  // A rough box of points standing in for the body mesh.
  const pts: number[] = [];
  for (let z = -0.29; z <= 0.33; z += 0.02) for (let a = 0; a < 12; a++) pts.push(Math.cos(a / 2) * 0.16, 0.27 + Math.sin(a / 2) * 0.19, z);
  for (const measured of [false, true]) {
    const f = measured ? { ...fit, bodyPts: pts } : fit;
    for (const [hat] of PET_HATS.slice(1)) assert.ok(petWearPieces(f, { hat, scarf: '', coat: '' }).every((p) => p.bone === 1), hat);
    for (const [scarf] of PET_SCARVES.slice(1)) { const p = petWearPieces(f, { hat: '', scarf, coat: '' }); assert.ok(p.length && p.some((x) => x.blend), `${scarf} follows the head`); }
    for (const [coat] of PET_COATS.slice(1)) {
      const p = petWearPieces(f, { hat: '', scarf: '', coat }), pos = p[0].geo.getAttribute('position');
      assert.ok(p.length >= 3, coat);
      for (let i = 0; i < pos.count; i++) assert.ok(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i)), `${coat}: a point is not a number`);
    }
  }
});
