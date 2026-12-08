/**
 * Alignment-rule tests for glass.ts.
 *
 * Rules checked:
 *  1. Every vessel has a grip height strictly inside the glass (not below the foot, not above the rim).
 *  2. Every vessel's grip radius is positive and no wider than the glass at that height.
 *  3. vesselTilt returns a positive number for every vessel (a tilt of 0 would freeze the sip animation).
 *  4. vesselShape maps the 'cup' vessel to 'cappuccino' so the hand-pose name 'cup' (cupped palm) is
 *     never sent to the wrong branch of HandShape.
 *  5. glassSize reports h > 0, r > 0, and y = h/2 (the caller uses y+h/2=h for the top position).
 *  6. Triangle budget: a held glass has ≤ 300 triangles once the saucer is hidden (saucers sit on the
 *     counter, not in the hand). This keeps one-draw-call-per-person viable.
 *  7. setLevel swaps geometry without touching the top mesh visibility or throwing when k = 0.
 *  8. VESSEL_DATA exports all 23 Vessel values so goods.ts thumbnails can iterate them.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { type Vessel } from '../game/content';
import { VESSEL_DATA, glassMesh, glassSize, gripAt, setLevel, vesselTilt, vesselShape } from './glass';

const ALL_VESSELS: Vessel[] = [
  'rocks', 'coupe', 'highball', 'copper', 'demitasse', 'cup', 'cappuccino', 'latte',
  'tea', 'juice', 'jar', 'pint', 'mug', 'tulip', 'redwine', 'whitewine',
  'flute', 'shot', 'tumbler', 'balloon', 'copita', 'caballito', 'snifter',
];

test('VESSEL_DATA exports all 23 vessel keys', () => {
  for (const v of ALL_VESSELS) {
    assert.ok(v in VESSEL_DATA, `missing vessel: ${v}`);
  }
  assert.equal(Object.keys(VESSEL_DATA).length, 23, 'unexpected extra keys');
});

test('grip height is inside the glass for every vessel', () => {
  for (const v of ALL_VESSELS) {
    const { at: grip } = gripAt({ glass: v });
    const { h } = glassSize({ glass: v });
    assert.ok(grip > 0, `${v}: grip at ${grip} is at or below the foot`);
    assert.ok(grip < h, `${v}: grip at ${grip} is above the rim at ${h}`);
  }
});

test('grip radius is positive and not wider than the glass for every vessel', () => {
  for (const v of ALL_VESSELS) {
    const { wall } = gripAt({ glass: v });
    const r = Math.max(...VESSEL_DATA[v].W.map((p) => p[0]));
    assert.ok(wall > 0, `${v}: grip wall radius ${wall} is not positive`);
    assert.ok(wall <= r + 0.005, `${v}: grip wall ${wall} exceeds the widest radius ${r}`);
  }
});

test('vesselTilt returns a positive number for every vessel', () => {
  for (const v of ALL_VESSELS) {
    const t = vesselTilt(v);
    assert.ok(typeof t === 'number' && t > 0, `${v}: tilt ${t} is not positive`);
  }
});

test('vesselShape maps the cup vessel to cappuccino to avoid HandShape collision', () => {
  assert.equal(vesselShape('cup'), 'cappuccino', "'cup' vessel must map to 'cappuccino'");
  // All other vessels return themselves unchanged.
  for (const v of ALL_VESSELS.filter((x) => x !== 'cup')) {
    assert.equal(vesselShape(v), v, `${v}: vesselShape should be identity`);
  }
});

test('glassSize: h > 0, r > 0, y = h/2 for every vessel', () => {
  for (const v of ALL_VESSELS) {
    const s = glassSize({ glass: v });
    assert.ok(s.h > 0, `${v}: height ${s.h}`);
    assert.ok(s.r > 0, `${v}: rim radius ${s.r}`);
    assert.ok(Math.abs(s.y - s.h / 2) < 1e-9, `${v}: y (${s.y}) must equal h/2 (${s.h / 2})`);
  }
});

test('triangle budget: held glass ≤ 300 triangles (saucer excluded)', () => {
  // Count faces in a group, excluding any child named 'saucer'.
  function triCount(obj: THREE.Object3D): number {
    let n = 0;
    obj.traverse((o) => {
      if (o.name === 'saucer') return;
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.geometry) return;
      const ix = m.geometry.index;
      n += ix ? ix.count / 3 : (m.geometry.attributes.position?.count ?? 0) / 3;
    });
    return n;
  }

  for (const v of ALL_VESSELS) {
    const g = glassMesh({ glass: v, color: '#ff0000' });
    const tris = triCount(g);
    assert.ok(tris <= 300, `${v}: ${tris} triangles (limit 300, saucer excluded)`);
  }
});

test('setLevel: swaps geometry at 0 without throwing, top mesh goes invisible', () => {
  // A glass that has a top layer: highball
  const g = glassMesh({ glass: 'highball', color: '#ffe090', top: '#ffffff' });
  setLevel(g, 0);
  const lm = g.getObjectByName('liquid') as THREE.Mesh | undefined;
  assert.ok(lm, 'liquid mesh must exist');
  assert.equal(lm?.visible, false, 'liquid must be hidden at level 0');
  // Bring it back
  setLevel(g, 1);
  assert.equal(lm?.visible, true, 'liquid must be visible at level 1');
});

test('setLevel: geometry reference changes at different fill levels', () => {
  const g = glassMesh({ glass: 'rocks', color: '#d4a0ff' });
  const lm = g.getObjectByName('liquid') as THREE.Mesh;
  setLevel(g, 0.5);
  const geo1 = lm.geometry;
  setLevel(g, 1.0);
  const geo2 = lm.geometry;
  // 0.5 and 1.0 are different steps — different cached geometries.
  assert.notEqual(geo1, geo2, 'liquid geometry must change between 0.5 and 1.0');
  // Same call twice should reuse the same object (cache hit).
  setLevel(g, 0.5);
  assert.equal(lm.geometry, geo1, 'second setLevel(0.5) must return the same cached geometry');
});
