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
function spiderShape(): THREE.BufferGeometry {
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

export function stairDecor(): StairDecor {
  const foot = new THREE.Group(), lower = new THREE.Group(), shape = spiderShape();
  const skin = new THREE.MeshBasicMaterial({ color: '#0b080d', side: THREE.DoubleSide }), eye = new THREE.MeshBasicMaterial({ color: '#ff3b30', fog: false });
  const silk = () => new THREE.LineBasicMaterial({ color: '#d5d0dc', transparent: true, opacity: 0.55, depthWrite: false });
  const eyes = new THREE.BoxGeometry(0.01, 0.01, 0.01), hung: { body: THREE.Group; thread: THREE.Object3D; y: number; top: number; phase: number }[] = [];
  const spider = (to: THREE.Group, [x, y, z]: P, size = 1): THREE.Group => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(shape, skin));
    for (const k of [-1, 1]) { const e = new THREE.Mesh(eyes, eye); e.position.set(k * 0.012, -0.068, 0.025); g.add(e); }
    g.position.set(x, y, z); g.scale.setScalar(size); to.add(g);
    return g;
  };
  const lines = (to: THREE.Group, points: number[]) => to.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), silk()));
  /** A spider on a thread from `top` down to height `y`. */
  const hang = (to: THREE.Group, [x, top, z]: P, y: number, size: number) => {
    const thread = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3)), silk());
    thread.position.set(x, top, z); thread.scale.y = top - y; to.add(thread);
    hung.push({ body: spider(to, [x, y, z], size), thread, y, top, phase: x * 7 + y * 3 });
  };

  // Ground floor: round the opening of the way down, in front of the wall.
  const down = flightFrom('ground', 'basement')!, front = LOOP.corridor.z0 + 0.1, half = FLIGHT_WIDTH / 2 + 0.05, web: number[] = [];
  corner(web, [down.x - half, 2.3, front], 1, -1, 0.42); corner(web, [down.x + half, 2.3, front], -1, -1, 0.5);
  corner(web, [down.x + half + 0.4, 2.65, front], -1, -1, 0.45); corner(web, [down.x - half - 0.35, 0.06, front], 1, 1, 0.35);
  corner(web, [down.x + half, 0.9, front], -1, -1, 0.3);
  lines(foot, web);
  hang(foot, [down.x - 0.22, 2.3, front + 0.02], 1.92, 1.1);
  hang(foot, [down.x + 0.3, 2.3, front + 0.02], 1.62, 0.85);
  spider(foot, [down.x + half + 0.2, 1.5, front], 1.5).rotation.z = 0.7;
  spider(foot, [down.x - half - 0.2, 0.55, front], 1).rotation.z = -2.2;

  // The cellar: webs across the top corners of the dark way up.
  const up = flightFrom('basement', 'ground')!, wall = up.foot - up.run - 0.02, y0 = FLOOR_HEIGHT.basement, cellar: number[] = [];
  corner(cellar, [up.x - half, y0 + 2.7, wall], 1, -1, 0.55); corner(cellar, [up.x + half, y0 + 2.7, wall], -1, -1, 0.4);
  lines(lower, cellar);
  hang(lower, [up.x + 0.26, y0 + 2.7, wall + 0.02], y0 + 2.2, 1);
  spider(lower, [up.x - half - 0.25, y0 + 1.7, wall], 1.3).rotation.z = -0.8;

  return {
    foot, lower,
    update(time) {
      for (const s of hung) { const y = s.y + Math.sin(time * 1.1 + s.phase) * 0.05; s.body.position.y = y; s.thread.scale.y = s.top - y; }
    },
  };
}
