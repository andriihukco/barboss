import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { DEFAULT_APPEARANCE, OUTERS, OUTFITS, sanitizeAppearance, type Appearance } from '../src/models/look';
import { outerMesh } from '../src/models/outer';
import { dress, has, unpaid } from '../src/game/wear';

const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
const bone = (n: string) => BONES.indexOf(n);

test('every outer garment is a set of skinned tubes that face outwards', () => {
  for (const [id] of OUTERS.slice(1)) for (const gender of ['female', 'male'] as const) {
    const m = outerMesh({ ...DEFAULT_APPEARANCE, gender, outer: id }, bone)!;
    assert.ok(m, id);
    const n = m.pos.length / 3;
    assert.ok(n > 100 && n < 3000, `${id}: ${n} vertices`);
    assert.equal(m.nor.length, m.pos.length); assert.equal(m.col.length, m.pos.length); assert.equal(m.ji.length, n * 4); assert.equal(m.wi.length, n * 4);
    assert.ok(m.idx.every((i) => i < n), id);
    for (let i = 0; i < n; i++) { assert.equal(m.wi[i * 4] + m.wi[i * 4 + 1], 255); assert.ok(m.ji[i * 4] >= 0 && m.ji[i * 4 + 1] >= 0); }
    // Normals point away from the middle line of the body or of the arm.
    let outward = 0;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3().fromArray(m.pos, i * 3), q = new THREE.Vector3().fromArray(m.nor, i * 3), arm = Math.abs(p.x) > 0.3;
      if (q.dot(arm ? new THREE.Vector3(0, p.y - 1.225, p.z) : new THREE.Vector3(p.x, 0, p.z - 0.005)) > 0) outward++;
    }
    assert.ok(outward / n > 0.9, `${id} ${gender}: ${outward}/${n} outward`);
  }
});

test('no outer garment means no extra geometry, and the colour is the player\'s when chosen', () => {
  assert.equal(outerMesh({ ...DEFAULT_APPEARANCE, outer: '' }, bone), null);
  const red = outerMesh({ ...DEFAULT_APPEARANCE, outer: 'coat', outerColor: '#b3123d' }, bone)!, c = new THREE.Color('#b3123d');
  assert.ok(Math.abs(red.col[0] - c.r) < 0.01 || Math.abs(red.col[0] - c.r * 0.62) < 0.01);
});

test('outerwear is checked like every other piece of clothing', () => {
  const look = sanitizeAppearance({ ...DEFAULT_APPEARANCE, outer: 'puffer', outerColor: '#2f5f86' }) as Appearance;
  assert.equal(look.outer, 'puffer'); assert.equal(sanitizeAppearance({ outer: 'cape-of-doom' }).outer, '');
  assert.equal(unpaid(look, []), 'outer:puffer');
  assert.equal(dress(look, []).outer, '');
  assert.equal(dress(look, ['outer:puffer']).outer, 'puffer');
  assert.ok(has([], 'outfit:suburban-mom'));
});

test('the embroidered shirt is gone and a new player starts in a T-shirt', () => {
  for (const g of ['female', 'male'] as const) assert.ok(!OUTFITS[g].some(([id]) => id.startsWith('vyshyvanka')));
  assert.equal(sanitizeAppearance({ gender: 'female', outfit: 'vyshyvanka-f' }).outfit, 'suburban-mom');
  assert.equal(sanitizeAppearance({ gender: 'male', outfit: 'vyshyvanka' }).outfit, 'shop-clerk');
});
