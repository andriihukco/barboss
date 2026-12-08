import * as THREE from 'three';

/**
 * Knitted and printed designs on clothes: snowflakes, small fir trees, dots, candles and the like. They are drawn once on one canvas
 * (a 4 x 4 atlas of 128 px tiles, no files), and the people's shared material lays them over the vertex colours. A vertex picks its
 * design with two attributes: `wearUv`, where it sits in the repeating design, and `wearMotif`, which tile (0 for none, the tile's
 * number plus one, plus 100 for a design that does not repeat upwards: a band across the chest). The design's own colours stay; the
 * cloth under it takes the player's colour, so a red jumper with white snowflakes turns into a green one with white snowflakes.
 */
export const MOTIF = { snow: 0, trees: 1, dots: 2, candles: 3, zigzag: 4, hearts: 5, stars: 6, stripes: 7, argyle: 8, deer: 9, check: 10, rib: 11, quilt: 12 } as const;
export type Motif = keyof typeof MOTIF;
/** The value of the `wearMotif` attribute: 0 for plain cloth. */
export const motifCode = (m: Motif | undefined, band = false): number => (m === undefined ? 0 : MOTIF[m] + 1 + (band ? 100 : 0));

const T = 128, WHITE = '#f6f3ea', CREAM = '#fff4d6', GOLD = '#f4c63d', GREEN = '#2f7a3f', RED = '#c8102e';
type Pen = CanvasRenderingContext2D;
const star = (g: Pen, x: number, y: number, r: number, points = 5, inner = 0.45) => {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / points, k = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.closePath(); g.fill();
};
const flake = (g: Pen, x: number, y: number, r: number) => {
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineWidth = r * 0.2;
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    g.moveTo(0, -r * 0.55); g.lineTo(r * 0.28, -r * 0.8); g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.28, -r * 0.8); g.stroke();
  }
  g.restore();
};
const heart = (g: Pen, x: number, y: number, r: number) => {
  g.beginPath(); g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.1, x, y - r * 0.35);
  g.bezierCurveTo(x + r * 0.6, y - r * 1.1, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); g.fill();
};
/** A row of small triangles pointing up or down: the knitted edge of a band. */
const teeth = (g: Pen, y: number, h: number, up: boolean, n = 8) => {
  g.beginPath();
  for (let i = 0; i < n; i++) { const x = (i * T) / n, w = T / n; g.moveTo(x, y); g.lineTo(x + w / 2, up ? y - h : y + h); g.lineTo(x + w, y); }
  g.fill();
};

/** Each tile is drawn in a 128 px square; anything it leaves transparent shows the cloth. Edges repeat left to right (and top to bottom for all-over designs). */
const DRAW: Record<Motif, (g: Pen) => void> = {
  snow: (g) => { g.strokeStyle = WHITE; flake(g, 32, 34, 20); flake(g, 96, 98, 20); g.fillStyle = WHITE; for (const [x, y] of [[96, 30], [30, 96], [64, 64]]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); } },
  trees: (g) => {
    g.fillStyle = WHITE; g.fillRect(0, 6, T, 6); g.fillRect(0, T - 12, T, 6); teeth(g, 12, 7, false, 10); teeth(g, T - 12, 7, true, 10);
    for (const x of [32, 96]) {
      g.fillStyle = '#6b4a2b'; g.fillRect(x - 4, 92, 8, 12);
      g.fillStyle = GREEN; for (const [y, w] of [[92, 30], [74, 24], [56, 17]]) { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y - 24); g.lineTo(x + w, y); g.closePath(); g.fill(); }
      g.fillStyle = GOLD; star(g, x, 32, 8);
      g.fillStyle = WHITE; for (const [dx, dy] of [[-10, 84], [9, 70], [-5, 60]]) { g.beginPath(); g.arc(x + dx, dy, 2.6, 0, 7); g.fill(); }
    }
    g.fillStyle = WHITE; for (const [x, y] of [[64, 40], [64, 80], [4, 60], [124, 60]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  },
  dots: (g) => { g.fillStyle = WHITE; for (const [x, y] of [[32, 32], [96, 96], [96, -32], [-32, 96], [32, 160], [160, 32]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); } },
  candles: (g) => {
    g.fillStyle = GOLD; teeth(g, 8, 8, false, 8); teeth(g, T - 8, 8, true, 8); g.fillRect(0, 0, T, 8); g.fillRect(0, T - 8, T, 8);
    for (const x of [34, 94]) {
      g.fillStyle = CREAM; g.fillRect(x - 8, 58, 16, 46);
      g.fillStyle = '#e6d3a8'; g.fillRect(x + 3, 58, 5, 46);
      g.fillStyle = '#ffb22e'; g.beginPath(); g.moveTo(x, 30); g.quadraticCurveTo(x + 10, 46, x, 54); g.quadraticCurveTo(x - 10, 46, x, 30); g.fill();
      g.fillStyle = '#fff2a8'; g.beginPath(); g.ellipse(x, 47, 3.5, 6, 0, 0, 7); g.fill();
      g.fillStyle = GREEN; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 13, 104, 11, 5, s * 0.4, 0, 7); g.fill(); }
      g.fillStyle = RED; g.beginPath(); g.arc(x, 106, 4.5, 0, 7); g.fill();
    }
  },
  zigzag: (g) => {
    g.fillStyle = WHITE; g.fillRect(0, 16, T, 8); g.fillRect(0, T - 24, T, 8);
    g.beginPath(); for (let i = 0; i <= 4; i++) { const x = i * 32; g.lineTo(x, 44); g.lineTo(x + 16, 84); } g.lineTo(T, 44); g.lineTo(T, 56); for (let i = 4; i >= 0; i--) { const x = i * 32; g.lineTo(x + 16, 96); g.lineTo(x, 56); } g.closePath();
    g.fill(); g.fillStyle = GOLD; for (const x of [16, 48, 80, 112]) { g.beginPath(); g.arc(x, 50, 4, 0, 7); g.fill(); }
  },
  hearts: (g) => { g.fillStyle = '#f28ab8'; heart(g, 32, 34, 15); heart(g, 96, 98, 15); g.fillStyle = WHITE; heart(g, 96, 34, 7); heart(g, 32, 98, 7); },
  stars: (g) => { g.fillStyle = GOLD; star(g, 32, 36, 16); star(g, 96, 100, 16); g.fillStyle = WHITE; star(g, 96, 34, 6, 4, 0.4); star(g, 32, 98, 6, 4, 0.4); },
  stripes: (g) => { g.fillStyle = WHITE; g.fillRect(0, 0, T, 40); g.fillRect(0, 64, T, 40); g.fillStyle = 'rgba(20,24,40,0.08)'; for (let x = 0; x < T; x += 16) g.fillRect(x, 0, 2, T); },
  argyle: (g) => {
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(64, 0); g.lineTo(128, 64); g.lineTo(64, 128); g.lineTo(0, 64); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(T, T); g.moveTo(T, 0); g.lineTo(0, T); g.stroke();
  },
  deer: (g) => {
    g.fillStyle = WHITE; g.fillRect(0, 8, T, 6); g.fillRect(0, T - 14, T, 6);
    for (const [x, s] of [[34, 1], [96, -1]] as const) {
      g.save(); g.translate(x, 70); g.scale(s, 1);
      g.fillRect(-18, -8, 30, 14); g.fillRect(-16, 4, 5, 22); g.fillRect(4, 4, 5, 22); g.fillRect(8, -22, 7, 18); g.fillRect(8, -26, 14, 8);
      g.lineWidth = 3; g.strokeStyle = WHITE; g.beginPath(); g.moveTo(11, -24); g.lineTo(6, -40); g.moveTo(8, -34); g.lineTo(0, -38); g.moveTo(14, -24); g.lineTo(20, -40); g.moveTo(18, -34); g.lineTo(26, -36); g.stroke();
      g.restore();
    }
    g.fillStyle = WHITE; for (const [x, y] of [[64, 34], [64, 96], [8, 40], [120, 100]]) star(g, x, y, 5, 4, 0.4);
  },
  check: (g) => { g.fillStyle = 'rgba(10,12,18,0.42)'; g.fillRect(0, 0, 64, T); g.fillRect(0, 0, T, 64); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(28, 0, 6, T); g.fillRect(0, 92, T, 6); },
  rib: (g) => { g.fillStyle = 'rgba(0,0,0,0.14)'; for (let x = 0; x < T; x += 16) g.fillRect(x, 0, 6, T); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = 8; x < T; x += 16) g.fillRect(x, 0, 3, T); },
  quilt: (g) => { g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(T, T); g.moveTo(T, 0); g.lineTo(0, T); g.moveTo(-64, 64); g.lineTo(64, -64); g.moveTo(64, 192); g.lineTo(192, 64); g.stroke(); },
};

let atlas: THREE.Texture | null = null;
/** The 512 px atlas, drawn the first time a dressed person is drawn. */
function wearAtlas(): THREE.Texture {
  if (atlas) return atlas;
  const c = document.createElement('canvas'); c.width = c.height = T * 4;
  const g = c.getContext('2d')!;
  for (const [m, i] of Object.entries(MOTIF)) {
    const col = i % 4, row = Math.floor(i / 4);
    g.save(); g.translate(col * T, (3 - row) * T); g.beginPath(); g.rect(0, 0, T, T); g.clip(); DRAW[m as Motif](g); g.restore();
  }
  atlas = new THREE.CanvasTexture(c); atlas.colorSpace = THREE.SRGBColorSpace; atlas.premultiplyAlpha = true; atlas.anisotropy = 4;
  return atlas;
}

/** Teaches a vertex-coloured Lambert or standard material to draw the designs; meshes without the two attributes stay plain. */
export function wearDesigns<M extends THREE.MeshLambertMaterial | THREE.MeshStandardMaterial>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.wearAtlas = { value: wearAtlas() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 wearUv;\nattribute float wearMotif;\nvarying vec2 vWearUv;\nflat varying float vWearMotif;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWearUv = wearUv; vWearMotif = wearMotif;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D wearAtlas;\nvarying vec2 vWearUv;\nflat varying float vWearMotif;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vWearMotif > 0.5) {
        float code = floor(vWearMotif + 0.5), band = step(100.0, code), tile = code - band * 100.0 - 1.0;
        if (band < 0.5 || (vWearUv.y >= 0.0 && vWearUv.y <= 1.0)) {
          vec2 cell = vec2(mod(tile, 4.0), floor(tile / 4.0)), f = fract(vWearUv);
          vec2 st = (cell + 0.004 + f * 0.992) * 0.25;
          vec4 t = textureGrad(wearAtlas, st, dFdx(vWearUv) * 0.248, dFdy(vWearUv) * 0.248);
          diffuseColor.rgb = diffuseColor.rgb * (1.0 - t.a) + t.rgb * diffuse;
        }
      }`);
  };
  m.customProgramCacheKey = () => 'wear-designs';
  return m;
}
