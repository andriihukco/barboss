import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_APPEARANCE, SKIN, sanitizeAppearance, skinAt, toneOf } from '../src/models/look';
import { clampShape, girth, heightFactor, isPlain, regionOf, reshape } from '../src/models/shape';

test('body sizes are whole numbers from -100 to 100, and nothing else gets through', () => {
  assert.deepEqual([clampShape(250), clampShape(-250), clampShape(12.6), clampShape('9'), clampShape(NaN), clampShape(undefined)], [100, -100, 13, 0, 0, 0]);
  const l = sanitizeAppearance({ ...DEFAULT_APPEARANCE, height: 500, build: -50, muscle: 'big' });
  assert.deepEqual([l.height, l.build, l.muscle], [100, -50, undefined]);
});

test('a plain look carries no size at all, so old looks and their size on the server do not change', () => {
  const l = sanitizeAppearance({ ...DEFAULT_APPEARANCE, height: 0, build: 0, muscle: 0 });
  assert.equal('height' in l || 'build' in l || 'muscle' in l, false);
  assert.equal(JSON.stringify(sanitizeAppearance(DEFAULT_APPEARANCE)), JSON.stringify(sanitizeAppearance(l)));
});

test('height moves the whole figure 8 % either way', () => {
  assert.equal(heightFactor({}), 1);
  assert.ok(Math.abs(heightFactor({ height: 100 }) - 1.08) < 1e-9 && Math.abs(heightFactor({ height: -100 }) - 0.92) < 1e-9);
});

test('a bigger build and more muscles make every part thicker, a smaller build thinner', () => {
  const plain = girth({}), xl = girth({ build: 100 }), xs = girth({ build: -100 }), strong = girth({ muscle: 100 });
  assert.deepEqual(plain, { torsoX: 1, torsoZ: 1, arm: 1, leg: 1 });
  for (const k of ['torsoX', 'torsoZ', 'arm', 'leg'] as const) { assert.ok(xl[k] > 1 && xs[k] < 1 && strong[k] > 1, k); }
  assert.ok(strong.arm - 1 > strong.torsoX - 1, 'muscles show most in the arms');
});

test('the body is reshaped round its own axes, and only the parts that should move do', () => {
  assert.equal(regionOf('Spine1'), 1); assert.equal(regionOf('LeftForeArm'), 2); assert.equal(regionOf('RightLeg'), 3); assert.equal(regionOf('Head'), 0);
  const names = ['Hips', 'Head', 'LeftArm', 'LeftUpLeg'], regions = names.map(regionOf);
  // Four points, each fully on one bone: a hip, a head, an arm and a leg.
  const pos = Float32Array.from([0.2, 1, 0.1, 0.2, 1.6, 0.1, 0.5, 1.3, 0.1, 0.1, 0.5, 0.1]);
  const ji = Uint8Array.from([0, 0, 1, 1, 2, 2, 3, 3]), wi = Uint8Array.from([255, 255, 255, 255]);
  const arm = { x: 0.22, y: 1.3, z: 0 };
  assert.deepEqual([...reshape(pos, ji, wi, 4, regions, arm, 0.095, {})], [...pos]);
  assert.equal(isPlain({}), true);
  const big = reshape(pos, ji, wi, 4, regions, arm, 0.095, { build: 100 });
  assert.ok(big[0] > pos[0] && big[2] > pos[2], 'the hip is wider and deeper');
  assert.deepEqual([big[3], big[4], big[5]], [pos[3], pos[4], pos[5]], 'the head stays as it is');
  assert.ok(Math.abs(big[7] - 1.3) < 1e-5 && big[8] > pos[8], 'an arm thickens round its own line');
  const slim = reshape(pos, ji, wi, 4, regions, arm, 0.095, { build: -100 });
  assert.ok(slim[11] < pos[11], 'a leg is thinner front to back');
});

test('the skin tone slider runs through the whole range of skin colours', () => {
  assert.equal(skinAt(0), SKIN[0]); assert.equal(skinAt(100), SKIN[SKIN.length - 1]);
  assert.match(skinAt(37), /^#[0-9a-f]{6}$/);
  assert.equal(toneOf(skinAt(37)), 37);
  assert.equal(toneOf(SKIN[2]), 40);
});
