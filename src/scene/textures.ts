import * as THREE from 'three';
import { BAR_NAME, type Ad } from '../game/content';
import { seededRandom } from '../models/look';

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Painted lettering. */
export const sign = (text: string, color: string) => canvas(1024, 192, (c) => {
  c.clearRect(0, 0, 1024, 192);
  let size = 128;
  do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 940 && (size -= 4) > 20);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color; c.fillText(text, 512, 102);
});

/** A speech bubble with one frame of a sound wave. */
export const voiceBubble = (frame: number) => canvas(128, 128, (c) => {
  c.fillStyle = '#2f9e4f'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(10, 12, 108, 78, 30); c.stroke(); c.fill();
  c.beginPath(); c.moveTo(50, 88); c.lineTo(64, 112); c.lineTo(78, 88); c.stroke(); c.fill();
  c.fillStyle = '#fff';
  [[18, 38, 26, 14], [34, 20, 44, 28], [24, 46, 16, 36]][frame].forEach((h, i) => { c.beginPath(); c.roundRect(31 + i * 18, 51 - h / 2, 11, h, 5); c.fill(); });
});

/** Nickname, aura and, while somebody speaks, a sound wave. */
/** Whether the owner's microphone and speakers are on. */
export interface Av { mic: boolean; ear: boolean }
export const nameTag = (name: string, aura: number, talks: boolean, admin = false, av: Av = { mic: true, ear: true }, vip = false) => canvas(512, 96, (c) => {
  c.font = '800 38px Nunito, sans-serif';
  const a = aura ? `★ ${aura}` : '', nw = c.measureText(name).width, aw = a ? c.measureText(a).width + 18 : 0, vw = talks ? 30 : 0, dw = admin ? 40 : 0, gw = vip ? 42 : 0, iw = (av.mic ? 0 : 40) + (av.ear ? 0 : 40), w = Math.min(508, nw + aw + vw + dw + gw + iw + 44);
  let x = 256 - w / 2 + 22;
  c.fillStyle = 'rgba(28,20,18,0.78)'; c.beginPath(); c.roundRect(256 - w / 2, 16, w, 64, 32); c.fill();
  c.textAlign = 'left'; c.fillStyle = '#fff';
  if (talks) { c.fillStyle = '#5ee38a'; for (let i = 0; i < 3; i++) { const h = [10, 20, 14][i]; c.beginPath(); c.roundRect(x + i * 8, 48 - h / 2, 4, h, 2); c.fill(); } c.fillStyle = '#fff'; x += vw; }
  if (admin) { c.fillStyle = '#6fe3ff'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 14, 33); c.lineTo(x + 26, 48); c.lineTo(x + 14, 64); c.lineTo(x + 2, 48); c.closePath(); c.fill(); c.stroke(); x += dw; }
  if (vip) {
    // A gold gem: a flat top, a pointed bottom, and the facets that catch the light.
    const gem = (pts: number[][], fill: string) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(x + px, py) : c.moveTo(x + px, py))); c.closePath(); c.fill(); };
    gem([[7, 33], [25, 33], [32, 43], [16, 64], [0, 43]], '#f2b630'); gem([[7, 33], [16, 33], [12, 43], [0, 43]], '#ffe28a'); gem([[16, 33], [25, 33], [32, 43], [20, 43]], '#ffd05a'); gem([[12, 43], [20, 43], [16, 64]], '#c98a12');
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 7, 33); c.lineTo(x + 25, 33); c.lineTo(x + 32, 43); c.lineTo(x + 16, 64); c.lineTo(x, 43); c.closePath(); c.stroke(); x += gw;
  }
  c.fillStyle = '#fff'; c.fillText(name, x, 61); c.fillStyle = '#ffd66b'; c.fillText(a, x + nw + 18, 61);
  // A crossed-out microphone and speaker after the name: this player cannot be heard, or cannot hear.
  let ix = x + nw + aw + 12;
  const off = (draw: () => void) => { c.save(); c.strokeStyle = '#ff9a9a'; c.fillStyle = '#ff9a9a'; c.lineWidth = 4; c.lineCap = 'round'; draw(); c.strokeStyle = '#ff4d4d'; c.lineWidth = 5; c.beginPath(); c.moveTo(ix + 2, 62); c.lineTo(ix + 26, 34); c.stroke(); c.restore(); ix += 40; };
  if (!av.mic) off(() => { c.beginPath(); c.roundRect(ix + 8, 30, 12, 20, 6); c.fill(); c.beginPath(); c.arc(ix + 14, 46, 11, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke(); });
  if (!av.ear) off(() => { c.beginPath(); c.moveTo(ix + 2, 42); c.lineTo(ix + 9, 42); c.lineTo(ix + 18, 33); c.lineTo(ix + 18, 63); c.lineTo(ix + 9, 54); c.lineTo(ix + 2, 54); c.closePath(); c.fill(); });
});

/** What the door promises: text and icon (a 24-grid stroke path). The rules are in the entry dialog and on the board inside. */
const SLOGANS: [string, string][] = [
  ['Можна з улюбленцями', 'M7 9.5a1.2 1.700 0 1 0 .01 0M10.500 5.500a1.200 1.700 0 1 0 .01 0M14.500 5.500a1.200 1.700 0 1 0 .01 0M18 9.500a1.200 1.700 0 1 0 .01 0M12.500 12c-2.500 0-4.500 2.600-4.500 4.700S10 19 12.500 19s4.500-.2 4.500-2.300S15 12 12.500 12z'],
  ['Тут усі свої', 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
  ['Співай, як удома', 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4'],
  ['Нові друзі щовечора', 'M5 5h14l-7 8zM12 13v6M8 20h8'],
];
/** Lettering on the glass of the front door. */
export const doorSign = () => {
  const logo = new Image(), t = canvas(704, 1024, (c) => paintDoor(c, null));
  // The bar's own lettering arrives a moment later; the door is painted again with it.
  logo.onload = () => { const el = t.image as HTMLCanvasElement, c = el.getContext('2d')!; c.clearRect(0, 0, el.width, el.height); paintDoor(c, logo); t.needsUpdate = true; };
  logo.src = '/logo-barboss.webp';
  return t;
};
const paintDoor = (c: CanvasRenderingContext2D, logo: HTMLImageElement | null) => {
  const line = (t: string, y: number, size: number, color: string) => { do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(t).width > 620 && (size -= 2) > 20); c.fillStyle = color; c.fillText(t, 352, y); };
  c.textAlign = 'center'; c.textBaseline = 'middle';
  line('24/7', 140, 210, '#ffd98a');
  if (logo) c.drawImage(logo, 352 - 240, 318 - 84.5, 480, 169); else line(BAR_NAME, 312, 120, '#fff7ea');
  c.fillStyle = '#ffd98a'; c.fillRect(60, 404, 584, 5);
  // One size for all slogans: the longest decides.
  let size = 50; do c.font = `900 ${size}px Nunito, sans-serif`; while (SLOGANS.some(([t]) => c.measureText(t).width > 490) && (size -= 2) > 22);
  SLOGANS.forEach(([t, icon], i) => {
    const y = 490 + i * 108;
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(106, y, 42, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(106 - 24, y - 24); c.scale(2, 2); c.strokeStyle = '#3a1d12'; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(new Path2D(icon)); c.restore();
    c.fillStyle = '#fff7ea'; c.textAlign = 'left'; c.fillText(t, 172, y + 2);
  });
  c.fillStyle = '#b3123d'; c.beginPath(); c.arc(352, 936, 44, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#fff7ea'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#fff7ea'; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('18+', 352, 938);
};

function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number): number {
  do c.font = `900 ${size}px Nunito, sans-serif`; while (Math.max(...text.split(' ').map((w) => c.measureText(w).width)) > max && (size -= 4) > 16);
  const lines = [''];
  for (const w of text.split(' ')) { if (lines.at(-1) && c.measureText(`${lines.at(-1)} ${w}`).width > max) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); }
  lines.forEach((l, i) => c.fillText(l, x, y + i * size * 1.08));
  return lines.length * size * 1.08;
}

const host = (url?: string | null) => { try { return url?.startsWith('https://') ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch { return ''; } };

export function adTexture(ad: Ad, aspect: number): THREE.CanvasTexture {
  const w = 768, h = Math.round(w / aspect);
  return canvas(w, h, (c) => {
    c.fillStyle = ad.color ?? '#b3123d'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 6; c.strokeRect(28, 28, w - 56, h - 56);
    c.fillStyle = '#fff7ea'; c.textBaseline = 'top';
    const used = fitText(c, ad.title, 68, 72, w - 136, aspect > 1 ? 76 : 88);
    c.globalAlpha = 0.88; fitText(c, ad.subtitle, 68, 100 + used, w - 136, 42); c.globalAlpha = 1;
    const link = host(ad.link_url);
    if (link) { c.font = '800 34px Nunito, sans-serif'; c.textBaseline = 'bottom'; c.fillStyle = '#ffd98a'; c.fillText(`↗ ${link}`, 68, h - 50); }
  });
}

/** An advertiser's picture, cropped to fill the frame, with the title and the link on a dark strip below. */
export function adPicture(img: HTMLImageElement, ad: Ad, aspect: number): THREE.CanvasTexture {
  const w = 768, h = Math.round(w / aspect), k = Math.max(w / img.width, h / img.height), link = host(ad.link_url);
  const t = canvas(w, h, (c) => {
    c.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k);
    const strip = link ? 112 : 70;
    c.fillStyle = 'rgba(20,12,8,0.62)'; c.fillRect(0, h - strip, w, strip);
    c.fillStyle = '#fff7ea'; c.textBaseline = 'top'; c.font = '900 40px Nunito, sans-serif'; c.fillText(ad.title.length > 34 ? `${ad.title.slice(0, 33)}…` : ad.title, 24, h - strip + 14);
    if (link) { c.font = '800 30px Nunito, sans-serif'; c.fillStyle = '#ffd98a'; c.fillText(`↗ ${link}`, 24, h - 52); }
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Oak floor boards, 2 m per repeat. */
export const planks = () => canvas(512, 512, (c) => {
  const r = seededRandom(12);
  for (let y = 0; y < 10; y++) for (let x = -1; x < 2; x++) {
    const l = 0.93 + r() * 0.13;
    c.fillStyle = `rgb(${[142, 98, 64].map((v) => Math.round(v * l)).join(',')})`;
    c.fillRect(x * 256 + (y % 2) * 128, y * 51.2, 254.5, 50);
    c.fillStyle = 'rgba(70,40,20,0.35)'; c.fillRect(0, y * 51.2 + 50, 512, 1.6);
  }
});

/** Soft dark spot under people; replaces a moving shadow for each of them. */
export const blob = () => canvas(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(30,16,10,0.42)'); g.addColorStop(1, 'rgba(30,16,10,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});

/** Thick glowing letters for a wall: a soft halo, dark sides and a bright face. `h` is the height of the capitals. */
export function letters(text: string, h: number): THREE.Group {
  const W = 1400, H = 420, g = new THREE.Group();
  const face = (color: string, halo = false) => canvas(W, H, (c) => {
    c.font = '900 250px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (halo) { c.shadowColor = '#ffb545'; c.shadowBlur = 60; }
    c.fillStyle = color; c.fillText(text, W / 2, H / 2);
  });
  const k = h / 178, plane = new THREE.PlaneGeometry(W * k, H * k), deep = face('#8a3a16');
  const layer = (map: THREE.Texture, z: number) => { const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: z ? 0.4 : 0.01, depthWrite: z > 0 })); m.position.z = z; g.add(m); };
  layer(face('#b04a1a', true), 0);
  for (let i = 1; i <= 6; i++) layer(deep, i * h * 0.022);
  layer(face('#ffe0a0'), h * 0.155);
  return g;
}

/** The neon sign of the bar: the full "BarBoss" script, or the small yellow "BB" for the door. `w` is the width in metres. */
const NEON = { name: { src: '/logo-barboss.webp', ratio: 352 / 1000 }, mono: { src: '/logo-bb.webp', ratio: 396 / 593 } } as const;
export function neonSign(kind: keyof typeof NEON, w: number): THREE.Mesh {
  const { src, ratio } = NEON[kind], map = new THREE.TextureLoader().load(src);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * ratio), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 2; return m;
}

/** What somebody just said aloud: a small caption that wraps to two lines. */
export const caption = (text: string) => canvas(512, 128, (c) => {
  c.font = '700 30px Nunito, sans-serif';
  const words = text.split(' '), lines: string[] = [''];
  for (const w of words) { const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w; if (c.measureText(next).width > 440 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = next; }
  const shown = lines.slice(0, 2); if (lines.length > 2) shown[1] = `${shown[1].slice(0, -1)}…`;
  const w = Math.min(500, Math.max(...shown.map((l) => c.measureText(l).width)) + 36), h = shown.length * 38 + 22, y = 6;
  c.fillStyle = 'rgba(255,255,255,0.94)'; c.beginPath(); c.roundRect(256 - w / 2, y, w, h, 20); c.fill();
  c.fillStyle = '#26262a'; c.textAlign = 'center'; shown.forEach((l, i) => c.fillText(l, 256, y + 36 + i * 38));
});
