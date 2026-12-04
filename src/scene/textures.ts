import * as THREE from 'three';
import { BAR_NAME, RULES, type Ad } from '../game/content';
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

/** Neon pink-blue glowing sign texture. */
export const neonSign = (text: string) => canvas(1024, 256, (c) => {
  c.clearRect(0, 0, 1024, 256);
  c.font = '900 140px Nunito, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  
  // Glow effect with blur
  c.shadowColor = '#ff1493';
  c.shadowBlur = 40;
  c.shadowOffsetX = 0;
  c.shadowOffsetY = 0;
  c.fillStyle = '#ff1493'; // Hot pink
  c.fillText(text, 512, 128);
  
  // Blue glow secondary
  c.shadowColor = '#00bfff';
  c.shadowBlur = 20;
  c.fillStyle = '#00bfff'; // Deep sky blue
  c.globalAlpha = 0.6;
  c.fillText(text, 512, 128);
  c.globalAlpha = 1;
});

/** Nickname, aura and, while somebody speaks, a sound wave. */
export const nameTag = (name: string, aura: number, talks: boolean, admin = false) => canvas(512, 96, (c) => {
  c.font = '800 38px Nunito, sans-serif';
  const a = aura ? `★ ${aura}` : '', nw = c.measureText(name).width, aw = a ? c.measureText(a).width + 18 : 0, vw = talks ? 52 : 0, dw = admin ? 40 : 0, w = Math.min(508, nw + aw + vw + dw + 44);
  let x = 256 - w / 2 + 22;
  c.fillStyle = talks ? 'rgba(34,112,58,0.95)' : 'rgba(28,20,18,0.78)'; c.beginPath(); c.roundRect(256 - w / 2, 16, w, 64, 32); c.fill();
  c.textAlign = 'left'; c.fillStyle = '#fff';
  if (talks) { for (let i = 0; i < 4; i++) { const h = [14, 30, 22, 12][i]; c.fillRect(x + i * 9, 48 - h / 2, 5, h); } x += vw; }
  if (admin) { c.fillStyle = '#6fe3ff'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 14, 33); c.lineTo(x + 26, 48); c.lineTo(x + 14, 64); c.lineTo(x + 2, 48); c.closePath(); c.fill(); c.stroke(); x += dw; }
  c.fillStyle = '#fff'; c.fillText(name, x, 61); c.fillStyle = '#ffd66b'; c.fillText(a, x + nw + 18, 61);
});

/** Lettering on the glass of the front door. */
export const doorSign = () => canvas(704, 1024, (c) => {
  const line = (t: string, y: number, size: number, color: string) => { do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(t).width > 620 && (size -= 2) > 20); c.fillStyle = color; c.fillText(t, 352, y); };
  c.textAlign = 'center'; c.textBaseline = 'middle';
  line('24/7', 130, 210, '#ffd98a'); line('Бар працює цілодобово', 262, 50, '#fff7ea'); line(BAR_NAME, 368, 120, '#fff7ea');
  c.fillStyle = '#ffd98a'; c.fillRect(60, 452, 584, 5);
  line('Правила закладу', 506, 58, '#ffd98a');
  // An age badge, then each rule with its icon in a round plate.
  c.fillStyle = '#b3123d'; c.beginPath(); c.arc(112, 626, 44, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#fff7ea'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#fff7ea'; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('18+', 112, 628);
  c.textAlign = 'left'; c.font = '900 44px Nunito, sans-serif'; c.fillText('Лише для дорослих', 180, 628);
  RULES.forEach(([t, , icon], i) => {
    const y = 730 + i * 100;
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(112, y, 38, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(112 - 21, y - 21); c.scale(1.75, 1.75); c.strokeStyle = '#3a1d12'; c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(new Path2D(icon)); c.restore();
    c.fillStyle = '#fff7ea'; c.textAlign = 'left'; let size = 44; do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(t).width > 480 && (size -= 2) > 22); c.fillText(t, 180, y + 2);
  });
});

function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number): number {
  do c.font = `900 ${size}px Nunito, sans-serif`; while (Math.max(...text.split(' ').map((w) => c.measureText(w).width)) > max && (size -= 4) > 16);
  const lines = [''];
  for (const w of text.split(' ')) { if (lines.at(-1) && c.measureText(`${lines.at(-1)} ${w}`).width > max) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); }
  lines.forEach((l, i) => c.fillText(l, x, y + i * size * 1.08));
  return lines.length * size * 1.08;
}

export function adTexture(ad: Ad, aspect: number): THREE.CanvasTexture {
  const w = 768, h = Math.round(w / aspect);
  return canvas(w, h, (c) => {
    c.fillStyle = ad.color ?? '#b3123d'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 6; c.strokeRect(28, 28, w - 56, h - 56);
    c.fillStyle = '#fff7ea'; c.textBaseline = 'top';
    const used = fitText(c, ad.title, 68, 72, w - 136, aspect > 1 ? 76 : 88);
    c.globalAlpha = 0.88; fitText(c, ad.subtitle, 68, 100 + used, w - 136, 42); c.globalAlpha = 1;
  });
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
