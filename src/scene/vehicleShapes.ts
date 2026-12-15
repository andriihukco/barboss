import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pack } from '../models/pack';
import { BIKE_STOPS } from '../game/layout';
import type { Kind } from './vehicles';
import { Builder, streetMaterial } from './build';

const BLACK = '#18181c', GREY = '#3b3b42', RED = '#d1241b', WHITE = '#eef3f6';
/** A snowmobile that looks like a touring sled: black hood with red sides, a clear screen, two red skis and a rubber track, 2 m long, facing +z, standing on the ground at the origin. */
function snowmobile(pack: Pack): THREE.BufferGeometry {
  const b = new Builder(pack, streetMaterial), root = new THREE.Group();
  const part = (g: THREE.BufferGeometry, c: string) => b.add(g, c);
  // Track: a rubber belt round two rollers under the tunnel, with a metal rail on each side.
  part(new THREE.BoxGeometry(0.5, 0.2, 1.1).translate(0, 0.14, -0.42), '#101012');
  for (const z of [0.13, -0.97]) part(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 12).rotateZ(Math.PI / 2).translate(0, 0.14, z), '#101012');
  for (let i = 0; i < 9; i++) part(new THREE.BoxGeometry(0.52, 0.03, 0.04).translate(0, 0.005, -0.95 + i * 0.12), '#2a2a2e');
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.04, 0.05, 1.1).translate(0.26 * s, 0.17, -0.42), GREY);
  // Tunnel over the track, the long seat and the rack behind it.
  part(new THREE.BoxGeometry(0.58, 0.26, 1.0).translate(0, 0.43, -0.42), BLACK);
  part(new THREE.BoxGeometry(0.34, 0.1, 0.78).translate(0, 0.65, -0.15), '#222226');
  part(new THREE.BoxGeometry(0.34, 0.16, 0.14).translate(0, 0.72, -0.5), '#222226');
  part(new THREE.BoxGeometry(0.44, 0.04, 0.28).translate(0, 0.62, -0.88), GREY);
  part(new THREE.BoxGeometry(0.18, 0.05, 0.03).translate(0, 0.5, -0.94), '#e03a2c');
  // Foot rests either side of the seat, with a lip.
  for (const s of [-1, 1]) { part(new THREE.BoxGeometry(0.22, 0.03, 0.78).translate(0.4 * s, 0.28, -0.1), GREY); part(new THREE.BoxGeometry(0.03, 0.05, 0.78).translate(0.51 * s, 0.3, -0.1), BLACK); }
  // Hood: black with red flanks, a lower nose and two lamps.
  part(new THREE.BoxGeometry(0.64, 0.3, 0.7).translate(0, 0.42, 0.72), BLACK);
  part(new THREE.BoxGeometry(0.5, 0.2, 0.3).rotateX(0.35).translate(0, 0.42, 1.06), BLACK);
  part(new THREE.BoxGeometry(0.66, 0.1, 0.34).translate(0, 0.62, 0.5), BLACK);
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(0.04, 0.24, 0.62).translate(0.33 * s, 0.42, 0.7), RED);
    part(new THREE.BoxGeometry(0.1, 0.08, 0.06).translate(0.17 * s, 0.46, 1.17), '#fff3b0');
    part(new THREE.BoxGeometry(0.04, 0.05, 0.3).translate(0.33 * s, 0.56, 0.7), WHITE);
  }
  part(new THREE.BoxGeometry(0.26, 0.06, 0.4).translate(0, 0.585, 0.82), RED);
  // Clear screen leaning back in front of the handlebars.
  part(new THREE.BoxGeometry(0.5, 0.4, 0.025).rotateX(-0.5).translate(0, 0.88, 0.62), '#b9d6ea');
  // Steering column and handlebar with grips.
  b.rod(GREY, [0, 0.62, 0.5], [0, 0.98, 0.4], 0.018);
  b.rod(BLACK, [-0.3, 0.98, 0.42], [0.3, 0.98, 0.42], 0.016);
  for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 8).rotateZ(Math.PI / 2).translate(0.3 * s, 0.98, 0.45), '#0b0b0d');
  // Two red skis, curled up at the tips, each on a strut.
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(0.13, 0.035, 0.85).translate(0.42 * s, 0.045, 0.72), RED);
    part(new THREE.BoxGeometry(0.13, 0.035, 0.2).rotateX(-0.5).translate(0.42 * s, 0.1, 1.2), RED);
    b.rod(GREY, [0.42 * s, 0.07, 0.8], [0.3 * s, 0.4, 0.66], 0.022);
    b.rod(GREY, [0.42 * s, 0.07, 0.62], [0.28 * s, 0.4, 0.52], 0.022);
  }
  return done(b, root);
}

function done(b: Builder, root: THREE.Group): THREE.BufferGeometry {
  b.build(root, false);
  const g = mergeGeometries(root.children.map((m) => (m as THREE.Mesh).geometry)); g.computeBoundingSphere();
  return g;
}
type Draw = (b: Builder, part: (g: THREE.BufferGeometry, c: string) => void) => void;
/** A wheel across x: tyre, rim and hub. */
const wheel = (b: Builder, r: number, w: number, y: number, z: number, x = 0, rim = '#c9ccd1') => {
  for (const [k, d, c] of [[1, 1, '#141416'], [0.66, 1.06, rim], [0.2, 1.3, GREY]] as const) b.add(new THREE.CylinderGeometry(r * k, r * k, w * d, r > 0.15 ? 16 : 10).rotateZ(Math.PI / 2).translate(x, y, z), c);
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z);

/** A small café racer in the bar's red, 1.75 m long. */
const moto: Draw = (b, part) => {
  wheel(b, 0.29, 0.13, 0.29, 0.62); wheel(b, 0.29, 0.16, 0.29, -0.58);
  for (const s of [-1, 1]) {
    b.rod('#b9bdc4', [0.1 * s, 0.29, 0.62], [0.1 * s, 0.9, 0.36], 0.024);
    b.rod(BLACK, [0.1 * s, 0.29, -0.58], [0.1 * s, 0.44, -0.05], 0.026);
    b.rod(GREY, [0.12 * s, 0.34, -0.5], [0.12 * s, 0.64, -0.38], 0.022);
    part(new THREE.CylinderGeometry(0.035, 0.045, 0.75, 8).rotateX(Math.PI / 2).translate(0.15 * s, 0.25, -0.42), '#b9bdc4');
    b.rod(GREY, [0.08 * s, 0.3, -0.02], [0.24 * s, 0.3, -0.02], 0.016);
    part(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8).rotateZ(Math.PI / 2).translate(0.29 * s, 0.95, 0.31), '#0b0b0d');
    b.rod(GREY, [0.24 * s, 0.96, 0.33], [0.28 * s, 1.08, 0.36], 0.008); part(box(0.1, 0.06, 0.015, 0.28 * s, 1.1, 0.36), BLACK);
  }
  // Engine with its fins, tank, seat and tail.
  part(box(0.24, 0.26, 0.34, 0, 0.38, 0.06), GREY);
  for (let i = 0; i < 4; i++) part(box(0.28, 0.018, 0.2, 0, 0.45 + i * 0.045, 0.14), '#8b8f96');
  part(box(0.09, 0.1, 0.85, 0, 0.62, -0.05), BLACK);
  part(box(0.27, 0.17, 0.4, 0, 0.74, 0.16, 0.12), RED); part(box(0.28, 0.035, 0.36, 0, 0.75, 0.16, 0.12), WHITE); part(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10).translate(0, 0.84, 0.2), '#b9bdc4');
  part(box(0.25, 0.08, 0.52, 0, 0.69, -0.27), '#2a1f1b'); part(box(0.22, 0.13, 0.18, 0, 0.72, -0.6, 0.25), RED); part(box(0.13, 0.05, 0.03, 0, 0.7, -0.71), '#ff5a48');
  part(box(0.17, 0.02, 0.42, 0, 0.6, 0.64, 0.1), RED); part(box(0.18, 0.02, 0.34, 0, 0.61, -0.68, -0.2), BLACK);
  b.rod(BLACK, [-0.34, 0.95, 0.3], [0.34, 0.95, 0.3], 0.016);
  part(new THREE.CylinderGeometry(0.1, 0.075, 0.12, 12).rotateX(Math.PI / 2).translate(0, 0.83, 0.5), BLACK); part(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12).rotateX(Math.PI / 2).translate(0, 0.83, 0.565), '#fff3b0');
  b.rod(GREY, [-0.1, 0.26, 0.02], [-0.22, 0.02, 0.08], 0.014);
};
/** A skateboard a little larger than life, so it reads from the camera. */
const skate: Draw = (b, part) => {
  part(box(0.24, 0.025, 0.62, 0, 0.12, 0), '#1c1c20'); part(box(0.235, 0.018, 0.62, 0, 0.1, 0), '#d6a15c');
  for (const s of [-1, 1]) {
    part(box(0.24, 0.025, 0.18, 0, 0.145, 0.385 * s, -0.3 * s), '#1c1c20'); part(box(0.235, 0.018, 0.18, 0, 0.125, 0.385 * s, -0.3 * s), RED);
    part(box(0.17, 0.035, 0.06, 0, 0.07, 0.24 * s), '#b9bdc4');
    for (const x of [-0.1, 0.1]) wheel(b, 0.042, 0.05, 0.042, 0.24 * s, x, '#f2b632');
  }
};
/** A rental e-scooter: long deck, tall stem, lamp in front. */
const scooter: Draw = (b, part) => {
  const G = '#1f8f5f';
  wheel(b, 0.11, 0.06, 0.11, 0.5, 0, GREY); wheel(b, 0.11, 0.06, 0.11, -0.5, 0, GREY);
  part(box(0.18, 0.055, 0.74, 0, 0.14, -0.06), BLACK); part(box(0.15, 0.012, 0.66, 0, 0.173, -0.06), '#3a3a40');
  for (const s of [-1, 1]) part(box(0.012, 0.03, 0.7, 0.093 * s, 0.145, -0.06), G);
  part(box(0.07, 0.07, 0.2, 0, 0.2, 0.37, -0.5), G); part(box(0.09, 0.02, 0.24, 0, 0.245, -0.5, -0.12), G); part(box(0.06, 0.03, 0.02, 0, 0.225, -0.63), '#ff5a48');
  b.rod(G, [0, 0.12, 0.49], [0, 0.96, 0.37], 0.028); b.rod(BLACK, [-0.24, 0.97, 0.36], [0.24, 0.97, 0.36], 0.014);
  for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 8).rotateZ(Math.PI / 2).translate(0.2 * s, 0.97, 0.36), '#0b0b0d');
  part(box(0.09, 0.02, 0.06, 0, 0.995, 0.35), '#9fe3c0'); part(box(0.05, 0.05, 0.03, 0, 0.84, 0.42), '#fff3b0');
};
const WOOD = '#b9793f', PALE = '#dba766';
/** Wooden sledge with curled steel runners and a red rope. */
const sled: Draw = (b, part) => {
  for (const s of [-1, 1]) {
    part(box(0.035, 0.03, 0.95, 0.19 * s, 0.02, -0.05), '#9aa0a8'); part(box(0.035, 0.05, 0.95, 0.19 * s, 0.055, -0.05), WOOD);
    b.rod(WOOD, [0.19 * s, 0.05, 0.4], [0.19 * s, 0.17, 0.56], 0.022); b.rod(WOOD, [0.19 * s, 0.17, 0.56], [0.19 * s, 0.27, 0.5], 0.022);
    for (const z of [-0.38, 0, 0.32]) part(box(0.035, 0.17, 0.05, 0.19 * s, 0.15, z), WOOD);
    b.rod(RED, [0.17 * s, 0.26, 0.5], [0.12 * s, 0.48, 0.34], 0.01);
  }
  for (let i = 0; i < 5; i++) part(box(0.068, 0.025, 0.98, -0.16 + i * 0.08, 0.25, -0.02), i % 2 ? PALE : WOOD);
  b.rod(WOOD, [-0.2, 0.26, 0.5], [0.2, 0.26, 0.5], 0.02); b.rod(RED, [-0.14, 0.49, 0.34], [0.14, 0.49, 0.34], 0.012);
};
const snowboard: Draw = (_b, part) => {
  part(box(0.28, 0.022, 1.06, 0, 0.03, 0), '#2f6fd0'); for (const z of [-0.36, 0, 0.36]) part(box(0.282, 0.006, 0.1, 0, 0.043, z), WHITE);
  for (const s of [-1, 1]) {
    part(new THREE.CylinderGeometry(0.14, 0.14, 0.022, 14).scale(1, 1, 0.9).translate(0, 0, 0.1 * s).rotateX(-0.35 * s).translate(0, 0.035, 0.52 * s), RED);
    part(box(0.27, 0.03, 0.14, 0, 0.055, 0.24 * s), BLACK); part(box(0.03, 0.14, 0.13, 0.13, 0.11, 0.24 * s), BLACK); part(box(0.26, 0.03, 0.04, 0, 0.12, 0.24 * s), '#f2b632');
  }
};
/** Cross-country skis with curled tips and bindings, and two poles planted beside them. */
const skis: Draw = (b, part) => {
  const BLUE = '#2f6fd0';
  for (const s of [-1, 1]) {
    const x = 0.11 * s;
    part(box(0.1, 0.022, 1.36, x, 0.02, -0.05), RED); part(box(0.102, 0.006, 0.16, x, 0.032, 0.42), WHITE); part(box(0.102, 0.006, 0.16, x, 0.032, -0.55), WHITE);
    part(box(0.1, 0.02, 0.16, x, 0.045, 0.69, -0.4), RED); part(box(0.085, 0.018, 0.1, x, 0.105, 0.79, -0.8), WHITE);
    part(box(0.09, 0.03, 0.26, x, 0.045, 0), BLACK); part(box(0.1, 0.03, 0.05, x, 0.085, 0.12), GREY);
    // The pole leans back from the hand to the snow, with a basket near its end and a cork grip on top.
    b.rod(BLUE, [0.34 * s, 0.01, -0.14], [0.29 * s, 0.86, 0.31], 0.012);
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 10).rotateX(0.49).translate(0.335 * s, 0.085, -0.1), BLACK);
    b.rod(PALE, [0.295 * s, 0.77, 0.262], [0.287 * s, 0.91, 0.336], 0.021);
  }
};
const DRAW: Partial<Record<Kind, Draw>> = { moto, skate, scooter, sled, snowboard, skis };
const shapes = new Map<Kind, THREE.BufferGeometry>();
/** One vehicle, facing +z, standing on the ground at the origin. */
export function vehicleShape(pack: Pack, kind: Kind): THREE.BufferGeometry {
  let g = shapes.get(kind);
  if (!g) {
    if (kind === 'bicycle') g = pack.asset('bicycle').scale(0.88, 0.88, 0.88); // a little smaller than life: people here have short arms and legs
    else if (kind === 'snowmobile') g = snowmobile(pack);
    else { const b = new Builder(pack, streetMaterial); DRAW[kind]!(b, (p, c) => b.add(p, c)); g = done(b, new THREE.Group()); }
    shapes.set(kind, g);
  }
  return g;
}

/** Both stops in one mesh: a painted bay, a rail between every two vehicles and a blue sign with a bicycle on it. */
export function stopsShape(pack: Pack): THREE.BufferGeometry {
  const b = new Builder(pack, streetMaterial), BLUE = '#2563b8', STEEL = '#8d939b';
  for (const st of BIKE_STOPS) {
    const n = st.at.length, step = st.at[1].x - st.at[0].x, x0 = st.at[0].x - step / 2, x1 = st.at[n - 1].x + step / 2, z = st.at[0].z;
    for (const e of [-1, 1]) b.box(WHITE, x1 - x0, 0.012, 0.06, (x0 + x1) / 2, 0.008, z + e * 0.98);
    for (let i = 0; i <= n; i++) {
      const x = x0 + step * i;
      b.box(WHITE, 0.06, 0.012, 1.9, x, 0.008, z);
      if (!i || i === n) continue;
      for (const e of [-1, 1]) b.rod(STEEL, [x, 0, z + e * 0.22], [x, 0.55, z + e * 0.22], 0.022);
      b.rod(STEEL, [x, 0.55, z - 0.24], [x, 0.55, z + 0.24], 0.022);
    }
    // The sign faces along the street on both sides, so it reads from the door and from the road.
    const { x, z: sz } = st.post; b.rod(STEEL, [x, 0, sz], [x, 2.45, sz], 0.035); b.box(WHITE, 0.74, 0.74, 0.04, x, 2.3, sz); b.box(BLUE, 0.68, 0.68, 0.06, x, 2.3, sz);
    for (const f of [-1, 1]) {
      const at = (u: number, v: number): THREE.Vector3Tuple => [x + u, 2.28 + v, sz + f * 0.036];
      for (const u of [-0.17, 0.17]) b.add(new THREE.TorusGeometry(0.1, 0.016, 5, 16).translate(...at(u, -0.08)), WHITE);
      for (const [p, q] of [[[-0.17, -0.08], [-0.07, 0.08]], [[-0.07, 0.08], [0.11, 0.08]], [[0, -0.08], [0.11, 0.08]], [[-0.07, 0.08], [0, -0.08]], [[-0.17, -0.08], [0, -0.08]], [[0.17, -0.08], [0.1, 0.16]], [[0.1, 0.16], [0.18, 0.16]], [[-0.07, 0.08], [-0.09, 0.14]], [[-0.14, 0.14], [-0.04, 0.14]]]) b.rod(WHITE, at(p[0], p[1]), at(q[0], q[1]), 0.012);
    }
  }
  return done(b, new THREE.Group());
}
