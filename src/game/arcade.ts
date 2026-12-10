import { pinball } from './pinball';

/** Small games for the machines in the games room. Each screen has two fixed shapes, so the prize is as hard to win on a phone as on a desk: upright (240 x 400) and lying (400 x 300). */
export interface Input { x: number; y: number; pointer: number | null; press: boolean; left: boolean; right: boolean }
export interface Machine { title: string; help: string; goal: number; score: number; over: boolean; /** Size of its own picture. */ w: number; h: number; /** What was just heard; the screen plays it and clears it. */ sound: 'bump' | 'hit' | 'kick' | null; update: (dt: number, i: Input) => void; draw: (c: CanvasRenderingContext2D) => void }
/** Which of the two fixed shapes the screen has. */
export type Shape = 'tall' | 'wide';
export const SHAPES: Record<Shape, [w: number, h: number]> = { tall: [240, 400], wide: [400, 300] };
/** The low-poly palette of the machines: two tones per surface, light from the top left. */
const P = { ink: '#14101f', night: '#1b2a4a', night2: '#22355c', cherry: '#e0274f', cherryDark: '#9c1238', cherryLight: '#ff7a98', leaf: '#6ca34f', gold: '#ffd166', wood: '#c98a4b', wood2: '#a2692f', cream: '#fff4e0', moss: '#2e6b4a', moss2: '#285e41', lime: '#c9ec8a', lime2: '#7ac26a' };
type Pt = [number, number];
const poly = (c: CanvasRenderingContext2D, pts: Pt[], fill: string, edge?: string) => {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = 1; c.stroke(); }
};
/** A regular polygon with `n` corners: the low-poly round. */
const gem = (c: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, a: number, light: string, dark: string) => {
  const ring = (k: number): Pt => [x + Math.cos(a + (k * Math.PI * 2) / n) * r, y + Math.sin(a + (k * Math.PI * 2) / n) * r];
  for (let k = 0; k < n; k++) poly(c, [[x, y], ring(k), ring(k + 1)], k < n / 2 ? light : dark);
};
/** A rectangle with cut corners. */
const chamfer = (x: number, y: number, w: number, h: number, k: number): Pt[] => [[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]];
const cherry = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0) => {
  c.strokeStyle = P.leaf; c.lineWidth = Math.max(1.5, r * 0.3); c.beginPath(); c.moveTo(x, y - r * 0.6); c.lineTo(x + r * 0.5, y - r * 2); c.stroke();
  poly(c, [[x + r * 0.5, y - r * 2], [x + r * 1.5, y - r * 1.7], [x + r * 0.9, y - r * 1.1]], P.leaf);
  gem(c, x, y, r, 6, a, P.cherry, P.cherryDark);
  poly(c, [[x - r * 0.55, y - r * 0.2], [x - r * 0.2, y - r * 0.6], [x - r * 0.05, y - r * 0.25]], P.cherryLight);
};
/** Flat bands and a few big triangles instead of a soft gradient. */
const backdrop = (c: CanvasRenderingContext2D, w: number, h: number, a: string, b: string) => {
  c.fillStyle = a; c.fillRect(0, 0, w, h);
  const bands = 5;
  for (let k = 0; k < bands; k++) poly(c, [[0, (h / bands) * k + 20], [w, (h / bands) * k - 20], [w, (h / bands) * (k + 1) - 20], [0, (h / bands) * (k + 1) + 20]], k % 2 ? a : b);
};

export function catcher(shape: Shape = 'tall'): Machine {
  const [W, H] = SHAPES[shape];
  let x = W / 2, next = 0, miss = 0, t = 0, list: { x: number; y: number; vx: number; vy: number; bad: boolean; spin: number }[] = [];
  return {
    title: 'Вишнепад', help: 'Ведіть кошик мишкою чи пальцем. Ловіть вишні, обминайте шишки', goal: 20, score: 0, over: false, w: W, h: H, sound: null,
    update(dt, i) {
      t += dt; x = i.pointer !== null ? i.pointer : Math.max(30, Math.min(W - 30, x + i.x * 260 * dt));
      // The same time between fruit in both shapes: a wide screen has more room, not more fruit.
      if ((next -= dt) < 0) { next = Math.max(0.28, 0.75 - t * 0.015); list.push({ x: 16 + Math.random() * (W - 32), y: -10, vx: (Math.random() - 0.5) * 60, vy: 85 + t * 4, bad: Math.random() < 0.18, spin: Math.random() * 20 }); }
      list = list.filter((c) => {
        c.vy += 300 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.spin += 180 * dt;
        c.vx += (Math.sin(t * 0.7 + c.x * 0.01) * 25 - c.vx * 0.3) * dt;
        if (c.x < 8) { c.x = 8; c.vx = Math.abs(c.vx) * 0.6; }
        if (c.x > W - 8) { c.x = W - 8; c.vx = -Math.abs(c.vx) * 0.6; }
        const inBasket = c.y > H - 40 && c.y < H - 14 && Math.abs(c.x - x) < (27 + (c.y - (H - 40)) * 0.3);
        if (inBasket) { if (c.bad) miss++; else this.score++; this.sound = c.bad ? 'kick' : 'hit'; return false; }
        if (c.y > H + 10) { if (!c.bad) miss++; return false; }
        return true;
      });
      if (miss >= 3) this.over = true;
    },
    draw(c) {
      backdrop(c, W, H, P.night, P.night2);
      // The ground: one dark facet strip.
      poly(c, [[0, H - 10], [W * 0.4, H - 16], [W, H - 8], [W, H], [0, H]], '#0f1a30');
      for (const k of list) {
        c.save(); c.translate(k.x, k.y); c.rotate((k.spin * Math.PI) / 180);
        if (k.bad) {
          poly(c, [[0, -11], [8, -3], [6, 9], [0, 12], [-6, 9], [-8, -3]], '#8b6f47', '#5a4630');
          poly(c, [[0, -11], [8, -3], [0, 0]], '#b89868'); poly(c, [[-8, -3], [0, 0], [-6, 9]], '#6e5536'); poly(c, [[0, 0], [6, 9], [0, 12]], '#6e5536');
        } else { cherry(c, -3, 2, 5); cherry(c, 4, 3, 5, 0.5); }
        c.restore();
      }
      // Basket: a faceted bowl with a rim and a handle.
      poly(c, [[x - 28, H - 40], [x + 28, H - 40], [x + 18, H - 14], [x - 18, H - 14]], P.wood, P.wood2);
      poly(c, [[x - 28, H - 40], [x, H - 40], [x - 4, H - 14], [x - 18, H - 14]], '#dba15f');
      poly(c, [[x - 31, H - 44], [x + 31, H - 44], [x + 28, H - 38], [x - 28, H - 38]], P.wood2);
      c.strokeStyle = P.wood2; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 24, H - 44); c.lineTo(x - 14, H - 62); c.lineTo(x + 14, H - 62); c.lineTo(x + 24, H - 44); c.stroke();
      // Lives: three cut gems, the lost ones dark.
      for (let i = 0; i < 3; i++) gem(c, W - 16 - i * 18, 16, 6, 4, 0, i < 3 - miss ? P.cherry : '#2b3a5c', i < 3 - miss ? P.cherryDark : '#222f4d');
    },
  };
}

export function snake(shape: Shape = 'tall'): Machine {
  const [W, H] = SHAPES[shape], S = 16, cols = Math.floor(W / S), rows = Math.floor((H - 8) / S), ox = (W - cols * S) / 2, oy = (H - rows * S) / 2;
  const mx = Math.floor(cols / 2), my = Math.floor(rows / 2);
  let body = [[mx, my], [mx - 1, my], [mx - 2, my]], dir = [1, 0], want = dir, wait = 0, food = [mx + 4, my], foodTime = 0;
  return {
    title: 'Змійка', help: 'Стрілки або проведіть пальцем. 12 вишень до призу', goal: 12, score: 0, over: false, w: W, h: H, sound: null,
    update(dt, i) {
      if (i.x && !dir[0]) want = [Math.sign(i.x), 0]; else if (i.y && !dir[1]) want = [0, Math.sign(i.y)];
      foodTime += dt;
      if ((wait -= dt) > 0) return;
      wait = Math.max(0.08, 0.16 - this.score * 0.004); dir = want;
      const h = [body[0][0] + dir[0], body[0][1] + dir[1]], at = (p: number[]) => (b: number[]) => b[0] === p[0] && b[1] === p[1];
      if (h[0] < 0 || h[1] < 0 || h[0] >= cols || h[1] >= rows || body.slice(0, -1).some(at(h))) { this.over = true; return; }
      body.unshift(h);
      if (at(h)(food)) { this.score++; this.sound = 'hit'; do food = [Math.floor(Math.random() * cols), Math.floor(Math.random() * rows)]; while (body.some(at(food))); foodTime = 0; } else body.pop();
    },
    draw(c) {
      c.fillStyle = '#0b1a14'; c.fillRect(0, 0, W, H);
      // The board: a chequer of two flat greens inside a cut frame.
      poly(c, chamfer(ox - 4, oy - 4, cols * S + 8, rows * S + 8, 8), '#163a2a');
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { c.fillStyle = (x + y) % 2 ? P.moss : P.moss2; c.fillRect(ox + x * S, oy + y * S, S, S); }
      body.forEach(([x, y], i) => {
        const px = ox + x * S, py = oy + y * S, head = i === 0;
        poly(c, chamfer(px + 1, py + 1, S - 2, S - 2, 4), head ? P.lime : P.lime2);
        poly(c, [[px + 5, py + 1], [px + S - 5, py + 1], [px + S - 1, py + 5], [px + 1, py + 5]], head ? '#e6f7bd' : '#98d885');
        if (head) for (const k of [-1, 1]) { c.fillStyle = P.ink; c.fillRect(px + S / 2 + dir[0] * 2 - dir[1] * 3 * k - 1.5, py + S / 2 + dir[1] * 2 + dir[0] * 3 * k - 1.5, 3, 3); }
      });
      cherry(c, ox + food[0] * S + S / 2, oy + food[1] * S + S / 2 + 3, 5.5 + Math.sin(foodTime * 6) * 0.8);
    },
  };
}
export const MACHINES: Record<'catch' | 'snake' | 'pinball', (shape?: Shape) => Machine> = { catch: catcher, snake, pinball };
