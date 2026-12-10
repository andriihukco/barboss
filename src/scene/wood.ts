import * as THREE from 'three';
import { seededRandom } from '../models/look';
import { planks } from './textures';

/** One repeat is 2 m by 2 m. */
const SIZE = 1024, ROWS = 10, ROW = SIZE / ROWS;

interface Board { x: number; y: number; w: number; tone: number; seed: number; knot: [number, number] | null }

/** The layout is drawn from one seed, so colour and height always agree about where a board and a gap are. */
function layout(): Board[] {
  const r = seededRandom(12), out: Board[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = -1; col < 2; col++) {
      const w = SIZE / 2 - 2, tone = 0.9 + r() * 0.2, seed = Math.floor(r() * 1e6), k = r() < 0.18 ? ([r() * w, ROW * (0.3 + r() * 0.4)] as [number, number]) : null;
      out.push({ x: col * (SIZE / 2) + (row % 2) * (SIZE / 4), y: row * ROW, w, tone, seed, knot: k });
    }
  }
  return out;
}

type Pass = 'colour' | 'height';
function paint(pass: Pass): HTMLCanvasElement {
  const el = document.createElement('canvas'); el.width = el.height = SIZE;
  const c = el.getContext('2d')!;
  c.fillStyle = pass === 'colour' ? '#2a170c' : '#000'; c.fillRect(0, 0, SIZE, SIZE);
  for (const b of layout()) {
    const r = seededRandom(b.seed), h = ROW - 3, base = pass === 'colour' ? [150, 104, 66].map((v) => Math.round(v * b.tone)) : null;
    // Wrap sideways: a board that runs off the right edge continues on the left, so the repeat has no seam.
    for (const dx of b.x + b.w > SIZE ? [0, -SIZE] : [0]) {
      c.save(); c.translate(dx, 0); c.beginPath(); c.rect(b.x, b.y + 1.5, b.w, h); c.clip();
      c.fillStyle = pass === 'colour' ? `rgb(${base!.join(',')})` : '#8c8c8c'; c.fillRect(b.x, b.y, b.w, ROW);
      // Grain: long, slightly wandering lines; the same lines are pressed into the height map.
      for (let i = 0; i < 46; i++) {
        const y = b.y + 2 + r() * (h - 2), a = (r() - 0.3) * 0.5, wob = 1 + r() * 2.4, ph = r() * 6.28, f = 0.012 + r() * 0.02;
        c.strokeStyle = pass === 'colour' ? `rgba(${r() < 0.7 ? '60,32,14' : '215,160,100'},${(0.05 + r() * 0.16) * (a > 0 ? 1 : 0.8)})` : `rgba(0,0,0,${0.12 + r() * 0.22})`;
        c.lineWidth = 0.6 + r() * 1.6; c.beginPath();
        for (let x = 0; x <= b.w; x += 24) c.lineTo(b.x + x, y + Math.sin(ph + x * f) * wob);
        c.stroke();
      }
      if (b.knot) {
        const [kx, ky] = b.knot;
        for (let k = 4; k > 0; k--) {
          c.fillStyle = pass === 'colour' ? `rgba(54,28,12,${0.16 * k})` : `rgba(0,0,0,${0.12 * k})`;
          c.beginPath(); c.ellipse(b.x + kx, b.y + ky, k * 6, k * 2.4, 0, 0, 7); c.fill();
        }
      }
      c.restore();
    }
  }
  return el;
}

/** A tangent-space normal map from a height picture, worked out at half size (the grooves are wide enough); `k` is how steep they are. It wraps at the edges. */
function normals(full: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const n = full.width / 2, src = document.createElement('canvas'); src.width = src.height = n;
  src.getContext('2d')!.drawImage(full, 0, 0, n, n);
  const d = src.getContext('2d')!.getImageData(0, 0, n, n).data, out = document.createElement('canvas');
  out.width = out.height = n;
  const oc = out.getContext('2d')!, img = oc.createImageData(n, n), o = img.data, H = (x: number, y: number) => d[(((y + n) % n) * n + ((x + n) % n)) * 4];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) / 255 * k, dy = (H(x, y + 1) - H(x, y - 1)) / 255 * k, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  oc.putImageData(img, 0, 0);
  return out;
}

const tex = (el: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Runs `fn` when the browser has nothing else to do (or soon after, where it has no idle time to report). */
const later = (fn: () => void): void => { if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 5000 }); else setTimeout(fn, 600); };

/**
 * Oak boards with grain, knots and gaps, and a varnish. Made once, on the high tier only.
 * It starts as the plain boards with a flat normal map, so the first picture does not wait for the grain; the grain is painted
 * in two idle slices and swapped in. Both stages use the same textures slots, so the shader does not change and nothing recompiles.
 */
export function oakFloor(): THREE.MeshStandardMaterial {
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: planks(), normalMap: flat, roughness: 0.6, metalness: 0 });
  later(() => {
    const old = m.map; m.map = tex(paint('colour'), true); old?.dispose();
    later(() => { const t = tex(normals(paint('height'), 3.2), false); m.normalMap = t; flat.dispose(); });
  });
  return m;
}
