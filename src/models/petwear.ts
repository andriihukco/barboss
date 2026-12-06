import * as THREE from 'three';
import type { PetWear } from './pets';

/** Size and place of the two parts a pet's clothes hang on, as the model pack measures them. */
export interface PetFit { body: { min: number[]; size: number[] }; head: { min: number[]; size: number[]; /** Height of the skull where a hat sits, without the ears: the box top is too high on pets with tall ears. */ crown?: number } }
/** One piece of clothing as vertex data, skinned to a single bone (0 = body, 1 = head). */
export interface WearPiece { geo: THREE.BufferGeometry; colour: string; bone: 0 | 1 }

const tube = (rx: number, ry: number, len: number, at: THREE.Vector3Tuple, colour: string, bone: 0 | 1 = 0): WearPiece => ({
  geo: new THREE.CylinderGeometry(1, 1, len, 14, 1, true).rotateX(Math.PI / 2).scale(rx, ry, 1).translate(...at), colour, bone,
});
const SWEATERS: Record<string, [string, string]> = { sweater: ['#3f6fc4', '#2a4a8a'], hoodie: ['#7a8088', '#4f555c'], xmas: ['#c8102e', '#f6f3ea'] };
const SCARVES: Record<string, string[]> = { red: ['#c8102e'], blue: ['#2f6fc4'], stripe: ['#c8102e', '#f6f3ea', '#2f7a3f', '#f6f3ea'] };

/** The pieces a pet wears, drawn to measure from the size of its body and head. */
export function petWearPieces(fit: PetFit, wear: PetWear): WearPiece[] {
  const { body, head } = fit, out: WearPiece[] = [], bc = body.min[1] + body.size[1] / 2, bw = body.size[0] / 2 + 0.025, bh = body.size[1] / 2 + 0.025;
  const coat = SWEATERS[wear.coat];
  if (coat) {
    // A jumper over the back and belly, with a band of the second colour at each end.
    const z0 = body.min[2] + body.size[2] * 0.2, z1 = body.min[2] + body.size[2] * 0.78, len = z1 - z0, mid = (z0 + z1) / 2;
    out.push(tube(bw, bh, len, [0, bc, mid], coat[0]));
    for (const z of [z0, z1]) out.push(tube(bw + 0.006, bh + 0.006, len * 0.14, [0, bc, z], coat[1]));
    if (wear.coat === 'xmas') out.push(tube(bw + 0.004, bh + 0.004, len * 0.1, [0, bc, mid], coat[1]));
  }
  const scarf = SCARVES[wear.scarf];
  if (scarf) {
    // Wound round the neck, where the head meets the body, with one end hanging down in front.
    const r = Math.min(head.size[0] * 0.46, body.size[0] * 0.75), z = head.min[2] + 0.04, y = head.min[1] + head.size[1] * 0.38, step = 0.032;
    scarf.forEach((c, i) => out.push(tube(r, r * 1.08, step, [0, y, z + (i - (scarf.length - 1) / 2) * step], c)));
    out.push({ geo: new THREE.BoxGeometry(0.045, r * 1.1, 0.03).translate(r * 0.7, y - r * 0.85, z + 0.04), colour: scarf[0], bone: 0 });
  }
  const top = head.crown ?? head.min[1] + head.size[1], cz = head.min[2] + head.size[2] * 0.42, s = head.size[0] * 0.42;
  if (wear.hat === 'cap') {
    out.push({ geo: new THREE.SphereGeometry(s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1.05).translate(0, top - 0.025, cz), colour: '#2f6fc4', bone: 1 });
    out.push({ geo: new THREE.BoxGeometry(s * 1.5, 0.018, s * 0.9).translate(0, top - 0.03, cz + s * 1.1), colour: '#1d4a8a', bone: 1 });
  } else if (wear.hat === 'santa') {
    out.push({ geo: new THREE.ConeGeometry(s * 0.95, s * 2.2, 10).rotateX(-0.35).translate(0, top + s * 0.8, cz - s * 0.25), colour: '#c8102e', bone: 1 });
    out.push({ geo: new THREE.TorusGeometry(s * 0.95, s * 0.2, 6, 14).rotateX(Math.PI / 2).translate(0, top - 0.005, cz), colour: '#f6f3ea', bone: 1 });
    out.push({ geo: new THREE.SphereGeometry(s * 0.28, 8, 6).translate(0, top + s * 1.7, cz - s * 0.78), colour: '#f6f3ea', bone: 1 });
  }
  return out;
}
