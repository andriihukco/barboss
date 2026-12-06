import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { THEME } from '../game/theme';
import { Builder, streetMaterial } from './build';

/** Where a rider sits and holds on: the height of the seat, one grip, one foot rest (each mirrored for the other side) and the pedals, if there are any. */
export interface Vehicle { seat: number; grip: readonly [number, number, number]; foot: readonly [number, number, number]; crank: readonly [number, number, number, number] | null; lean: number; hit: readonly [number, number, number]; name: string; ride: string; off: string; }
export const BICYCLE: Vehicle = { seat: 0.75, grip: [0.25, 0.92, 0.29], foot: [0.11, 0.4, -0.04], crank: [0.11, 0.4, -0.04, 0.08], lean: 0.3, hit: [0.7, 1, 1.7], name: 'Велосипед', ride: 'Поїхати на велосипеді', off: 'Злізти з велосипеда' };
export const SNOWMOBILE: Vehicle = { seat: 0.7, grip: [0.28, 0.98, 0.46], foot: [0.37, 0.31, -0.08], crank: null, lean: 0.34, hit: [0.95, 1.1, 2.1], name: 'Снігохід', ride: 'Поїхати на снігоході', off: 'Зійти зі снігохода' };
/** What people ride right now: snowmobiles while it is Christmas, bicycles the rest of the year. */
export const vehicle = (): Vehicle => (THEME.christmas ? SNOWMOBILE : BICYCLE);

const BLACK = '#18181c', GREY = '#3b3b42', RED = '#d1241b', WHITE = '#eef3f6';
let cached: THREE.BufferGeometry | null = null;
/** A snowmobile that looks like a touring sled: black hood with red sides, a clear screen, two red skis and a rubber track, 2 m long, facing +z, standing on the ground at the origin. */
export function snowmobileShape(pack: Pack): THREE.BufferGeometry {
  if (cached) return cached;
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
  b.build(root, false);
  const mesh = root.children[0] as THREE.Mesh; cached = mesh.geometry; cached.computeBoundingSphere();
  return cached;
}
