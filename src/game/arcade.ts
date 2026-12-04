import { pinball } from './pinball';

/** Small games for the machines in the games room. Most screens are 240 x 300. */
export interface Input { x: number; y: number; pointer: number | null; press: boolean; left: boolean; right: boolean }
export interface Machine { title: string; help: string; goal: number; score: number; over: boolean; /** Size of its own picture. */ w: number; h: number; /** What was just heard; the screen plays it and clears it. */ sound: 'bump' | 'hit' | 'kick' | null; update: (dt: number, i: Input) => void; draw: (c: CanvasRenderingContext2D) => void }
export const W = 240, H = 300;
const bg = (c: CanvasRenderingContext2D, a: string) => { c.fillStyle = a; c.fillRect(0, 0, W, H); };
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

export function catcher(): Machine {
  let x = W / 2, next = 0, miss = 0, t = 0, list: { x: number; y: number; vx: number; vy: number; bad: boolean; spin: number }[] = [];
  return {
    title: 'Вишнепад', help: 'Ведіть кошик мишкою чи пальцем. Ловіть вишні, обминайте шишки', goal: 20, score: 0, over: false, w: W, h: H, sound: null,
    update(dt, i) {
      t += dt; x = i.pointer !== null ? i.pointer : Math.max(22, Math.min(W - 22, x + i.x * 260 * dt));
      if ((next -= dt) < 0) { next = Math.max(0.28, 0.75 - t * 0.015); list.push({ x: 16 + Math.random() * (W - 32), y: -10, vx: (Math.random() - 0.5) * 60, vy: 85 + t * 4, bad: Math.random() < 0.18, spin: Math.random() * 20 }); }
      list = list.filter((c) => {
        c.vy += 300 * dt; // gravity
        c.y += c.vy * dt;
        c.x += c.vx * dt;
        c.spin += 180 * dt;
        // wind effect
        c.vx += (Math.sin(t * 0.7 + c.x * 0.01) * 25 - c.vx * 0.3) * dt;
        // bounce off walls
        if (c.x < 8) { c.x = 8; c.vx = Math.abs(c.vx) * 0.6; }
        if (c.x > W - 8) { c.x = W - 8; c.vx = -Math.abs(c.vx) * 0.6; }
        // catch detection (basket is trapezoid shaped)
        const inBasket = c.y > H - 36 && c.y < H - 14 && Math.abs(c.x - x) < (27 + (c.y - (H - 36)) * 0.3);
        if (inBasket) { if (c.bad) miss++; else this.score++; this.sound = c.bad ? 'kick' : 'hit'; return false; }
        if (c.y > H + 10) { if (!c.bad) miss++; return false; }
        return true;
      });
      if (miss >= 3) this.over = true;
    },
    draw(c) {
      bg(c, '#1a2d3f');
      // gradient background for depth
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1a2d3f');
      g.addColorStop(1, '#0f1e2a');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      
      for (const k of list) {
        if (k.bad) {
          // pinecone with rotation
          c.save();
          c.translate(k.x, k.y);
          c.rotate(k.spin * Math.PI / 180);
          c.fillStyle = '#8b6f47';
          c.beginPath();
          c.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2);
          c.fill();
          // pinecone scales
          for (let j = 0; j < 6; j++) {
            c.fillStyle = '#a0855f';
            c.beginPath();
            c.arc(Math.cos(j * Math.PI / 3) * 5, Math.sin(j * Math.PI / 3) * 5, 3, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
        } else {
          // cherry with highlight
          c.save();
          c.translate(k.x, k.y);
          c.rotate(k.spin * Math.PI / 180);
          // main cherry
          c.fillStyle = '#e0274f';
          c.beginPath();
          c.arc(-3, 0, 5, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#c41942';
          c.beginPath();
          c.arc(-3, 0, 5, 0, Math.PI * 2);
          c.fill();
          // second cherry
          c.fillStyle = '#e0274f';
          c.beginPath();
          c.arc(3, 0, 5, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#c41942';
          c.beginPath();
          c.arc(3, 0, 5, 0, Math.PI * 2);
          c.fill();
          // stem
          c.strokeStyle = '#5a7a4a';
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(0, -5);
          c.lineTo(0, -12);
          c.stroke();
          // highlight
          c.fillStyle = 'rgba(255, 200, 200, 0.6)';
          c.beginPath();
          c.arc(-4, -3, 2, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }
      // basket (trapezoid)
      c.fillStyle = '#d4a574';
      c.beginPath();
      c.moveTo(x - 26, H - 32);
      c.lineTo(x + 26, H - 32);
      c.lineTo(x + 16, H - 12);
      c.lineTo(x - 16, H - 12);
      c.fill();
      // basket weave pattern
      c.strokeStyle = '#b8905a';
      c.lineWidth = 1;
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.moveTo(x - 26 + j * 13, H - 32);
        c.lineTo(x - 20 + j * 10, H - 12);
        c.stroke();
      }
      // basket handle
      c.strokeStyle = '#b8905a';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, H - 32, 24, Math.PI, 0, false);
      c.stroke();
      // lives
      for (let i = 0; i < 3 - miss; i++) dot(c, W - 14 - i * 16, 14, 5, '#e0274f');
    },
  };
}
export function snake(): Machine {
  const N = 15, S = 16; let body = [[7, 8], [6, 8], [5, 8]], dir = [1, 0], want = dir, wait = 0, food = [11, 8], foodTime = 0;
  return {
    title: 'Змійка', help: 'Стрілки або проведіть пальцем. 12 вишень до призу', goal: 12, score: 0, over: false, w: W, h: H, sound: null,
    update(dt, i) {
      if (i.x && !dir[0]) want = [Math.sign(i.x), 0]; else if (i.y && !dir[1]) want = [0, Math.sign(i.y)];
      if ((wait -= dt) > 0) return;
      wait = Math.max(0.08, 0.16 - this.score * 0.004); dir = want;
      const h = [body[0][0] + dir[0], body[0][1] + dir[1]], at = (p: number[]) => (b: number[]) => b[0] === p[0] && b[1] === p[1];
      if (h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= N || body.slice(0, -1).some(at(h))) { this.over = true; return; }
      body.unshift(h);
      foodTime += dt;
      if (at(h)(food)) { this.score++; this.sound = 'hit'; do food = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; while (body.some(at(food))); foodTime = 0; } else body.pop();
    },
    draw(c) {
      bg(c, '#0a1f1a');
      // gradient background
      const g = c.createLinearGradient(0, 30, 0, 30 + N * S);
      g.addColorStop(0, '#0f2b24');
      g.addColorStop(1, '#051410');
      c.fillStyle = g;
      c.fillRect(0, 30, W, N * S);
      // grid lines for depth
      c.strokeStyle = 'rgba(122, 194, 106, 0.1)';
      c.lineWidth = 0.5;
      for (let j = 0; j <= N; j++) {
        c.beginPath();
        c.moveTo(0, 30 + j * S);
        c.lineTo(W, 30 + j * S);
        c.stroke();
      }
      // snake body with gradient effect
      body.forEach(([x, y], i) => {
        const isHead = i === 0;
        c.fillStyle = isHead ? '#c9ec8a' : '#7ac26a';
        c.fillRect(x * S + 2, 30 + y * S + 2, S - 4, S - 4);
        // shadow for depth
        c.fillStyle = isHead ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.2)';
        c.fillRect(x * S + 2, 30 + y * S + S - 4, S - 4, 2);
        // highlight on head
        if (isHead) {
          c.fillStyle = 'rgba(255, 255, 255, 0.4)';
          c.fillRect(x * S + 2, 30 + y * S + 2, S - 4, 2);
        }
      });
      // food (pulsing cherry)
      const pulse = 0.5 + Math.sin(foodTime * 6) * 0.5;
      c.fillStyle = '#e0274f';
      c.beginPath();
      c.arc(food[0] * S + 8, 38 + food[1] * S, 5 + pulse * 2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c41942';
      c.beginPath();
      c.arc(food[0] * S + 8, 38 + food[1] * S, 5 + pulse * 2, 0, Math.PI * 2);
      c.fill();
      // stem
      c.strokeStyle = '#5a7a4a';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(food[0] * S + 8, 38 + food[1] * S - 5);
      c.lineTo(food[0] * S + 8, 38 + food[1] * S - 9);
      c.stroke();
    },
  };
}
export const MACHINES = { catch: catcher, snake, pinball };
