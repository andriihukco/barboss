import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { Builder, solidMaterial } from './build';

/** The staff room is built far behind the bar, out of everybody's sight. Staff are taken there by a code on the door. */
export const OFFICE = { x: 0, z: -48 };
/** The chair at the desk: staff sit here, facing the three monitors. */
export const OFFICE_SPOT = { x: 0.2, z: -48.65, yaw: Math.PI };
/** Where the camera stands and looks while somebody is inside. */
export const OFFICE_VIEW = { pos: new THREE.Vector3(1.9, 1.95, -46.3), at: new THREE.Vector3(0.3, 1.0, -49.5) };

/** The steel door at the end of the dark passage, with a lit key pad and a sign. */
export function staffDoor(pack: Pack, mat: THREE.Material = solidMaterial): THREE.Group {
  const g = new THREE.Group(), b = new Builder(pack, mat);
  b.box('#3b3f46', 1.1, 2.25, 0.08, 0, 1.125, 0); b.box('#2a2d33', 1.22, 2.37, 0.04, 0, 1.18, -0.03);
  b.box('#c9a43a', 0.9, 0.12, 0.09, 0, 1.55, 0.01); b.box('#c9a43a', 0.9, 0.12, 0.09, 0, 0.65, 0.01);
  b.box('#161820', 0.26, 0.4, 0.05, 0.72, 1.3, 0.04); b.box('#4ee08b', 0.18, 0.06, 0.02, 0.72, 1.42, 0.07, true);
  for (let i = 0; i < 6; i++) b.box('#cfd3da', 0.05, 0.05, 0.02, 0.67 + (i % 3) * 0.05, 1.31 - Math.floor(i / 3) * 0.07, 0.07);
  b.rod('#d8b25a', [-0.4, 1.1, 0.07], [-0.4, 1.35, 0.07], 0.02);
  // A brass frame, and a red light that says the door is for staff.
  for (const x of [-0.62, 0.62]) b.box('#c79a4e', 0.06, 2.4, 0.1, x, 1.2, 0); b.box('#c79a4e', 1.3, 0.06, 0.1, 0, 2.4, 0); b.box('#ff5a7a', 0.9, 0.03, 0.03, 0, 2.3, 0.06, true);
  b.build(g, false);
  // The sign spans the brass frame, post to post.
  const c = document.createElement('canvas'); c.width = 640; c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#b3123d'; x.fillRect(0, 0, 640, 128); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(8, 8, 624, 112);
  x.fillStyle = '#fff'; x.font = '900 60px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ТІЛЬКИ ПЕРСОНАЛ', 320, 66);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.224), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#6e6a70' }));
  sign.position.set(0, 2.0, 0.05); g.add(sign);
  // A yellow warning triangle with a skull and crossbones, between the two yellow bands.
  const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skullWarning()), color: '#8a8690', transparent: true }));
  warn.position.set(0, 1.1, 0.05); g.add(warn);
  return g;
}

/** A yellow warning triangle with a black border and a skull over crossed bones, on a transparent square canvas. */
function skullWarning(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
  x.lineJoin = 'round'; x.beginPath(); x.moveTo(128, 14); x.lineTo(244, 228); x.lineTo(12, 228); x.closePath();
  x.fillStyle = '#f5c518'; x.fill(); x.strokeStyle = '#111'; x.lineWidth = 14; x.stroke();
  // Crossbones: two bars with a knob at each end.
  x.strokeStyle = x.fillStyle = '#111'; x.lineCap = 'round'; x.lineWidth = 14;
  for (const [ax, ay, ex, ey] of [[78, 142, 178, 206], [178, 142, 78, 206]]) {
    x.beginPath(); x.moveTo(ax, ay); x.lineTo(ex, ey); x.stroke();
    for (const [px, py] of [[ax, ay], [ex, ey]]) for (const d of [-7, 7]) { x.beginPath(); x.arc(px + d, py + (px < 128 ? -d : d) * 0.4, 8, 0, Math.PI * 2); x.fill(); }
  }
  // The skull: a round head and a jaw, with eyes and a nose cut out in yellow.
  x.beginPath(); x.arc(128, 128, 38, 0, Math.PI * 2); x.fill(); x.fillRect(106, 140, 44, 34);
  x.fillStyle = '#f5c518'; for (const ex of [113, 143]) { x.beginPath(); x.arc(ex, 128, 11, 0, Math.PI * 2); x.fill(); }
  x.beginPath(); x.moveTo(128, 142); x.lineTo(122, 154); x.lineTo(134, 154); x.closePath(); x.fill();
  for (const tx of [116, 126, 136]) x.fillRect(tx, 164, 4, 10);
  return c;
}

/** A small control room: a desk with screens, files and a sofa. No fog, its own lights. */
export function buildOffice(pack: Pack): THREE.Group {
  const root = new THREE.Group(), b = new Builder(pack, solidMaterial), { x: X, z: Z } = OFFICE, W = 4.2, D = 3.6, H = 3.1;
  root.position.set(X, 0, Z);
  b.box('#4a4f58', 2 * W, 0.2, 2 * D, 0, -0.1, 0);
  b.box('#2f343c', 2 * W, H, 0.2, 0, H / 2, -D); b.box('#383d46', 0.2, H, 2 * D, -W, H / 2, 0); b.box('#383d46', 0.2, H, 2 * D, W, H / 2, 0);
  b.box('#e0e3e8', 2 * W, 0.12, 0.12, 0, 0.06, -D + 0.1);
  b.box('#c9a43a', 2 * W, 0.08, 0.04, 0, 1.0, -D + 0.12);
  // Wall of screens: one big map and four small status screens.
  b.box('#0e1117', 4.4, 1.5, 0.08, 0, 1.9, -D + 0.14); b.box('#1d6fe0', 4.2, 1.3, 0.04, 0, 1.9, -D + 0.19, true);
  for (let i = 0; i < 6; i++) b.box(i % 3 === 0 ? '#4ee08b' : i % 3 === 1 ? '#ffd36b' : '#ff6f8e', 0.5 + (i % 2) * 0.4, 0.07, 0.03, -1.7 + i * 0.68, 1.45 + (i % 3) * 0.28, -D + 0.22, true);
  // Desk with three monitors.
  b.box('#7a5638', 3.2, 0.08, 1.2, 0.2, 0.78, -1.6); for (const dx of [-1.3, 1.7]) b.box('#4a3624', 0.1, 0.76, 1.1, dx, 0.38, -1.6);
  for (const dx of [-0.8, 0.2, 1.2]) { b.box('#15181e', 0.8, 0.5, 0.05, dx, 1.2, -2.05); b.box(dx === 0.2 ? '#4ee08b' : '#5aa9ff', 0.72, 0.42, 0.03, dx, 1.2, -2.02, true); b.box('#15181e', 0.1, 0.22, 0.1, dx, 0.93, -2.05); }
  b.box('#22252b', 0.9, 0.03, 0.3, 0.2, 0.83, -1.4);
  // Office chair: a seat on a post and a low back, so the person at the desk stays in view.
  b.cyl('#22252b', 0.04, 0.04, 0.4, 0.2, 0.22, -0.65, 8); b.cyl('#22252b', 0.25, 0.25, 0.03, 0.2, 0.02, -0.65, 5); b.box('#3a4a66', 0.5, 0.08, 0.5, 0.2, 0.42, -0.65); b.box('#3a4a66', 0.5, 0.3, 0.06, 0.2, 0.68, -0.4);
  b.model('lobby-sofa', 3.0, 0, 1.3, -Math.PI / 2); b.model('carpet', 0.2, 0, -0.2, 0);
  for (const dz of [-1.0, 0.3]) b.model('shelf-unit', -W + 0.5, 0, dz, Math.PI / 2);
  b.model('medicine-cabinet', -W + 0.45, 0, 1.6, Math.PI / 2); b.model('floor-planter', -3.2, 0, 2.7);
  b.model('framed-art', 3.9, 1.8, -1.0, -Math.PI / 2); b.model('coat-stand', 3.5, 0, -2.7);
  b.build(root, false);
  // A way out, drawn on the front wall (the room has no front wall: the camera looks in through it).
  const light = (c: string, y: number, z: number, i: number) => { const l = new THREE.PointLight(c, i, 16, 1.4); l.position.set(0, y, z); root.add(l); };
  light('#fff0d6', 2.6, 0, 26); light('#7fb4ff', 1.8, -D + 0.8, 14);
  root.add(new THREE.AmbientLight('#8d97b3', 0.9));
  return root;
}
