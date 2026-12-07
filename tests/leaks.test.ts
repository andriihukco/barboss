import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { COCKTAILS } from '../src/game/content';
import { EXTRA_IDS, extra } from '../src/models/extras';
import { glassMesh, gripMesh } from '../src/scene/glass';
import { cigarette, snowball } from '../src/scene/props';

/** The geometries and materials reachable from some objects: what a GPU would have to hold for them. */
const resources = (...roots: THREE.Object3D[]) => {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(); let meshes = 0;
  for (const r of roots) r.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { meshes++; geometries.add(m.geometry); materials.add(m.material as THREE.Material); } });
  return { geometries: geometries.size, materials: materials.size, meshes };
};

test('every accessory is one draw, and everybody who wears it shares its geometry and material', () => {
  assert.ok(EXTRA_IDS.length >= 8);
  for (const id of EXTRA_IDS) {
    const a = extra(id, 1)!, b = extra(id, 1.2)!;
    assert.deepEqual(resources(a), { geometries: 1, materials: 1, meshes: 1 }, `${id} is one mesh`);
    assert.deepEqual(resources(a, b), { geometries: 1, materials: 1, meshes: 2 }, `${id} is shared between wearers`);
    assert.ok((a as THREE.Mesh).geometry.getAttribute('color'), `${id} carries its colours in the vertices`);
  }
  assert.equal(extra('no-such-thing', 1), null);
});

test('things held in a hand are built once: a hundred hands hold the same few geometries and materials', () => {
  const hold = (n: number) => {
    const hands: THREE.Object3D[] = [];
    for (let i = 0; i < n; i++) {
      const c = COCKTAILS[i % COCKTAILS.length], g = glassMesh(c);
      g.add(gripMesh(c, i % 3 ? '#eab38c' : '#8d5524', Math.PI));
      hands.push(g, cigarette(), snowball());
    }
    return hands;
  };
  const first = hold(100), second = hold(100), few = resources(...first);
  assert.ok(few.geometries <= 60, `${few.geometries} geometries for 300 props`);
  assert.deepEqual(resources(...first, ...second).geometries, few.geometries, 'a hundred more hands, no more geometries');
  assert.deepEqual(resources(...first, ...second).materials, few.materials, 'a hundred more hands, no more materials');
  // A glass in a hand is its own object: lowering one drink does not lower another.
  const a = glassMesh(COCKTAILS[0]), b = glassMesh(COCKTAILS[0]);
  a.getObjectByName('liquid')!.scale.y = 0.2;
  assert.equal(b.getObjectByName('liquid')!.scale.y, 1);
  assert.equal(a.getObjectByName('liquid')!.userData.full.h, b.getObjectByName('liquid')!.userData.full.h);
  assert.ok((a.children[0] as THREE.Mesh).geometry.userData.shared, 'marked so that whoever lets go of a glass leaves it alone');
});

const PACK = process.env.MODELS_PACK ?? 'public/models.pack';
test('letting go of a person frees what they made', { skip: existsSync(PACK) ? false : 'the licensed models are not in the repository (set MODELS_PACK)' }, async () => {
  const { Pack } = await import('../src/models/pack');
  const { Person } = await import('../src/models/Person');
  const { randomAppearance, seededRandom } = await import('../src/models/look');
  // The loading bar of the page is not here.
  (globalThis as { document?: unknown }).document ??= { getElementById: () => null };
  const bytes = readFileSync(PACK), realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(new Uint8Array(bytes), { headers: { 'content-length': String(bytes.length) } })) as typeof fetch;
  const pack = await Pack.load().finally(() => { globalThis.fetch = realFetch; });
  const freed: string[] = [];
  for (let i = 0; i < 6; i++) {
    const look = { ...randomAppearance(seededRandom(i + 1)), extra: EXTRA_IDS[i % EXTRA_IDS.length] }, p = new Person(pack, look);
    const own = new Set<THREE.BufferGeometry>();
    p.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) own.add(m.geometry); });
    for (const g of own) if (!g.userData.shared) g.addEventListener('dispose', () => freed.push('geometry'));
    const owned = [...own].filter((g) => !g.userData.shared).length;
    freed.length = 0; p.dispose();
    assert.equal(freed.length, owned, 'every geometry the person made is freed, and no shared one');
    assert.equal(p.group.parent, null);
  }
});
