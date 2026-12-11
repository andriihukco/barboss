import * as THREE from 'three';
import { ornament, paint, skinOf } from './skins';

/** Small things a person holds. Their geometry and materials are made once and shared by every hand, so letting go of one frees nothing and leaks nothing. */

/** A cigarette from the filter (at the origin) to the burning tip along +z; a little thicker than life so it still reads across the hall. */
export const CIG = { r: 0.0055, filter: 0.024, paper: 0.062 };
const cig = {
  filter: new THREE.CylinderGeometry(CIG.r, CIG.r, CIG.filter, 8).rotateX(Math.PI / 2).translate(0, 0, CIG.filter / 2),
  paper: new THREE.CylinderGeometry(CIG.r, CIG.r, CIG.paper, 8).rotateX(Math.PI / 2).translate(0, 0, CIG.filter + CIG.paper / 2),
  ember: new THREE.CylinderGeometry(CIG.r * 0.95, CIG.r * 0.8, 0.008, 8).rotateX(Math.PI / 2).translate(0, 0, CIG.filter + CIG.paper + 0.004),
  tan: new THREE.MeshLambertMaterial({ color: '#c98a48' }), white: new THREE.MeshLambertMaterial({ color: '#f4efe4' }), glow: new THREE.MeshBasicMaterial({ color: '#ff6a1f' }),
};
/** A snowball: its radius, in the hand bone's units. */
export const SNOW = { r: 0.085 };
const snow = { ball: new THREE.SphereGeometry(SNOW.r, 10, 8), white: new THREE.MeshBasicMaterial({ color: '#ffffff' }) };
for (const o of [...Object.values(cig), ...Object.values(snow)]) o.userData.shared = true;

export function cigarette(): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(cig.filter, cig.tan), new THREE.Mesh(cig.paper, cig.white), new THREE.Mesh(cig.ember, cig.glow));
  return g;
}
export const snowball = (): THREE.Mesh => new THREE.Mesh(snow.ball, snow.white);

/**
 * The tobacco heater with a stick in it, and the pod vape: both held like a cigarette, the mouth end at the origin, the body along +z.
 * Shaped after the real things: the heater a slim rounded holder with a cap ring and a light on its side, the stick's filter showing;
 * the vape a flat rounded pod with a tapered mouthpiece, a window onto the liquid and a light at its end.
 */
const bar = (w: number, h: number, r: number, len: number, z0: number) => new THREE.ExtrudeGeometry(rounded(w, h, r), { depth: len, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, z0);
const kit = {
  stick: new THREE.CylinderGeometry(CIG.r * 0.95, CIG.r * 0.95, 0.016, 10).rotateX(Math.PI / 2).translate(0, 0, 0.008),
  holder: bar(0.015, 0.012, 0.0055, 0.082, 0.026),
  cap: bar(0.0152, 0.0122, 0.0056, 0.012, 0.014),
  led: new THREE.CircleGeometry(0.0013, 8).translate(0, 0, 0).rotateX(-Math.PI / 2).translate(0, 0.0062, 0.052),
  mouth: bar(0.014, 0.0065, 0.003, 0.016, 0),
  pen: bar(0.021, 0.012, 0.005, 0.07, 0.016),
  window: new THREE.BoxGeometry(0.011, 0.0124, 0.026).translate(0, 0, 0.04),
  white: new THREE.MeshLambertMaterial({ color: '#f1efea' }), dark: new THREE.MeshLambertMaterial({ color: '#17191e' }),
  holderCol: new THREE.MeshLambertMaterial({ color: '#cfd3d8' }), capCol: new THREE.MeshLambertMaterial({ color: '#7f858d' }),
  gun: new THREE.MeshLambertMaterial({ color: '#3b414d' }), liquid: new THREE.MeshLambertMaterial({ color: '#e0577f', transparent: true, opacity: 0.75 }),
  blue: new THREE.MeshBasicMaterial({ color: '#7fd4ff' }),
};
for (const o of Object.values(kit)) o.userData.shared = true;
const lights = new Map<string, THREE.MeshBasicMaterial>();
const lightOf = (c: string) => { let m = lights.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c }); m.userData.shared = true; lights.set(c, m); } return m; };
/**
 * What is held between the fingers while smoking. Only a cigarette has a glowing tip (its last mesh); the devices have a light (basic material).
 * `level`: the upgraded design of a device.
 */
export function smokable(kind: 'cig' | 'stick' | 'vape', level = 0): THREE.Group {
  if (kind === 'cig') return cigarette();
  const g = new THREE.Group();
  const k = skinOf(level), body = k && paint(k.body, k.shine), trim = k && paint(k.trim, k.shine), light = k ? lightOf(k.light) : kit.blue;
  if (kind === 'stick') g.add(new THREE.Mesh(kit.stick, kit.white), new THREE.Mesh(kit.cap, trim ?? kit.capCol), new THREE.Mesh(kit.holder, body ?? kit.holderCol), new THREE.Mesh(kit.led, light));
  else { const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.0015).translate(0, 0, 0.0865), light); g.add(new THREE.Mesh(kit.mouth, trim ?? kit.dark), new THREE.Mesh(kit.pen, body ?? kit.gun), new THREE.Mesh(kit.window, kit.liquid), led); }
  return g;
}

/**
 * A pack of cigarettes, upright: its front faces +z, the top (+y) with the flip lid on a hinge at the back, open. Filters show in the
 * opening; `take` hides one, the one in the player's fingers now. A made-up pack: white with a red band, no brand.
 */
export const PACK = { w: 0.054, h: 0.086, d: 0.022 };
export function cigPack(level = 0): THREE.Group {
  const g = new THREE.Group(), m = (c: string) => new THREE.MeshLambertMaterial({ color: c }), k = skinOf(level);
  const base = k?.body ?? '#f3f1ec', stripe = k?.trim ?? '#c4252f';
  const { w, h, d } = PACK, lidH = 0.022;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - lidH, d).translate(0, (h - lidH) / 2, 0), m(base));
  const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.0006, 0.02, d + 0.0006).translate(0, h - lidH - 0.016, 0), m(stripe));
  const label = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.018, 0.0008).translate(0, 0.03, d / 2 + 0.0004), m(k ? base : '#2b2f38'));
  if (k) { const o = ornament(level, 0.016); o.position.set(0, 0.03, d / 2 + 0.0012); g.add(o); }
  // The lid, open: hinged at the back of the top, tipped back.
  const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, h - lidH, -d / 2);
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(w, lidH, d).translate(0, lidH / 2, d / 2), m(stripe)));
  lid.rotation.x = -1.9;
  // Filters in the opening: two rows of tan ends.
  const filters = new THREE.Group(); filters.name = 'filters';
  const f = new THREE.CylinderGeometry(CIG.r, CIG.r, 0.014, 8);
  for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(f, m('#c98a48')); c.position.set(-w / 2 + 0.0065 + i * 0.0068, h - lidH + 0.004 + (i === 3 ? 0.006 : 0), (i % 2 ? -0.004 : 0.004)); c.name = i === 3 ? 'next' : ''; filters.add(c); }
  g.add(body, band, label, lid, filters);
  return g;
}

/** Lighters, the match and their flame, in metres: the flame comes out of the top (+y). Made per use, so the lid and flame can move. */
export function lighterMesh(kind: 'matches' | 'lighter' | 'lighter-clip' | 'lighter-petrol', level = 0): THREE.Group {
  const k = kind === 'matches' ? undefined : skinOf(level);
  const g = new THREE.Group(), m = (c: string, metal = false) => new THREE.MeshLambertMaterial({ color: c, ...(metal ? { emissive: '#222' } : {}) });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.026, 6).translate(0, 0.013, 0), new THREE.MeshBasicMaterial({ color: k?.flame ?? '#ffb23f', transparent: true, opacity: 0.9 }));
  flame.name = 'flame'; flame.visible = false;
  if (kind === 'matches') {
    // One match, held by its end: a thin stick with a red head.
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.045, 0.0025).translate(0, 0.0225, 0), m('#e5c88f'));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 4).translate(0, 0.046, 0), m('#b3202a')); head.name = 'head';
    flame.position.y = 0.046; g.add(stick, head, flame);
  } else if (kind === 'lighter-petrol') {
    // A metal box with a lid on a hinge at the side: the lid flips open, the wheel strikes.
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.013).translate(0, 0.018, 0), m(k?.body ?? '#b9bcc2', true));
    const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0.019, 0.036, 0);
    lid.add(new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.013).translate(-0.019, 0.009, 0), m(k?.trim ?? '#c9ccd2', true)));
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.011).translate(-0.006, 0.042, 0), m('#8d9096', true));
    flame.position.set(-0.006, 0.046, 0); g.add(body, lid, chimney, flame);
  } else {
    // A plastic lighter: the body, the metal top with its wheel. The refillable one is rounder and wider.
    const clip = kind === 'lighter-clip', col = k?.body ?? (clip ? '#d23a2a' : '#2f6fc0');
    const body = new THREE.Mesh(clip ? new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8).scale(1, 1, 0.55).translate(0, 0.03, 0) : new THREE.BoxGeometry(0.022, 0.06, 0.011).translate(0, 0.03, 0), m(col));
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.01, 0.01).translate(0, 0.065, 0), m(k?.trim ?? '#b0b3b8', true));
    flame.position.y = 0.07; g.add(body, top, flame);
  }
  if (k) { const petrol = kind === 'lighter-petrol', o = ornament(level, petrol ? 0.012 : 0.009); o.position.set(0, petrol ? 0.018 : 0.03, kind === 'lighter' ? 0.0062 : 0.0072); g.add(o); }
  return g;
}

/** Phone size in metres: long side along x (its top at +x), thickness along y with the screen on +y, width along z. */
export const PHONE = { long: 0.152, wide: 0.072, thick: 0.0085 };

function rounded(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** What is on the screen: a feed of an app in the bar's colours, drawn once. Portrait, top of the picture at the phone's top. */
function screenTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 272;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 272); grad.addColorStop(0, '#1d2333'); grad.addColorStop(1, '#141824'); g.fillStyle = grad; g.fillRect(0, 0, 128, 272);
  const box = (x: number, y: number, w: number, h: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  // Status bar and the island at the top.
  box(48, 6, 32, 9, 4.5, '#000'); g.fillStyle = '#e8ecf5'; g.fillRect(10, 8, 16, 4); g.fillRect(104, 8, 14, 4);
  // A header with a picture and a name.
  box(10, 24, 18, 18, 9, '#e0a93b'); box(34, 28, 50, 5, 2.5, '#e8ecf5'); box(34, 36, 32, 4, 2, '#7d869c');
  // Posts: a photo and a couple of lines under it.
  box(10, 50, 108, 76, 8, '#2f5f86'); box(10, 50, 108, 76, 8, 'rgba(242,138,184,0.35)'); box(22, 92, 40, 22, 4, 'rgba(255,255,255,0.18)');
  box(10, 134, 90, 5, 2.5, '#d6dbe7'); box(10, 143, 62, 5, 2.5, '#7d869c');
  box(10, 158, 108, 62, 8, '#3f7d5a'); box(70, 170, 36, 36, 18, 'rgba(255,255,255,0.15)');
  box(10, 228, 76, 5, 2.5, '#d6dbe7');
  // The tab bar and the home line.
  g.fillStyle = 'rgba(10,12,18,0.9)'; g.fillRect(0, 244, 128, 28);
  for (let i = 0; i < 4; i++) box(16 + i * 28, 250, 12, 10, 3, i === 0 ? '#b3123d' : '#5f677a');
  box(44, 265, 40, 3, 1.5, '#e8ecf5');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Shape geometry lies in x and y; this turns it to lie in x and z, facing +y, with its texture standing upright along the phone's length. */
function flat(geo: THREE.BufferGeometry, w: number, h: number): THREE.BufferGeometry {
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / h, 0.5 + p.getX(i) / w);
  uv.needsUpdate = true;
  return geo;
}

let ph: Record<string, THREE.BufferGeometry | THREE.Material> | null = null;
function phoneParts() {
  if (ph) return ph;
  const { long, wide, thick } = PHONE, bevel = 0.0016;
  const body = new THREE.ExtrudeGeometry(rounded(long - bevel * 2, wide - bevel * 2, 0.0095), { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5 });
  body.rotateX(-Math.PI / 2); body.center();
  const glassW = long - 0.006, glassH = wide - 0.006;
  const screen = flat(new THREE.ShapeGeometry(rounded(glassW, glassH, 0.0078), 5), glassW, glassH).translate(0, thick / 2 + 0.0003, 0);
  const bump = new THREE.ExtrudeGeometry(rounded(0.034, 0.03, 0.007), { depth: 0.0018, bevelEnabled: false, curveSegments: 4 });
  bump.rotateX(Math.PI / 2).translate(long / 2 - 0.024, -thick / 2, -wide / 2 + 0.022);
  const lens = new THREE.CircleGeometry(0.0055, 12).rotateX(Math.PI / 2);
  const lenses = [[-0.007, -0.007], [0.007, 0.007]].map(([x, z]) => lens.clone().translate(long / 2 - 0.024 + x, -thick / 2 - 0.0019, -wide / 2 + 0.022 + z));
  lens.dispose();
  ph = {
    body, screen, bump, lens0: lenses[0], lens1: lenses[1],
    frame: new THREE.MeshLambertMaterial({ color: '#2a2c33' }), back: new THREE.MeshLambertMaterial({ color: '#3b3f4a' }),
    lit: new THREE.MeshBasicMaterial({ map: screenTexture() }), glassBlack: new THREE.MeshBasicMaterial({ color: '#07080b' }),
  };
  for (const o of Object.values(ph)) o.userData.shared = true;
  return ph;
}

/** The hero's phone: a rounded body with a thin frame, a lit screen with an app on it, and a camera on the back. */
export function phoneMesh(): THREE.Group {
  const p = phoneParts(), g = new THREE.Group(), m = (geo: unknown, mat: unknown) => new THREE.Mesh(geo as THREE.BufferGeometry, mat as THREE.Material);
  g.add(m(p.body, p.frame), m(p.screen, p.lit), m(p.bump, p.back), m(p.lens0, p.glassBlack), m(p.lens1, p.glassBlack));
  return g;
}

/** A handheld microphone: a slim handle with a round grille on top, in metres, standing along +y with its middle at the origin. */
export const MIC = { handle: 0.15, r: 0.016, head: 0.024 };
export function micMesh(): THREE.Group {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.5, metalness: 0.4 }), grille = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.7 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(MIC.r * 0.85, MIC.r, MIC.handle, 12), body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(MIC.head, 14, 10), grille); head.position.y = MIC.handle / 2 + MIC.head * 0.6;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(MIC.r * 1.25, MIC.r * 1.25, 0.008, 12), body); ring.position.y = MIC.handle / 2;
  g.add(handle, head, ring);
  return g;
}
