import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Builder } from '../src/scene/build';

const meshes = (root: THREE.Object3D) => root.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[];

test('things that stand together are one mesh, things far apart are separate ones the camera can skip', () => {
  const near = new Builder(null as never), root = new THREE.Group();
  near.box('#ffffff', 1, 1, 1, 0, 0, 0); near.box('#ffffff', 1, 1, 1, 3, 0, 2); near.box('#ffffff', 1, 1, 1, -4, 0, 5);
  near.build(root);
  assert.equal(meshes(root).length, 1, 'a room-sized group stays one draw');

  const street = new Builder(null as never), far = new THREE.Group();
  for (const x of [-60, -20, 20, 60]) street.box('#ffffff', 2, 2, 2, x, 0, 0);
  street.build(far);
  const list = meshes(far);
  assert.equal(list.length, 4, 'four houses 40 metres apart: four meshes');
  const spheres = list.map((m) => { m.geometry.computeBoundingSphere(); return m.geometry.boundingSphere!; });
  assert.ok(spheres.every((s) => s.radius < 3), 'each mesh is as small as its house, so the camera can tell it is out of view');
  assert.equal(list.reduce((n, m) => n + m.geometry.index!.count / 3, 0), 4 * 12, 'no triangle is lost');
});
