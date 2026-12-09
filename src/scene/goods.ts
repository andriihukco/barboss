import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COCKTAILS, DRINKS, SECRETS, type Beverage, type Vessel } from '../game/content';
import { VESSEL_DATA } from './glass';
import { cigPack, lighterMesh } from './props';
import { ornament, skinOf } from './skins';

type Opts = THREE.MeshPhysicalMaterialParameters;
/** Every material is flat-shaded: the models are drawn with few, visible facets, like the rest of the game. */
const mat = (color: string, o: Opts = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, flatShading: true, ...o });
/** A box with one cut corner instead of a round one. */
const RBox = (w: number, h: number, d: number, _segments: number, r: number) => new RoundedBoxGeometry(w, h, d, 1, r);
const CARD: Opts = { roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }, GLASS: Opts = { transparent: true, opacity: 0.22, roughness: 0.03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false };
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }
const group = (...o: THREE.Object3D[]) => new THREE.Group().add(...o);
const cyl = (r1: number, r2: number, h: number, open = false) => new THREE.CylinderGeometry(r1, r2, h, 8, 1, open);

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
function print(w: number, h: number, draw: Draw): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  const c = el.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c, w, h);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** Words one under another, each as large as fits. */
function words(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, color: string): void {
  const lines = text.split('\n');
  do c.font = `900 ${size}px Nunito, sans-serif`; while (Math.max(...lines.map((l) => c.measureText(l).width)) > max && (size -= 2) > 10);
  c.fillStyle = color; lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.1));
}
const fill = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
/** A card box with a printed front. */
function box(w: number, h: number, d: number, side: string, front: Draw): THREE.Mesh {
  const s = mat(side, CARD), f = mat('#ffffff', { ...CARD, map: print(Math.round(w * 520), Math.round(h * 520), front) });
  return mesh(RBox(w, h, d, 3, 0.018), [s, s, s, s, f, s]);
}

function cigarettes(name: string, color: string, accent: string, across: number): THREE.Group {
  const w = across * 0.082 + 0.05, g = new THREE.Group();
  g.add(box(w, 0.86, 0.24, color, (c, W, H) => {
    fill(c, color, 0, 0, W, H); fill(c, accent, 0, H * 0.31, W, 6);
    words(c, name, W / 2, H * 0.16, W * 0.84, 62, accent);
    fill(c, '#f2efe8', W * 0.05, H * 0.38, W * 0.9, H * 0.57); c.lineWidth = 12; c.strokeStyle = '#111'; c.strokeRect(W * 0.05 + 6, H * 0.38 + 6, W * 0.9 - 12, H * 0.57 - 12);
    words(c, 'КУРІННЯ\nВБИВАЄ', W / 2, H * 0.665, W * 0.74, 76, '#111111');
  }));
  const lid = mesh(RBox(w, 0.26, 0.24, 3, 0.018), mat(color, CARD), 0, 0.5, -0.22); lid.rotation.x = -1.05; g.add(lid);
  const foil = mesh(new THREE.BoxGeometry(w - 0.03, 0.1, 0.2), mat('#e9e4d6', { metalness: 0.5, roughness: 0.35 }), 0, 0.42, 0); g.add(foil);
  for (let i = 0; i < across; i++) for (const row of [0, 1]) g.add(mesh(cyl(0.036, 0.036, 0.24), mat('#d8985a', { roughness: 0.75 }), (i - (across - 1) / 2) * 0.08, 0.45 + (i === 1 && row ? 0.12 : 0), row ? 0.048 : -0.048));
  return g;
}
/** A sealed foil bag, full in the middle and flat at the seams. */
function bag(w: number, h: number, puff: number, front: Draw): THREE.Group {
  const side = (s: number) => {
    const g = new THREE.PlaneGeometry(w, h, 4, 6), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) / w) * 2, v = (p.getY(i) / h) * 2, full = Math.max(0, 1 - u ** 4) * Math.max(0, 1 - (Math.abs(v) / 0.9) ** 5);
      p.setZ(i, full * puff * (1 + Math.sin(u * 9 + v * 5) * 0.05 + Math.sin(v * 17) * 0.025) + (Math.abs(v) > 0.9 ? Math.sin(u * 60) * 0.006 : 0));
      p.setX(i, p.getX(i) * (1 - full * 0.06));
    }
    g.computeVertexNormals();
    const m = mesh(g, mat('#ffffff', { map: print(Math.round(w * 520), Math.round(h * 520), front), metalness: 0.25, roughness: 0.3, side: THREE.DoubleSide })); m.rotation.y = s > 0 ? 0 : Math.PI; return m;
  };
  return group(side(1), side(-1));
}
/** Paper label around a jar, tube or cup; the front is turned towards the studio camera. */
function wrap(r1: number, r2: number, h: number, draw: Draw): THREE.Mesh {
  const m = mesh(cyl(r1, r2, h, true), mat('#ffffff', { ...CARD, map: print(1400, Math.round((1400 * h) / (Math.PI * 2 * r1)), draw) })); m.rotation.y = Math.PI + 0.42; return m;
}
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, o.rotation.y + ry, rz); return o; };
const pharma = (title: string, dose: string, color: string): Draw => (c, w, h) => {
  fill(c, '#fbfbf8', 0, 0, w, h); fill(c, color, 0, h * 0.74, w, h * 0.26); fill(c, color, w * 0.08, h * 0.1, w * 0.05, h * 0.17); fill(c, color, w * 0.08 - h * 0.06, h * 0.1 + h * 0.06, w * 0.05 + h * 0.12, h * 0.05);
  words(c, title, w * 0.52, h * 0.47, w * 0.86, h * 0.2, '#1b2a3a'); words(c, dose, w / 2, h * 0.87, w * 0.8, h * 0.13, '#ffffff');
};

/** A bag of pet food with a paw print on it. */
function petFood(w: number, h: number, top: string, bottom: string, name: string, note: string): THREE.Group {
  return bag(w, h, 0.15, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, W, H);
    words(c, 'КОРМ', W / 2, H * 0.2, W * 0.7, 110, '#fff7e0'); words(c, name, W / 2, H * 0.32, W * 0.8, 60, '#fff7e0');
    c.fillStyle = '#fff7e0'; c.beginPath(); c.ellipse(W / 2, H * 0.62, W * 0.14, H * 0.09, 0, 0, 7); c.fill();
    for (const [dx, dy] of [[-0.2, -0.1], [-0.07, -0.16], [0.07, -0.16], [0.2, -0.1]]) { c.beginPath(); c.ellipse(W / 2 + dx * W, H * 0.62 + dy * H, W * 0.05, H * 0.035, 0, 0, 7); c.fill(); }
    words(c, note, W / 2, H * 0.86, W * 0.8, 40, '#fff7e0');
  });
}

function glassOf(kind: Vessel): { wall: [number, number][]; drink: [number, number][]; top: number; r: number; s: number } {
  const d = VESSEL_DATA[kind];
  const H = d.W[d.W.length - 1][1];
  const maxW = Math.max(...d.W.map(([r]) => r), d.saucer ?? 0, d.handle ? (d.wall + d.handle[0] * 2) : 0);
  const s = Math.min(1 / Math.max(H, .11), 1.2 / Math.max(maxW, .04));
  const sc = (pts: [number, number][]): [number, number][] => pts.map(([r, y]) => [r * s, y * s]);
  const wall = sc(d.W);
  const L = d.L;
  const topY = L[L.length - 1][1];
  const drink = sc([[.001, L[0][1]], ...L, [.001, topY]]);
  return { wall, drink, top: topY * s, r: d.W[d.W.length - 1][0] * s, s };
}
function bevGlass(c: Beverage): THREE.Group {
  const s = glassOf(c.glass), lth = (p: [number, number][], m: THREE.Material) => mesh(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 8), m);
  const d = VESSEL_DATA[c.glass];
  // Choose wall material: copper or ceramic or glass
  const wallMat = d.mat === 'copper' ? mat('#c87941', { roughness: 0.35, metalness: 0.7 })
    : d.mat === 'ceramic' ? mat('#f4efe4', { roughness: 0.65 })
    : mat('#eaf6ff', GLASS);
  const g = group(lth(s.drink, mat(c.color, { roughness: 0.12, transparent: true, opacity: 0.88, side: THREE.DoubleSide })), lth(s.wall, wallMat));

  // Top layer (foam / crema)
  if (c.top && d.topT) {
    const topR = d.L[d.L.length - 1][0] * s.s + .002;
    const topH = d.topT * s.s;
    g.add(mesh(cyl(topR, topR, topH), mat(c.top, { roughness: 0.65 }), 0, s.top + topH * .5, 0));
  }

  // Ice cubes (vessels that carry ice)
  if (d.ice) {
    const [count, e] = d.ice;
    const e2 = e * s.s;
    for (let i = 0; i < count; i++) g.add(at(mesh(RBox(e2, e2, e2, 3, 0.03), mat('#f4fbff', { transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1 })), Math.cos(i * 2.1) * s.r * 0.42, s.top - e2 * .5 + i * e2 * .3, Math.sin(i * 2.1) * s.r * 0.42, i, 0.4 * i, 0.3));
  }

  // Handle (TorusGeometry half-ring)
  if (d.handle) {
    const [R, tube, cy] = d.handle, fs = s.s;
    const hMat = d.handleBrass ? mat('#d9b25a', { roughness: 0.35 }) : wallMat;
    g.add(mesh(new THREE.TorusGeometry(R * fs, tube * fs, 4, 6, Math.PI).rotateZ(-Math.PI / 2), hMat, d.wall * fs, cy * fs, 0));
  }

  // Saucer for ceramic cups
  if (d.saucer) {
    const R = d.saucer * s.s, sm = mat('#f4efe4', { roughness: 0.65 });
    const spts: [number, number][] = [[.001,0],[R*.6,0],[R,.010*s.s],[R-.004*s.s,.010*s.s],[R*.55,.006*s.s],[.001,.006*s.s]];
    g.add(lth(spts, sm));
  }

  // Garnish
  const gx = s.r * 0.65, gy = s.top + 0.08;
  const garnish = c.garnish;
  if (garnish === 'Вишня') {
    for (const dv of [0, 0.13]) g.add(mesh(new THREE.SphereGeometry(0.075, 6, 4), mat('#9c0f2c', { roughness: 0.15, clearcoat: 1 }), gx - dv, gy, 0.12), at(mesh(cyl(0.007, 0.007, 0.24), mat('#4d6b2a')), gx - dv * .6, gy + .15, .12, 0, 0, dv ? -.35 : .2));
  } else if (garnish === 'Лайм') {
    const face = print(256, 256, (k) => { fill(k, '#5c9a2e', 0, 0, 256, 256); k.fillStyle = '#eef5c8'; k.beginPath(); k.arc(128, 128, 116, 0, 7); k.fill(); k.fillStyle = '#a9cf52'; for (let i = 0; i < 8; i++) { k.beginPath(); k.moveTo(128, 128); k.arc(128, 128, 104, i * .785 + .05, i * .785 + .73); k.fill(); } });
    g.add(at(mesh(cyl(0.17, 0.17, 0.035), [mat('#4f8f2a'), mat('#ffffff', { map: face }), mat('#ffffff', { map: face })]), s.r * .95, s.top + .2, .02, 0, Math.PI / 2 - .15, 0));
  } else if (garnish === 'Апельсин') {
    const face = print(256, 256, (k) => { fill(k, '#d4700a', 0, 0, 256, 256); k.fillStyle = '#ffd080'; k.beginPath(); k.arc(128, 128, 110, 0, 7); k.fill(); k.fillStyle = '#f08a0c'; for (let i = 0; i < 8; i++) { k.beginPath(); k.moveTo(128, 128); k.arc(128, 128, 98, i * .785 + .05, i * .785 + .73); k.fill(); } });
    g.add(at(mesh(cyl(0.22, 0.22, 0.045), [mat('#f08a0c'), mat('#ffffff', { map: face }), mat('#ffffff', { map: face })]), s.r * .95, s.top + .22, .02, 0, Math.PI / 2 - .15, 0));
  } else if (garnish === 'Лимон') {
    const face = print(256, 256, (k) => { fill(k, '#d4b80f', 0, 0, 256, 256); k.fillStyle = '#fdf0a0'; k.beginPath(); k.arc(128, 128, 110, 0, 7); k.fill(); k.fillStyle = '#f2d21f'; for (let i = 0; i < 6; i++) { k.beginPath(); k.moveTo(128, 128); k.arc(128, 128, 96, i * 1.047 + .04, i * 1.047 + .98); k.fill(); } });
    g.add(at(mesh(cyl(0.19, 0.19, 0.04), [mat('#d4b80f'), mat('#ffffff', { map: face }), mat('#ffffff', { map: face })]), s.r * .9, s.top + .18, .01, 0, Math.PI / 2 - .15, 0));
  } else if (garnish === 'М’ята') {
    for (let i = 0; i < 6; i++) { const l = mesh(new THREE.SphereGeometry(.11, 5, 3), mat(i % 2 ? '#3f8a3c' : '#58a64a', { roughness: .7 })); l.scale.set(.55, .14, 1); g.add(at(l, Math.sin(i * 1.05) * .09, gy + .03 + (i % 3) * .04, Math.cos(i * 1.05) * .09, i * 1.05, -.5)); }
  } else if (garnish) {
    // Стручок перцю (default)
    const path = new THREE.CatmullRomCurve3([[0,0,0],[.05,.14,0],[.03,.3,0],[-.04,.42,0]].map(([x,y,z]) => new THREE.Vector3(x, y, z)));
    g.add(at(mesh(new THREE.TubeGeometry(path, 6, .035, 5), mat('#c71f16', { roughness: .15, clearcoat: 1 })), gx, s.top - .05, .05), mesh(cyl(.015, .03, .08), mat('#3f7a2c'), gx - .04, s.top + .4, .05));
  }
  return g;
}
/** A drinks can; the print goes round it. */
const can = (draw: Draw): THREE.Group => {
  const tin = mat('#d5dade', { metalness: 0.85, roughness: 0.28 });
  return group(at(wrap(0.2, 0.2, 0.92, draw), 0, 0, 0), mesh(cyl(0.165, 0.2, 0.06), tin, 0, 0.49, 0), mesh(cyl(0.2, 0.16, 0.05), tin, 0, -0.485, 0), mesh(RBox(0.1, 0.015, 0.16, 2, 0.007), tin, 0, 0.53, 0.03));
};
/** A plastic bottle with a drink, a label and a cap. */
const bottle = (drink: string, cap: string, draw: Draw): THREE.Group => {
  const shape = ([[0.001, -0.6], [0.2, -0.6], [0.23, -0.55], [0.23, 0.16], [0.2, 0.3], [0.08, 0.47], [0.075, 0.55]] as const).map(([x, y]) => new THREE.Vector2(x, y));
  return group(mesh(new THREE.LatheGeometry(shape, 8), mat(drink, { transparent: true, opacity: 0.85, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide })), at(wrap(0.236, 0.236, 0.42, draw), 0, -0.14, 0), mesh(cyl(0.09, 0.09, 0.1), mat(cap, { roughness: 0.4 }), 0, 0.59, 0));
};
/** A short name on a plain coloured label. */
const label = (text: string, back: string, ink: string, size = 150): Draw => (c, w, h) => { fill(c, back, 0, 0, w, h); fill(c, ink, 0, h * 0.05, w, h * 0.03); fill(c, ink, 0, h * 0.92, w, h * 0.03); words(c, text, w / 2, h / 2, w * 0.25, size, ink); };

/** Everything that can be bought, as small studio models. */
/** The two devices, plain or in an upgraded design (skins.ts). */
const upgraded = (level: number, color: string, o: Opts) => { const k = skinOf(level); return k ? mat(k.body, { roughness: 0.25, clearcoat: 0.8, metalness: level === 3 ? 0.55 : 0.3, emissive: k.shine }) : mat(color, o); };
const markAt = (level: number, y: number, z: number) => { const o = ornament(level, 0.13); o.position.set(0, y, z); return o; };
const heater = (level = 0) => { const k = skinOf(level); return group(
  mesh(RBox(0.36, 1.25, 0.22, 3, 0.08), upgraded(level, '#e9e7e2', { roughness: 0.3, clearcoat: 0.6 })),
  mesh(cyl(0.07, 0.07, 0.04), mat(k?.light ?? '#7fd4ff', { emissive: k?.light ?? '#3aa0d8' }), 0, 0.15, 0.115),
  at(mesh(cyl(0.06, 0.06, 0.28), mat('#c98a48')), 0, 0.72, 0), at(mesh(cyl(0.06, 0.06, 0.06), mat('#f4efe4')), 0, 0.89, 0),
  markAt(level, -0.2, 0.125),
) as THREE.Group; };
const vape = (level = 0) => { const k = skinOf(level); return group(
  mesh(RBox(0.3, 1.0, 0.16, 3, 0.07), upgraded(level, '#2e8f8a', { roughness: 0.25, clearcoat: 0.8, metalness: 0.3 })),
  mesh(cyl(0.05, 0.08, 0.22), mat(k?.trim ?? '#2a2c33'), 0, 0.6, 0),
  mesh(RBox(0.2, 0.08, 0.02, 1, 0.02), mat(k?.light ?? '#7fd4ff', { emissive: k?.light ?? '#2c8fc0' }), 0, -0.2, 0.085),
  markAt(level, 0.16, 0.09),
) as THREE.Group; };
const openLid = (g: THREE.Group) => { const lid = g.getObjectByName('lid'); if (lid) lid.rotation.z = -2.1; return g; };
/** Things with upgraded designs: asked for as "<id>@<level>". */
const UPGRADED: Record<string, (level: number) => THREE.Group> = {
  heater, vape, cigcase: (n) => cigPack(n), lighter: (n) => lighterMesh('lighter', n), 'lighter-clip': (n) => lighterMesh('lighter-clip', n), 'lighter-petrol': (n) => openLid(lighterMesh('lighter-petrol', n)),
};
/** The model of a product, by its id or "<id>@<level>". */
export function model(key: string): THREE.Group { const [id, level] = key.split('@'); return level === undefined ? GOODS[id]() : UPGRADED[id](Number(level)); }

export const GOODS: Record<string, () => THREE.Group> = {
  'cigs-step': () => cigarettes('СТЕПОВІ', '#24374f', '#e8d9a8', 7),
  'cigs-nich': () => cigarettes('ТИХА НІЧ', '#7d1a2f', '#f0e6d2', 5),
  snack: () => bag(0.84, 1.08, 0.17, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e0a22e'); g.addColorStop(1, '#a3461c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    words(c, 'ГРІНКИ', w / 2, h * 0.28, w * 0.74, 96, '#fff7e0'); words(c, 'з часником', w / 2, h * 0.41, w * 0.6, 50, '#fff7e0');
    for (let i = 0; i < 9; i++) { c.save(); c.translate(w * (0.26 + (i % 3) * 0.24), h * (0.58 + Math.floor(i / 3) * 0.1)); c.rotate(i * 1.7); fill(c, '#6e3512', -44, -15, 88, 30); fill(c, '#c98a44', -40, -11, 80, 22); fill(c, '#f0dca8', -14, -6, 8, 8); fill(c, '#5d8a3a', 12, 0, 8, 6); c.restore(); }
  }),
  coffee: () => group(mesh(cyl(0.33, 0.235, 0.92), mat('#f4efe4', { roughness: 0.7 })), at(wrap(0.322, 0.28, 0.42, (c, w, h) => { fill(c, '#7a4a28', 0, 0, w, h); for (let x = 0; x < w; x += 14) fill(c, 'rgba(0,0,0,0.12)', x, 0, 5, h); words(c, 'КАВА', w / 2, h / 2, w * 0.2, 110, '#f4e6cc'); }), 0, -0.02, 0),
    mesh(cyl(0.35, 0.35, 0.05), mat('#2a2320', { roughness: 0.35 }), 0, 0.47, 0), mesh(cyl(0.28, 0.31, 0.08), mat('#2a2320', { roughness: 0.35 }), 0, 0.53, 0), mesh(RBox(0.1, 0.02, 0.04, 2, 0.01), mat('#0c0a09'), 0, 0.573, 0.17)),
  'red-bull': () => can((c, w, h) => {
    fill(c, '#17171c', 0, 0, w, h); fill(c, '#c8102e', 0, h * 0.18, w, h * 0.1); fill(c, '#c8102e', 0, h * 0.78, w, h * 0.1);
    c.fillStyle = '#f2b705'; c.beginPath(); c.moveTo(w * 0.56, h * 0.3); c.lineTo(w * 0.42, h * 0.5); c.lineTo(w * 0.5, h * 0.5); c.lineTo(w * 0.44, h * 0.7); c.lineTo(w * 0.62, h * 0.46); c.lineTo(w * 0.52, h * 0.46); c.closePath(); c.fill();
    words(c, 'ЧЕРБИК', w / 2, h * 0.1, w * 0.3, 90, '#ffffff');
  }),
  zhyvchyk: () => bottle('#e0a93a', '#2f8f3a', label('БУЛЬК\nяблуко', '#3d9b3f', '#fff6c9', 120)),
  kvas: () => bottle('#4a2412', '#c9982f', label('КВАС', '#e7c26a', '#5a2a12')),
  soda: () => bottle('#bfe0ee', '#2a6fb5', label('ВОДА\nз газом', '#2a6fb5', '#ffffff', 120)),
  'sausage-roll': () => {
    const g = new THREE.Group(), meat = mesh(new THREE.CapsuleGeometry(0.1, 0.95, 2, 6), mat('#b5472f', { roughness: 0.3, clearcoat: 0.6 })); meat.rotation.z = Math.PI / 2; g.add(meat);
    for (let i = 0; i < 6; i++) { const d = mesh(new THREE.TorusGeometry(0.125, 0.085, 4, 8), mat(i % 2 ? '#d9963f' : '#e0a14a', { roughness: 0.45, clearcoat: 0.35 })); g.add(at(d, (i - 2.5) * 0.145, 0, 0, Math.PI / 2 - 0.3)); }
    g.rotation.set(0.25, -0.2, 0.3); return group(g);
  },
  mivina: () => bag(0.98, 0.86, 0.12, (c, w, h) => {
    fill(c, '#f1e6c4', 0, 0, w, h); fill(c, '#2f8f5a', 0, h * 0.1, w, h * 0.32); words(c, 'ЛОКШИНА', w / 2, h * 0.26, w * 0.8, 110, '#ffffff');
    c.lineWidth = 9; for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? '#fff0b0' : '#e09a1a'; c.beginPath(); for (let x = w * 0.18; x < w * 0.82; x += 6) c.lineTo(x, h * (0.52 + i * 0.035) + Math.sin(x / 13 + i) * 8); c.stroke(); }
  }),
  seeds: () => bag(0.74, 1.04, 0.14, (c, w, h) => {
    fill(c, '#1f1c1a', 0, 0, w, h); c.fillStyle = '#f2b81c'; for (let i = 0; i < 16; i++) { c.save(); c.translate(w / 2, h * 0.64); c.rotate((i * Math.PI) / 8); c.beginPath(); c.ellipse(0, -86, 17, 40, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = '#4a2c14'; c.beginPath(); c.arc(w / 2, h * 0.64, 54, 0, 7); c.fill(); words(c, 'НАСІННЯ', w / 2, h * 0.27, w * 0.78, 84, '#f7e3b0');
  }),
  'corn-puffs': () => bag(0.84, 1.1, 0.19, (c, w, h) => {
    fill(c, '#2f7fc4', 0, 0, w, h); words(c, 'КУКУРУДЗЯНІ\nПАЛИЧКИ', w / 2, h * 0.28, w * 0.8, 74, '#ffffff');
    c.lineCap = 'round'; c.lineWidth = 34; for (let i = 0; i < 8; i++) { c.strokeStyle = i % 2 ? '#ffe07a' : '#f7c93e'; const x = w * (0.26 + (i % 4) * 0.16), y = h * (0.56 + Math.floor(i / 4) * 0.16); c.beginPath(); c.moveTo(x - 18, y - 18 * (i % 3 - 1)); c.lineTo(x + 18, y + 18 * (i % 3 - 1)); c.stroke(); }
  }),
  'curd-bar': () => bag(1.05, 0.5, 0.12, (c, w, h) => { fill(c, '#f7f1e6', 0, 0, w, h); fill(c, '#5a2d18', 0, h * 0.68, w, h * 0.18); words(c, 'СИРОК', w / 2, h * 0.42, w * 0.6, 100, '#c8202c'); }),
  chocolate: () => {
    const bar = mesh(RBox(0.58, 0.5, 0.07, 3, 0.015), mat('#4a2716', { roughness: 0.3, clearcoat: 0.5 }), 0, 0.36, 0), g = group(bar);
    for (let i = 0; i < 6; i++) g.add(mesh(RBox(0.16, 0.13, 0.05, 3, 0.02), mat('#5a311d', { roughness: 0.3, clearcoat: 0.5 }), (i % 3 - 1) * 0.185, 0.51 - Math.floor(i / 3) * 0.16, 0.045));
    g.add(mesh(new THREE.BoxGeometry(0.62, 0.1, 0.1), mat('#dfe3e6', { metalness: 0.8, roughness: 0.3 }), 0, 0.22, 0), at(box(0.64, 0.72, 0.11, '#1f6f6a', (c, w, h) => { fill(c, '#1f6f6a', 0, 0, w, h); words(c, 'ШОКОЛАД', w / 2, h * 0.45, w * 0.84, 80, '#f5d98a'); words(c, 'молочний', w / 2, h * 0.64, w * 0.6, 42, '#ffffff'); }), 0, -0.16, 0)); return g;
  },
  charcoal: () => {
    const foil = mat('#ced3d8', { metalness: 0.9, roughness: 0.3 }), strip = group(mesh(RBox(0.46, 1, 0.02, 2, 0.01), foil));
    for (let i = 0; i < 10; i++) { const t = mesh(new THREE.SphereGeometry(0.085, 6, 4), mat('#17181a', { roughness: 0.25, clearcoat: 1 }), i % 2 ? 0.11 : -0.11, 0.38 - Math.floor(i / 2) * 0.19, 0.01); t.scale.z = 0.45; strip.add(t); }
    return group(at(box(1.15, 0.56, 0.2, '#f2f2ee', pharma('Активоване\nвугілля', '10 таблеток', '#2b2e33')), 0, 0.1, -0.2), at(strip, 0.26, 0.02, 0.18, -0.2, -0.16, -0.28));
  },
  sorbent: () => group(mesh(cyl(0.36, 0.36, 0.78), mat('#fafaf6', { roughness: 0.35, clearcoat: 0.6 })), at(wrap(0.364, 0.364, 0.56, (c, w, h) => { fill(c, '#ffffff', 0, 0, w, h); fill(c, '#1f8a5b', 0, h * 0.72, w, h * 0.28); words(c, 'СОРБЕНТ', w / 2, h * 0.34, w * 0.27, 130, '#1b2a3a'); words(c, 'порошок, 25 г', w / 2, h * 0.86, w * 0.24, 54, '#ffffff'); }), 0, -0.02, 0),
    mesh(cyl(0.38, 0.38, 0.2), mat('#1f8a5b', { roughness: 0.35 }), 0, 0.47, 0)),
  salts: () => { const one = () => bag(0.6, 0.82, 0.07, (c, w, h) => { fill(c, '#eef6fb', 0, 0, w, h); fill(c, '#2a7fb8', 0, h * 0.68, w, h * 0.2); words(c, 'Сольовий\nрозчин', w / 2, h * 0.38, w * 0.8, 70, '#174a6e'); words(c, 'на 1 л води', w / 2, h * 0.78, w * 0.8, 44, '#ffffff'); }); return group(at(one(), -0.16, 0.06, -0.12, 0.1, 0, 0.14), at(one(), 0.14, 0, 0.08, -0.1, 0, -0.08)); },
  'vitamin-c': () => {
    const pill = () => mesh(cyl(0.15, 0.15, 0.06), mat('#f28a1c', { roughness: 0.85 }));
    return group(mesh(cyl(0.19, 0.19, 0.95), mat('#ffffff', CARD)), at(wrap(0.193, 0.193, 0.9, (c, w, h) => { fill(c, '#f7941d', 0, 0, w, h); fill(c, '#ffffff', 0, h * 0.8, w, h * 0.06); words(c, 'C', w / 2, h * 0.34, w * 0.24, 420, '#ffffff'); words(c, 'ВІТАМІН', w / 2, h * 0.62, w * 0.25, 90, '#ffffff'); }), 0, 0, 0),
      mesh(cyl(0.2, 0.2, 0.13), mat('#ffffff', { roughness: 0.4 }), 0, 0.53, 0), at(pill(), 0.4, -0.44, 0.06, 0), at(pill(), 0.36, -0.36, 0.22, 0, 1.15));
  },
  'pet-food-small': () => petFood(0.7, 0.92, '#e8903a', '#a8521b', 'СМАКОЛИК', 'для котів і собак'),
  'pet-food-big': () => petFood(0.95, 1.2, '#3b8fb8', '#1d4f6e', 'МУРЧИК', 'великий мішок'),
  heater: () => heater(),
  'heat-sticks': () => cigarettes('ЖАР', '#b4561d', '#fbe3c0', 7),
  vape: () => vape(),
  'vape-liquid': () => group(
    mesh(cyl(0.22, 0.22, 0.72), mat('#bfe8e4', { transparent: true, opacity: 0.75, roughness: 0.1, clearcoat: 1 })),
    at(wrap(0.224, 0.224, 0.42, (c, w, h) => { fill(c, '#1d5f5b', 0, 0, w, h); words(c, 'ХМАРА', w / 2, h * 0.42, w * 0.24, 110, '#ffffff'); words(c, 'рідина', w / 2, h * 0.75, w * 0.2, 50, '#bfe8e4'); }), 0, -0.04, 0),
    mesh(cyl(0.09, 0.14, 0.3), mat('#2a2c33'), 0, 0.51, 0),
  ),
  lighter: () => lighterMesh('lighter'),
  'lighter-clip': () => lighterMesh('lighter-clip'),
  'lighter-petrol': () => { const g = lighterMesh('lighter-petrol'), lid = g.getObjectByName('lid'); if (lid) lid.rotation.z = -2.1; return g; },
  ...Object.fromEntries([...COCKTAILS, ...DRINKS, ...SECRETS].map((c) => [c.id, () => bevGlass(c)])),
};
