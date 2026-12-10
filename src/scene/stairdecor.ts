/** Cobwebs and spiders round the way down. Loaded after the first screen. No lights: lines and small dark bodies. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flightFrom, FLIGHT_WIDTH } from '../game/flights';
import { LOOP } from '../game/layout';
import { FLOOR_HEIGHT } from '../game/interior';

type P = [number, number, number];

/** A corner web: spokes from the corner and sagging threads between them. `sx`, `sy` point from the corner into the opening. */
function corner(out: number[], [x, y, z]: P, sx: 1 | -1, sy: 1 | -1, r: number): void {
  const spoke = (i: number, k: number): P => { const a = (i / 4) * (Math.PI / 2); return [x + sx * Math.cos(a) * r * k, y + sy * Math.sin(a) * r * k, z]; };
  for (let i = 0; i <= 4; i++) out.push(x, y, z, ...spoke(i, 1));
  for (const k of [0.3, 0.55, 0.8, 1]) for (let i = 0; i < 4; i++) {
    const a = spoke(i, k), b = spoke(i + 1, k), m = [(a[0] + b[0]) / 2 - sx * r * 0.04 * k, (a[1] + b[1]) / 2 - sy * r * 0.04 * k, z];
    out.push(...a, ...m, ...m, ...b);
  }
}

/** One spider, flat against the x-y plane: body, head and eight bent legs, merged into one shape shared by them all. */
export function spiderShape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.IcosahedronGeometry(0.045, 0).scale(1, 1.2, 0.8), new THREE.IcosahedronGeometry(0.025, 0).translate(0, -0.062, 0)];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const lift = 0.55 - i * 0.38;
    parts.push(new THREE.BoxGeometry(0.065, 0.009, 0.009).translate(0.032, 0, 0).rotateZ(lift).translate(0, -0.015, 0).scale(side, 1, 1));
    parts.push(new THREE.BoxGeometry(0.05, 0.007, 0.007).translate(0.025, 0, 0).rotateZ(lift - 1.15).translate(Math.cos(lift) * 0.065, Math.sin(lift) * 0.065 - 0.015, 0).scale(side, 1, 1));
  }
  const all = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  parts.forEach((p) => p.dispose());
  return all;
}

export interface StairDecor { foot: THREE.Group; lower: THREE.Group; /** Spiders on threads go up and down a little. Not called under reduced motion. */ update(time: number): void }

/** A spider: where, how big, how far turned, and for one on a thread the height the thread starts from. */
interface Spider { at: P; size: number; turn?: number; top?: number }

/** Everything round one opening in three draws: the silk (webs and threads) as one set of lines, the bodies and the eyes as instances. */
function nest(web: number[], spiders: Spider[], shape: THREE.BufferGeometry, eyes: THREE.BufferGeometry, skin: THREE.Material, eye: THREE.Material): { group: THREE.Group; update(time: number): void } {
  const group = new THREE.Group(), bodies = new THREE.InstancedMesh(shape, skin, spiders.length), looks = new THREE.InstancedMesh(eyes, eye, spiders.length);
  const points = [...web], hung: { i: number; end: number; phase: number }[] = [];
  const body = new THREE.Object3D(), put = (i: number, y: number) => {
    const { at: [x, , z], size, turn = 0 } = spiders[i];
    body.position.set(x, y, z); body.rotation.z = turn; body.scale.setScalar(size); body.updateMatrix();
    bodies.setMatrixAt(i, body.matrix); looks.setMatrixAt(i, body.matrix);
  };
  spiders.forEach(({ at: [x, y, z], top }, i) => {
    put(i, y);
    if (top === undefined) return;
    points.push(x, top, z, x, y, z);
    hung.push({ i, end: points.length / 3 - 1, phase: x * 7 + y * 3 });
  });
  const silk = new THREE.Float32BufferAttribute(points, 3);
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', silk), new THREE.LineBasicMaterial({ color: '#d5d0dc', transparent: true, opacity: 0.55, depthWrite: false })), bodies, looks);
  return {
    group,
    update(time) {
      for (const s of hung) { const y = spiders[s.i].at[1] + Math.sin(time * 1.1 + s.phase) * 0.05; put(s.i, y); silk.setY(s.end, y); }
      if (hung.length) bodies.instanceMatrix.needsUpdate = looks.instanceMatrix.needsUpdate = silk.needsUpdate = true;
    },
  };
}

export function stairDecor(): StairDecor {
  const shape = spiderShape();
  const skin = new THREE.MeshBasicMaterial({ color: '#0b080d', side: THREE.DoubleSide }), eye = new THREE.MeshBasicMaterial({ color: '#ff3b30', fog: false });
  const pair = [-1, 1].map((k) => new THREE.BoxGeometry(0.01, 0.01, 0.01).translate(k * 0.012, -0.068, 0.025)), eyes = mergeGeometries(pair)!;
  pair.forEach((g) => g.dispose());

  // Ground floor: round the opening of the way down, in front of the wall.
  const down = flightFrom('ground', 'basement')!, front = LOOP.corridor.z0 + 0.1, half = FLIGHT_WIDTH / 2 + 0.05, web: number[] = [];
  corner(web, [down.x - half, 2.3, front], 1, -1, 0.42); corner(web, [down.x + half, 2.3, front], -1, -1, 0.5);
  corner(web, [down.x + half + 0.4, 2.65, front], -1, -1, 0.45); corner(web, [down.x - half - 0.35, 0.06, front], 1, 1, 0.35);
  corner(web, [down.x + half, 0.9, front], -1, -1, 0.3);
  const foot = nest(web, [
    { at: [down.x - 0.22, 1.92, front + 0.02], size: 1.1, top: 2.3 },
    { at: [down.x + 0.3, 1.62, front + 0.02], size: 0.85, top: 2.3 },
    { at: [down.x + half + 0.2, 1.5, front], size: 1.5, turn: 0.7 },
    { at: [down.x - half - 0.2, 0.55, front], size: 1, turn: -2.2 },
  ], shape, eyes, skin, eye);

  // The cellar: webs across the top corners of the dark way up.
  const up = flightFrom('basement', 'ground')!, wall = up.foot - up.run - 0.02, y0 = FLOOR_HEIGHT.basement, cellar: number[] = [];
  corner(cellar, [up.x - half, y0 + 2.7, wall], 1, -1, 0.55); corner(cellar, [up.x + half, y0 + 2.7, wall], -1, -1, 0.4);
  const lower = nest(cellar, [
    { at: [up.x + 0.26, y0 + 2.2, wall + 0.02], size: 1, top: y0 + 2.7 },
    { at: [up.x - half - 0.25, y0 + 1.7, wall], size: 1.3, turn: -0.8 },
  ], shape, eyes, skin, eye);

  return { foot: foot.group, lower: lower.group, update(time) { foot.update(time); lower.update(time); } };
}
