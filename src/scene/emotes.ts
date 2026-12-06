import * as THREE from 'three';
import type { Pose } from '../models/Animator';

/**
 * The feelings a player can show from the wheel: pose, label, seconds. Each shows a small low-poly picture above the head while it lasts,
 * so it reads from across the room and for players who cannot make out the gesture; the others in the hall see it too, because the pose travels.
 */
export const EMOTES: readonly [Pose, string, number][] = [
  ['wave', 'Помахати', 2.5], ['cheer', 'Радіти', 3], ['clap', 'Аплодувати', 3], ['laugh', 'Сміятися', 3],
  ['think', 'Задуматися', 4], ['shrug', 'Знизати плечима', 2.5], ['sad', 'Сумувати', 4], ['facepalm', 'Фейспалм', 3],
];

type Draw = (g: CanvasRenderingContext2D) => void;
const INK = '#2a2420', PAPER = '#fbf6ee';
/** A closed polygon from points on a 128 x 128 canvas. */
const poly = (g: CanvasRenderingContext2D, pts: number[], fill: string, stroke = INK, width = 4) => {
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath();
  g.fillStyle = fill; g.fill(); if (stroke) { g.lineWidth = width; g.lineJoin = 'round'; g.strokeStyle = stroke; g.stroke(); }
};
/** A circle cut into `n` flat sides: the low-poly look of the rest of the game. */
const facet = (x: number, y: number, r: number, n = 8, turn = Math.PI / 8) => Array.from({ length: n }, (_, i) => [x + Math.cos(turn + (i / n) * Math.PI * 2) * r, y + Math.sin(turn + (i / n) * Math.PI * 2) * r]).flat();
/** The badge most pictures sit in: a pale hexagon with a little tail pointing down at the head. */
const badge: Draw = (g) => { poly(g, [64, 122, 52, 104, 76, 104], PAPER); poly(g, facet(64, 58, 50, 6, Math.PI / 6), PAPER); };
/** A light shade on the upper left of a facet, so a flat shape reads as cut. */
const shine = (g: CanvasRenderingContext2D, pts: number[]) => poly(g, pts, 'rgba(255,255,255,0.35)', '');

const ICONS: Partial<Record<Pose, Draw>> = {
  // A thought: a faceted cloud with three dots, two small puffs leading down to the head.
  think: (g) => {
    // Outline every puff first, then fill them all, so the cloud has one clean edge and no seams inside.
    const puffs = [[40, 56, 24], [64, 42, 28], [88, 56, 24], [64, 66, 26]].map(([x, y, r]) => facet(x, y, r, 8));
    for (const p of puffs) poly(g, p, PAPER, INK, 8);
    for (const p of puffs) poly(g, p, PAPER, '');
    poly(g, facet(58, 98, 9, 6), PAPER); poly(g, facet(48, 114, 5, 6), PAPER);
    for (const x of [46, 64, 82]) poly(g, facet(x, 56, 6, 6), INK, '');
  },
  // A raised open hand.
  wave: (g) => { badge(g); poly(g, [44, 92, 42, 60, 50, 56, 52, 30, 60, 30, 61, 54, 64, 26, 72, 26, 72, 54, 78, 30, 86, 32, 82, 62, 92, 52, 98, 58, 84, 84, 74, 92], '#f2c19a'); },
  // A five-pointed star.
  cheer: (g) => { badge(g); const pts = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 15 : 36, a = -Math.PI / 2 + (i * Math.PI) / 5; return [64 + Math.cos(a) * r, 60 + Math.sin(a) * r]; }).flat(); poly(g, pts, '#f5c242'); shine(g, [64, 24, 70, 48, 56, 50]); },
  // Sparks of a clap: short rays around a small burst.
  clap: (g) => {
    badge(g); poly(g, facet(64, 58, 12, 6), '#f08a3c');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); poly(g, [64 + c * 20 - s * 3, 58 + s * 20 + c * 3, 64 + c * 34, 58 + s * 34, 64 + c * 20 + s * 3, 58 + s * 20 - c * 3], '#f08a3c', INK, 3); }
  },
  // A laughing face: eyes shut tight, a wide open mouth.
  laugh: (g) => {
    badge(g); poly(g, facet(64, 58, 32, 8), '#f5c242');
    g.lineWidth = 4; g.strokeStyle = INK; g.lineCap = 'round';
    for (const x of [52, 76]) { g.beginPath(); g.moveTo(x - 7, 52); g.lineTo(x, 46); g.lineTo(x + 7, 52); g.stroke(); }
    poly(g, [46, 62, 82, 62, 74, 78, 54, 78], '#8a2c2c');
  },
  // A question mark: not knowing.
  shrug: (g) => { badge(g); g.fillStyle = '#3b6fb6'; g.font = 'bold 68px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 62); },
  // A tear.
  sad: (g) => { badge(g); poly(g, [64, 26, 82, 58, 80, 74, 70, 84, 58, 84, 48, 74, 46, 58], '#5aa0e6'); shine(g, [64, 34, 70, 56, 58, 58]); },
  // Embarrassed: a drop of sweat and three dots.
  facepalm: (g) => { badge(g); poly(g, [80, 28, 92, 48, 90, 58, 82, 62, 74, 58, 72, 48], '#7cc4ee'); for (const x of [40, 56, 72]) poly(g, facet(x, 76, 5, 6), INK, ''); },
};

const cache = new Map<Pose, THREE.SpriteMaterial>();
/** The picture for a pose, or null for a pose that has none. Made once and shared by everybody. */
export function emoteMaterial(pose: Pose): THREE.SpriteMaterial | null {
  const draw = ICONS[pose];
  if (!draw) return null;
  let m = cache.get(pose);
  if (!m) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    if (g) draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    cache.set(pose, (m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })));
  }
  return m;
}

/** The player asked their system for less motion: the picture appears without popping or bobbing. */
export const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
