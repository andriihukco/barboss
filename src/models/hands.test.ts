import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { HAND, HAND_SHAPES, buildHand, handIndex, plainWrist } from './hands';

/** A hand like a man's of the pack: forearm 0.19, wrist ring 0.072 wide and 0.062 deep. */
const BODY = { len: 0.9 * 0.19, wrist: plainWrist(0.072, 0.062), fit: 1.04 };
const at = (a: Float32Array, i: number) => new THREE.Vector3().fromArray(a, i * 3);

test('every grip builds: finite corners, unit normals, no corner left at the origin', () => {
  for (const shape of HAND_SHAPES) {
    const h = buildHand(BODY, shape);
    assert.equal(h.length, HAND.verts * 6, shape);
    assert.ok(h.every(Number.isFinite), `${shape} has a NaN`);
    for (let i = 0; i < HAND.verts; i++) {
      assert.ok(Math.abs(at(h.subarray(HAND.verts * 3), i).length() - 1) < 1e-4, `${shape} normal ${i}`);
      assert.ok(at(h, i).length() > 1e-4 || i < 8, `${shape} corner ${i} never placed`);
    }
  }
});

test('no stretched triangles: every edge of every grip is shorter than a finger', () => {
  const ix = handIndex();
  assert.equal(ix.length, HAND.index);
  assert.ok(Math.max(...ix) < HAND.verts);
  for (const shape of HAND_SHAPES) {
    const h = buildHand(BODY, shape);
    let longest = 0;
    for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) longest = Math.max(longest, at(h, ix[t + k]).distanceTo(at(h, ix[t + (k + 1) % 3])));
    // The palm's widest edge is a third of the hand's length; nothing may reach across the hand.
    assert.ok(longest < BODY.len * 0.45, `${shape}: an edge of ${longest.toFixed(3)}`);
  }
});

test('triangles face out: the palm and the fingers are not inside out', () => {
  const ix = handIndex(), h = buildHand(BODY, 'open'), mid = new THREE.Vector3();
  for (let i = 0; i < HAND.verts; i++) mid.add(at(h, i));
  mid.divideScalar(HAND.verts);
  // On a flat open hand, nearly every face of the palm's first band points away from the hand's middle.
  let out = 0;
  for (let t = 0; t < 16 * 3; t += 3) {
    const a = at(h, ix[t]), b = at(h, ix[t + 1]), c = at(h, ix[t + 2]), n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.dot(a.clone().add(b).add(c).divideScalar(3).sub(mid)) > 0) out++;
  }
  assert.ok(out >= 14, `${out} of 16 face out`);
});

test('a fist is shorter than an open hand, and a glass grip closes round the glass', () => {
  const reach = (shape: (typeof HAND_SHAPES)[number]) => { const h = buildHand(BODY, shape); let m = 0; for (let i = 0; i < HAND.verts; i++) m = Math.max(m, h[i * 3]); return m; };
  assert.ok(reach('fist') < reach('open') * 0.75);
  assert.ok(reach('rocks') < reach('open'));
});

/** With the licensed models present (never in CI: they are not in the repository), every body of the pack gets both hands. */
const PACK = 'public/models.pack';
test('every body of the pack gets two hands', { skip: !existsSync(PACK) && 'public/models.pack is not here' }, async () => {
  const { Person } = await import('./Person');
  const { Pack } = await import('./pack');
  const { DEFAULT_APPEARANCE } = await import('./look');
  let buf = readFileSync(PACK);
  if (buf[0] === 0x1f) buf = gunzipSync(buf);
  const real = globalThis.fetch, g = globalThis as { document?: unknown };
  // The loader reports progress to the page; there is none here.
  g.document ??= { getElementById: () => null };
  globalThis.fetch = (async () => new Response(new Uint8Array(buf))) as typeof fetch;
  try {
    const pack = await Pack.load();
    const took: number[] = [];
    for (const outfit of Object.keys(pack.head.bodies)) {
      const t = performance.now(), p = new Person(pack, { ...DEFAULT_APPEARANCE, outfit, gender: /-f$|mom|hostess/.test(outfit) ? 'female' : 'male' });
      took.push(performance.now() - t);
      const g = p.mesh.geometry, skin = g.getAttribute('skinIndex'), weight = g.getAttribute('skinWeight'), bones = pack.head.bones;
      for (const side of ['Right', 'Left']) {
        const hand = bones.indexOf(`${side}Hand`);
        let rigid = 0;
        for (let i = 0; i < skin.count; i++) if (skin.getX(i) === hand && weight.getX(i) > 0.99) rigid++;
        assert.ok(rigid >= HAND.verts - 8, `${outfit}: ${side} hand has ${rigid} corners`);
      }
      for (const s of HAND_SHAPES) { p.hands.set('Right', s, true); p.hands.set('Left', s, true); }
      p.dispose();
    }
    // Building a person stays cheap: the first body warms the engine up, so the middle one is what counts.
    took.sort((a, b) => a - b);
    assert.ok(took[took.length >> 1] < 25, `building a person took ${took[took.length >> 1].toFixed(1)} ms`);
  } finally { globalThis.fetch = real; }
});
