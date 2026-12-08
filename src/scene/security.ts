import * as THREE from 'three';
import { CCTV } from '../game/cctv';
import type { Pack } from '../models/pack';
import { Builder, solidMaterial } from './build';

/** The security room is built beside the staff room, far behind the bar and out of everybody's sight. */
const AT = { x: 22, z: -48 };
/** The guard's chair, facing the wall of screens. */
export const SECURITY_SPOT = { x: AT.x, z: AT.z - 0.7, yaw: Math.PI };
export const SECURITY_VIEW = { pos: new THREE.Vector3(), at: new THREE.Vector3(AT.x, 1.45, AT.z - 2) };
/** A tall screen stands further back, so all three columns of the wall fit; a wide one sits close enough to read them. */
export function frameSecurity(tall: boolean): void { SECURITY_VIEW.pos.set(AT.x + (tall ? 0.5 : 0.8), tall ? 2.25 : 2.05, AT.z + (tall ? 4.1 : 1.3)); }

/** A flat plate with words on it. */
function plate(w: number, h: number, bg: string, ink: string, text: string, px: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 640; c.height = Math.round((640 * h) / w); const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = ink; x.font = `900 ${px}px Nunito, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 320, c.height / 2, 610);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

/** The door of the security room: no key pad, a green light, and a notice that the bar is filmed. */
export function securityDoor(pack: Pack): THREE.Group {
  const g = new THREE.Group(), b = new Builder(pack, solidMaterial);
  b.box('#2f4a63', 1.1, 2.25, 0.08, 0, 1.125, 0); b.box('#9fb8cc', 0.5, 0.36, 0.09, 0, 1.45, 0.01); b.rod('#d8b25a', [-0.4, 1.0, 0.07], [-0.4, 1.25, 0.07], 0.02);
  for (const x of [-0.6, 0.6]) b.box('#c79a4e', 0.06, 2.4, 0.1, x, 1.2, 0); b.box('#c79a4e', 1.26, 0.06, 0.1, 0, 2.4, 0); b.box('#4ee08b', 0.9, 0.03, 0.03, 0, 2.3, 0.06, true);
  // A camera on a bracket over the frame.
  b.box('#e6e9ee', 0.16, 0.12, 0.24, 0.55, 2.55, 0.14); b.box('#11131a', 0.07, 0.07, 0.04, 0.55, 2.55, 0.28);
  b.build(g, false);
  const name = plate(1.0, 0.22, '#14324a', '#ffffff', 'ОХОРОНА', 70); name.position.set(0, 1.95, 0.06); g.add(name);
  const notice = plate(1.0, 0.16, '#f5c518', '#111111', 'ВЕДЕТЬСЯ ВІДЕОСПОСТЕРЕЖЕННЯ', 36); notice.position.set(0, 0.7, 0.06); g.add(notice);
  return g;
}

/** A dim room with a wall of screens, one per camera, and a desk. Each screen carries `userData.cctv`, so a tap on it opens that camera. */
export function buildSecurity(pack: Pack, screens: THREE.Texture[]): THREE.Group {
  const root = new THREE.Group(), b = new Builder(pack, solidMaterial), W = 3, D = 2.6, H = 3;
  root.position.set(AT.x, 0, AT.z);
  b.box('#30353d', 2 * W, 0.2, 2 * D, 0, -0.1, 0);
  b.box('#232a33', 2 * W, H, 0.2, 0, H / 2, -D); for (const x of [-W, W]) b.box('#2b323c', 0.2, H, 2 * D, x, H / 2, 0);
  b.box('#171c24', 2 * W, 0.1, 2 * D, 0, H + 0.05, 0);
  b.box('#5a4636', 2.8, 0.07, 0.8, 0, 0.76, -1.55); for (const x of [-1.3, 1.3]) b.box('#3b2e24', 0.08, 0.74, 0.7, x, 0.37, -1.55);
  // The chair under the guard, a keyboard, a mug.
  b.box('#1d2128', 0.5, 0.08, 0.5, 0, 0.42, -0.7); b.box('#1d2128', 0.5, 0.6, 0.08, 0, 0.76, -0.42); b.rod('#8f969f', [0, 0, -0.7], [0, 0.4, -0.7], 0.05);
  b.box('#14161b', 0.6, 0.03, 0.2, 0, 0.81, -1.3); b.box('#b3123d', 0.1, 0.12, 0.1, 0.8, 0.86, -1.4);
  CCTV.forEach((_, i) => { const x = (i % 3 - 1) * 1.02, y = i < 3 ? 2.12 : 1.38; b.box('#0d0f13', 0.96, 0.66, 0.08, x, y, -D + 0.15); });
  b.build(root, false);
  CCTV.forEach((c, i) => {
    const x = (i % 3 - 1) * 1.02, y = i < 3 ? 2.12 : 1.38;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.585), new THREE.MeshBasicMaterial({ map: screens[i] })); screen.position.set(x, y, -D + 0.2); screen.userData.cctv = i; root.add(screen);
    const name = plate(0.34, 0.1, '#10303a', '#8ef0d0', c.label.toUpperCase(), 120); name.position.set(x - 0.27, y - 0.23, -D + 0.21); root.add(name);
  });
  const light = new THREE.PointLight('#9fd8ff', 6, 7, 1.4); light.position.set(0, 2.4, -0.4); root.add(light);
  return root;
}
