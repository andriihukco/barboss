import * as THREE from 'three';
import type { Builder } from './build';

/** A box turned about the y axis: (lx, ly, lz) is where it sits in the prop's own frame, which faces +z at yaw 0. */
function part(b: Builder, color: string, w: number, h: number, d: number, lx: number, ly: number, lz: number, yaw: number, x: number, z: number, glow = false): void {
  b.add(new THREE.BoxGeometry(w, h, d).translate(lx, ly, lz).rotateY(yaw).translate(x, 0, z), color, glow);
}

const RED = '#a82244', RED_DARK = '#8a1a38', WOOD = '#8a5a35', WOOD_DARK = '#6e4527', IRON = '#2b2b2f', GOLD = '#e6b84a';

/** The goods behind the glass: three rows of flat-coloured packs. */
const PACKS = ['#f0c24b', '#e8554e', '#5aa9ff', '#7ccf86', '#f3e9d4', '#c77dd8'];

/**
 * Street furniture drawn in the same flat facets as the front door and the cash machine, instead of the licensed models.
 * @returns false for a model it does not draw, so the caller falls back to the pack.
 */
export function lowPolyProp(b: Builder, model: string, x: number, z: number, yaw: number): boolean {
  const p = (c: string, w: number, h: number, d: number, lx: number, ly: number, lz: number, glow = false) => part(b, c, w, h, d, lx, ly, lz, yaw, x, z, glow);
  if (model === 'vending-machine') {
    // A cherry cabinet with darker side facets, a gold sign on top, a lit window with three shelves, a key pad and a tray.
    p(RED, 0.9, 1.84, 0.8, 0, 0.98, 0); p(RED_DARK, 0.06, 1.84, 0.82, -0.45, 0.98, 0); p(RED_DARK, 0.06, 1.84, 0.82, 0.45, 0.98, 0);
    p('#1a1a1c', 0.94, 0.1, 0.84, 0, 1.95, 0); p('#3a0a16', 0.86, 0.06, 0.78, 0, 0.03, 0);
    p('#1a1a1c', 0.62, 0.2, 0.06, -0.06, 1.74, 0.41); p(GOLD, 0.5, 0.06, 0.02, -0.06, 1.74, 0.45, true);
    p('#20262c', 0.62, 1.1, 0.04, -0.06, 1.05, 0.41); p('#6f8aa0', 0.56, 1.04, 0.02, -0.06, 1.05, 0.43, true);
    for (let row = 0; row < 3; row++) {
      p('#4a5560', 0.56, 0.03, 0.1, -0.06, 0.78 + row * 0.33, 0.46);
      for (let i = 0; i < 4; i++) p(PACKS[(i + row * 2) % PACKS.length], 0.1, 0.17, 0.06, -0.2 + i * 0.125, 0.89 + row * 0.33, 0.46);
    }
    p('#1a1a1c', 0.2, 0.9, 0.04, 0.3, 1.1, 0.41); p('#4ee08b', 0.12, 0.08, 0.02, 0.3, 1.42, 0.44, true);
    for (let i = 0; i < 6; i++) p('#cfd3da', 0.045, 0.045, 0.02, 0.26 + (i % 2) * 0.08, 1.2 - Math.floor(i / 2) * 0.07, 0.44);
    p('#1c0d10', 0.62, 0.2, 0.06, -0.06, 0.28, 0.41); p('#2c1519', 0.54, 0.12, 0.04, -0.06, 0.28, 0.44);
    return true;
  }
  if (model === 'street-bench') {
    // Walnut slats on iron frames, the back to -z.
    p(WOOD, 1.8, 0.05, 0.5, 0, 0.44, 0); p(WOOD_DARK, 1.8, 0.03, 0.1, 0, 0.405, 0);
    p(WOOD, 1.8, 0.14, 0.04, 0, 0.78, -0.22); p(WOOD, 1.8, 0.14, 0.04, 0, 0.95, -0.22);
    for (const s of [-1, 1]) { p(IRON, 0.06, 0.44, 0.52, s * 0.82, 0.22, 0); p(IRON, 0.06, 0.62, 0.05, s * 0.82, 0.74, -0.22); p(IRON, 0.07, 0.05, 0.4, s * 0.82, 0.68, -0.02); }
    return true;
  }
  if (model === 'ash-urn') {
    b.cyl('#3a3f45', 0.13, 0.15, 0.7, x, 0.35, z, 6); b.cyl('#8d8f93', 0.17, 0.17, 0.05, x, 0.72, z, 6); b.cyl('#c9b68a', 0.11, 0.11, 0.02, x, 0.755, z, 6);
    b.cyl(GOLD, 0.155, 0.155, 0.03, x, 0.5, z, 6);
    return true;
  }
  return false;
}
