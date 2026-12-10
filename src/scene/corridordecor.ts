/** The service corridor round the two stairs: a sunny meadow at the foot of the way up (west), a rock cave at the mouth of the way down (east).
 *  Flat generated shapes, no lights, a handful of draws; loaded after the first screen with the other stair decoration. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COIL_HALF, FLIGHTS, FLIGHT_WIDTH, coilAxis } from '../game/flights';
import { LOOP, STAIR_BAY, STAIR_HALL } from '../game/layout';
import { spiderShape } from './stairdecor';

const C = LOOP.corridor, ground = FLIGHTS.filter((f) => f.floor === 'ground');
const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const pick = <T,>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length)];
/** Where decoration may go and where it gathers: the corridor round the stairs on the ground floor, or the stairwell upstairs and in the cellar. */
export interface Zone {
  ok(x: number, z: number, pad?: number): boolean;
  /** A random floor spot for `side` (-1 west, 1 east); null when the draw lands on a wall or a flight. */
  at(side: 1 | -1, r: () => number, wall: number): [number, number] | null;
  sphere(side: 1 | -1): THREE.Sphere;
  /** The middle of the zone's pool of light and its half sizes. */
  pool(side: 1 | -1): [number, number, number, number];
  beams(side: 1 | -1): number[];
  /** Where butterflies hover: a centre and how far it wanders. */
  fly(r: () => number): { cx: number; cz: number };
  clamp(x: number, z: number): [number, number];
}
/** Floor a person can stand on near the stairs: the corridor strip and the bay in front of the flights, not the flights themselves. */
function walkable(x: number, z: number, pad = 0): boolean {
  const ax = Math.abs(x);
  if (ground.some((f) => Math.abs(x - f.x) < FLIGHT_WIDTH / 2 + 0.1 - pad && z < f.foot + 0.05)) return false;
  const strip = ax >= 0.15 && ax <= 6.8 && z >= C.z0 + 0.1 + pad && z <= C.z1 - 0.1 - pad;
  const bay = ax >= 0.15 && ax <= 1.7 - pad && z > C.z1 - 0.1 && z <= STAIR_BAY.z1 + 0.15;
  return strip || bay;
}
const corridor: Zone = {
  ok: walkable,
  at(side, r, wall) {
    const bay = r() < 0.3;
    const ax = bay ? 0.2 + r() * 1.5 : 0.2 + Math.pow(r(), 1.4) * 6.4;
    let z = bay ? C.z1 + r() * (STAIR_BAY.z1 - C.z1 - 0.15) : C.z0 + 0.12 + r() * (C.z1 - C.z0 - 0.25);
    if (!bay && wall > 0 && r() < wall) z = r() < 0.5 ? C.z0 + 0.2 + r() * 0.25 : C.z1 - 0.2 - r() * 0.25;
    const x = side * ax;
    if (!walkable(x, z)) return null;
    const keep = ax < 2 ? 1 : Math.max(0.12, 1 - (ax - 2) / 5);
    return r() < keep ? [x, z] : null;
  },
  sphere: (side) => new THREE.Sphere(new THREE.Vector3(side * 3.4, 1, -12.8), 4.6),
  pool: (side) => (side < 0 ? [-2.6, -13.6, 3.2, 1] : [2.2, -13.5, 2.6, 0.9]),
  beams: (side) => (side < 0 ? [-1.2, -2.6, -4.0, -5.2] : []),
  fly: (r) => ({ cx: -0.8 - r() * 4.6, cz: -13.5 + r() * 1.3 }),
  clamp: (x, z) => [x, Math.abs(x) > 1.85 ? Math.min(Math.max(z, C.z0 + 0.25), C.z1 - 0.15) : Math.min(Math.max(z, C.z0 + 0.25), STAIR_BAY.z1 + 0.3)],
};
/** The stairwell upstairs (Haven's doorstep) and in the cellar (Hell's): three metres wide, the flight standing in its middle at the north end. */
const WELL = { x0: -1.38, x1: 1.38, z0: -14.38, z1: -10.65 };
const inFlight = (x: number, z: number, pad: number) => Math.abs(x) < 0.5 - pad && z < -12.55 + pad;
export const stairwell: Zone = {
  ok: (x, z, pad = 0) => x >= WELL.x0 + pad && x <= WELL.x1 - pad && z >= WELL.z0 + pad && z <= WELL.z1 - pad && !inFlight(x, z, pad),
  at(_side, r, wall) {
    let x = WELL.x0 + r() * (WELL.x1 - WELL.x0), z = WELL.z0 + r() * (WELL.z1 - WELL.z0);
    if (wall > 0 && r() < wall) x = r() < 0.5 ? WELL.x0 + r() * 0.3 : WELL.x1 - r() * 0.3;
    return stairwell.ok(x, z) ? [x, z] : null;
  },
  sphere: () => new THREE.Sphere(new THREE.Vector3(0, 1, -12.5), 3.2),
  pool: () => [0, -11.6, 1.4, 1.1],
  beams: () => [-0.9, 0.9],
  fly: (r) => ({ cx: (r() - 0.5) * 0.8, cz: -11.8 + r() * 1.2 }),
  clamp: (x, z) => [Math.min(WELL.x1 - 0.1, Math.max(WELL.x0 + 0.1, x)), Math.min(WELL.z1 - 0.1, Math.max(WELL.z0 + 0.3, z))],
};
/** The stair hall's floor: turf on the Haven (west) half and rubble on the Hell (east) half, kept off the pit of the way down. */
const pit = (() => { const f = ground.find((g) => g.rise < 0)!, a = coilAxis(f)!, r = f.coil!.r + COIL_HALF + 0.15; return { x0: a.x - r, x1: a.x + r, z0: a.z - r, z1: a.z + r }; })();
const HALL = { x0: STAIR_HALL.x0 + 0.3, x1: STAIR_HALL.x1 - 0.3, z0: STAIR_HALL.z0 + 0.3, z1: STAIR_HALL.wallZ - 0.3 };
const hallOk = (x: number, z: number, pad = 0): boolean => x >= HALL.x0 + pad && x <= HALL.x1 - pad && z >= HALL.z0 + pad && z <= HALL.z1 - pad && !(x > pit.x0 - pad && x < pit.x1 + pad && z > pit.z0 - pad && z < pit.z1 + pad);
export const hall: Zone = {
  ok: hallOk,
  at(side, r, wall) {
    let x = side * (0.5 + r() * (HALL.x1 - 0.5)), z = HALL.z0 + r() * (HALL.z1 - HALL.z0);
    if (wall > 0 && r() < wall) x = side * (HALL.x1 - r() * 0.7);
    return hallOk(x, z) ? [x, z] : null;
  },
  sphere: (side) => new THREE.Sphere(new THREE.Vector3(side * 3.3, 1, -18.5), 5.4),
  pool: (side) => [side * 3.6, side < 0 ? -17.2 : -15.9, 3.2, 1.2],
  beams: (side) => (side < 0 ? [-1.5, -3.6, -5.4] : []),
  fly: (r) => ({ cx: -1.2 - r() * 4.4, cz: -21 + r() * 4.5 }),
  clamp: (x, z) => [Math.min(-0.5, Math.max(HALL.x0 + 0.1, x)), Math.min(HALL.z1 - 0.1, Math.max(HALL.z0 + 0.1, z))],
};
/** A random floor spot on `side`; thinner the farther from the stairs. */
function spots(Z: Zone, side: 1 | -1, n: number, r: () => number, wall = 0): [number, number][] {
  const out: [number, number][] = [];
  for (let guard = 0; out.length < n && guard < n * 40; guard++) { const s = Z.at(side, r, wall); if (s) out.push(s); }
  return out;
}
const dummy = new THREE.Object3D(), tint = new THREE.Color();
/** Everything animated here stays inside its zone, so the zone's own bounds are what the camera culls by: nothing is drawn while the corridor is out of view. */
const bound = <T extends THREE.Object3D>(Z: Zone, o: T, side: 1 | -1): T => {
  const sphere = Z.sphere(side);
  if ((o as unknown as THREE.InstancedMesh).isInstancedMesh) (o as unknown as THREE.InstancedMesh).boundingSphere = sphere; else (o as unknown as THREE.Mesh).geometry.boundingSphere = sphere;
  return o;
};

/** Round discs flat on the floor in a few colours: patches of turf, or of rubble. */
function patches(Z: Zone, list: [number, number][], colors: string[], rmin: number, rmax: number, r: () => number, y0: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(), list.length);
  list.forEach(([x, z], i) => {
    dummy.position.set(x, y0 + i * 0.00025, z); dummy.rotation.set(0, r() * 6.28, 0); dummy.scale.set(rmin + r() * (rmax - rmin), 1, (rmin + r() * (rmax - rmin)) * 0.8); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, tint.set(pick(colors, r)));
  });
  return bound(Z, mesh, (list[0]?.[0] ?? 1) < 0 ? -1 : 1);
}
/** Points that drift: pollen rising in the meadow, dust falling in the cave. */
function motes(Z: Zone, side: 1 | -1, n: number, color: string, rise: number, r: () => number): { points: THREE.Points; step(time: number): void } {
  const at = spots(Z, side, n, r), pos = new Float32Array(at.length * 3), base = at.map(([x, z]) => [x, z, r() * 2.4, r() * 6.28] as const);
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = bound(Z, new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.016, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending })), side);
  const step = (time: number) => {
    base.forEach(([x, z, h, ph], i) => { const y = (((h + time * rise) % 2.4) + 2.4) % 2.4 + 0.1; pos[i * 3] = x + Math.sin(time * 0.6 + ph) * 0.15; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + Math.cos(time * 0.5 + ph) * 0.1; });
    geo.attributes.position.needsUpdate = true;
  };
  step(0);
  return { points, step };
}

/** The meadow: turf, swaying grass, flowers, light shafts, pollen and butterflies. */
function meadow(Z: Zone): { group: THREE.Group; update(time: number): void } {
  const r = rng(7), group = new THREE.Group(), uTime = { value: 0 };
  group.add(patches(Z, spots(Z, -1, 120, r), ['#3f7a33', '#4f8f3a', '#5fa343', '#6fae4a'], 0.3, 0.75, r, 0.012));
  // Blades: thin cones, dark at the root and bright at the tip, bent a little by a sway in the shader.
  const blade = new THREE.ConeGeometry(0.02, 0.24, 3, 1, true).translate(0, 0.12, 0), shade = new THREE.Color(), root = new THREE.Color('#2c6228'), tip = new THREE.Color('#9ad05f');
  const col = new Float32Array(blade.getAttribute('position').count * 3);
  for (let i = 0; i < col.length / 3; i++) shade.copy(root).lerp(tip, blade.getAttribute('position').getY(i) / 0.24).toArray(col, i * 3);
  blade.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const grassMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.x += sin(uTime * 1.6 + instanceMatrix[3].x * 2.7 + instanceMatrix[3].z * 1.9) * 0.25 * position.y;\n#endif');
  };
  const spotsG = spots(Z, -1, 1100, r, 0.5), grass = bound(Z, new THREE.InstancedMesh(blade, grassMat, spotsG.length), -1);
  spotsG.forEach(([x, z], i) => {
    dummy.position.set(x, 0.01, z); dummy.rotation.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4); dummy.scale.setScalar(0.6 + r() * 0.9); dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix); grass.setColorAt(i, tint.setScalar(0.75 + r() * 0.4));
  });
  group.add(grass);
  // Flowers on thin stems.
  const fl = spots(Z, -1, 70, r, 0.35), heads = bound(Z, new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial(), fl.length), -1);
  const stems = bound(Z, new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#3d7d2f' }), fl.length), -1);
  fl.forEach(([x, z], i) => {
    const h = 0.13 + r() * 0.1;
    dummy.position.set(x, h, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.8 + r() * 0.6); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix); heads.setColorAt(i, tint.set(pick(['#ffffff', '#ffd84a', '#ff8fb8', '#b69cff', '#ff9a5a'], r)));
    dummy.position.set(x, 0.01, z); dummy.scale.set(1, h, 1); dummy.updateMatrix(); stems.setMatrixAt(i, dummy.matrix);
  });
  group.add(stems, heads);
  // A warm pool of light on the turf and a few slanted shafts of sun.
  const glow = new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(Z.pool(-1)[2], 1, Z.pool(-1)[3]), glow); pool.position.set(Z.pool(-1)[0], 0.02, Z.pool(-1)[1]); pool.renderOrder = 4; group.add(pool);
  Z.beams(-1).forEach((x, i) => {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + (i % 2) * 0.2, 2.6), glow.clone()); (beam.material as THREE.MeshBasicMaterial).opacity = 0.06;
    beam.position.set(x, 1.3, Z.pool(-1)[1]); beam.rotation.set(0, 0.3 * (i % 2 ? 1 : -1), 0.22); beam.renderOrder = 4; group.add(beam);
  });
  const pollen = motes(Z, -1, 70, '#ffe9a8', 0.08, r); group.add(pollen.points);
  // Butterflies: two wings each, one wing shape, flapping and wandering on loops.
  const wing = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.01, 0.1, 0, 0.085, 0.09, 0, -0.005, 0, 0, -0.01, 0.07, 0, -0.012, 0.055, 0, -0.085], 3));
  const N = 10, wings = bound(Z, new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N * 2), -1);
  const fly = Array.from({ length: N }, (_, i) => ({ ...Z.fly(r), ax: (Z === corridor ? 0.6 : 0.3) + r() * (Z === corridor ? 1.4 : 0.5), az: 0.35 + r() * 0.5, w: 0.25 + r() * 0.3, ph: r() * 6.28, h: 0.5 + r() * 1.0, beat: 11 + r() * 5, i }));
  fly.forEach((_, i) => { const c = pick(['#ffb13b', '#fff27a', '#7fd0ff', '#ffffff', '#ff8fb8'], r); wings.setColorAt(i * 2, tint.set(c)); wings.setColorAt(i * 2 + 1, tint.set(c)); });
  const place = (f: typeof fly[number], t: number): [number, number, number] => {
    const x = f.cx + Math.sin(t * f.w + f.ph) * f.ax, z0 = f.cz + Math.sin(t * f.w * 1.7 + f.ph * 2) * f.az;
    const [cx, cz] = Z.clamp(x, z0);
    return [cx, f.h + Math.sin(t * f.w * 2.3 + f.ph) * 0.35, cz];
  };
  const flap = (t: number) => {
    for (const f of fly) {
      const p = place(f, t), q = place(f, t + 0.05), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), a = 0.15 + 1.0 * Math.abs(Math.sin(t * f.beat + f.ph));
      for (const side of [1, -1]) {
        dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, yaw, 0); dummy.rotateZ(side * a); dummy.scale.set(side, 1, 1); dummy.updateMatrix();
        wings.setMatrixAt(f.i * 2 + (side === 1 ? 0 : 1), dummy.matrix);
      }
    }
    wings.instanceMatrix.needsUpdate = true;
  };
  flap(0); group.add(wings);
  return { group, update(time) { uTime.value = time; pollen.step(time); flap(time); } };
}

/** A low-poly rock: a ball moved by a hash of each corner, so shared corners stay shared. */
function rock(r: () => number, size: number, at: [number, number], tone: string): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.getAttribute('position'), seed = r() * 100, color = new Float32Array(p.count * 3), c = new THREE.Color();
  const hash = (x: number, y: number, z: number) => { const s = Math.sin((x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453); return s - Math.floor(s); };
  const sx = size * (0.8 + r() * 0.7), sy = size * (0.5 + r() * 0.5), sz = size * (0.8 + r() * 0.7);
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.5 * hash(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50));
    p.setXYZ(i, p.getX(i) * k * sx, Math.max(p.getY(i) * k * sy, -sy * 0.3), p.getZ(i) * k * sz);
    c.set(tone).multiplyScalar(0.8 + 0.4 * hash(i % 3, Math.floor(i / 3), seed)).toArray(color, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
  g.rotateY(r() * 6.28).translate(at[0], sy * 0.35, at[1]);
  return g;
}

/** The cave: rubble, rocks and spikes along the walls, cracks, cold light, falling dust and spiders running on the floor. */
function cave(Z: Zone): { group: THREE.Group; update(time: number): void } {
  const r = rng(13), group = new THREE.Group();
  group.add(patches(Z, spots(Z, 1, 110, r), ['#26272c', '#303137', '#1c1d21', '#3a3836'], 0.25, 0.65, r, 0.012));
  // Cracks in the floor: jagged lines walking away from the stairs.
  const lines: number[] = [];
  for (const [x, z] of spots(Z, 1, 14, r)) { let px = x, pz = z; for (let k = 0; k < 5; k++) { const nx = px + (r() - 0.3) * 0.5, nz = pz + (r() - 0.5) * 0.35; if (!Z.ok(nx, nz)) break; lines.push(px, 0.02, pz, nx, 0.02, nz); px = nx; pz = nz; } }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: '#050507' })));
  // Rocks, bigger and thicker against the walls and round the foot of the stairs, with a few spikes.
  const parts: THREE.BufferGeometry[] = [];
  for (const at of spots(Z, 1, 52, r, 0.8)) parts.push(rock(r, 0.07 + Math.pow(r(), 2) * 0.26, at, pick(['#5b5c63', '#4a4b52', '#6b665f', '#3b3c42'], r)));
  for (const at of spots(Z, 1, 9, r, 0.9)) {
    const h = 0.3 + r() * 0.45, g = new THREE.ConeGeometry(0.05 + r() * 0.07, h, 5), n = g.getAttribute('position').count, c = new Float32Array(n * 3), t = new THREE.Color('#44454c');
    for (let i = 0; i < n; i++) t.toArray(c, i * 3);
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g.translate(at[0], h / 2, at[1]));
  }
  const rocks = new THREE.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#15171d' }));
  parts.forEach((p) => p.dispose()); group.add(rocks);
  // A cold bluish pool at the mouth of the stairs, and dust coming down.
  const chill = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(Z.pool(1)[2], 1, Z.pool(1)[3]), new THREE.MeshBasicMaterial({ color: '#4b6fa8', transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending }));
  chill.position.set(Z.pool(1)[0], 0.02, Z.pool(1)[1]); chill.renderOrder = 4; group.add(chill);
  const dust = motes(Z, 1, 60, '#9db4d4', -0.12, r); group.add(dust.points);
  // Spiders on the floor: the stair spider laid flat, with eyes; each runs in bursts and stops, turns, runs again.
  const flat = spiderShape().rotateX(-Math.PI / 2), eyeParts = [-1, 1].map((k) => new THREE.BoxGeometry(0.01, 0.01, 0.01).translate(k * 0.012, -0.068, 0.025).rotateX(-Math.PI / 2)), eyes = mergeGeometries(eyeParts)!;
  eyeParts.forEach((g) => g.dispose());
  const N = 12, bodies = bound(Z, new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ color: '#0b080d', side: THREE.DoubleSide }), N), 1), looks = bound(Z, new THREE.InstancedMesh(eyes, new THREE.MeshBasicMaterial({ color: '#ff3b30', fog: false }), N), 1);
  const bugs = spots(Z, 1, N, r).map(([x, z]) => ({ x, z, yaw: r() * 6.28, speed: 0, wait: r() * 2, run: 0, size: 1.5 + r() * 1.1 }));
  let last = 0;
  const draw = (t: number) => {
    bugs.forEach((b, i) => {
      dummy.position.set(b.x, 0.02, b.z); dummy.rotation.set(0, b.yaw, 0); dummy.scale.set(b.size * (1 + (b.speed ? Math.sin(t * 45 + i) * 0.05 : 0)), b.size, b.size); dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix); looks.setMatrixAt(i, dummy.matrix);
    });
    bodies.instanceMatrix.needsUpdate = looks.instanceMatrix.needsUpdate = true;
  };
  draw(0); group.add(bodies, looks);
  const step = (t: number) => {
    const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
    for (const b of bugs) {
      if (b.speed) {
        const nx = b.x + Math.sin(b.yaw) * b.speed * dt, nz = b.z + Math.cos(b.yaw) * b.speed * dt;
        if (Z.ok(nx, nz, 0.05) && (Z === stairwell || nx > 0.2)) { b.x = nx; b.z = nz; } else { b.run = 0; b.yaw = Math.atan2(Z.pool(1)[0] - b.x, Z.pool(1)[1] - b.z) + (r() - 0.5) * 1.4; }
        b.run -= dt; if (b.run <= 0) { b.speed = 0; b.wait = 0.3 + r() * 1.5; }
      } else { b.wait -= dt; if (b.wait <= 0) { b.speed = 1.2 + r() * 1.4; b.run = 0.4 + r() * 0.8; b.yaw += (r() - 0.5) * 2.2; } }
    }
    draw(t);
  };
  return { group, update(time) { dust.step(time); step(time); } };
}

export interface CorridorDecor { group: THREE.Group; /** Per frame, in seconds. Not called under reduced motion: everything then stands still. */ update(time: number): void }
export function corridorDecor(): CorridorDecor {
  const parts = [meadow(corridor), cave(corridor), meadow(hall), cave(hall)], group = new THREE.Group();
  group.add(...parts.map((p) => p.group));
  return { group, update(time) { for (const p of parts) p.update(time); } };
}

/** The stairwell upstairs turned into a patch of Haven (turf, flowers, light, butterflies) or in the cellar into a patch of Hell (rubble, cracks, spiders). */
export function entryDecor(kind: 'haven' | 'hell'): CorridorDecor {
  const d = kind === 'haven' ? meadow(stairwell) : cave(stairwell), group = new THREE.Group();
  group.add(d.group);
  return { group, update: d.update };
}
