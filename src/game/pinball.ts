import type { Input, Machine } from './arcade';

/** A real pinball table seen from above, 100 wide and 170 long. The ball rolls towards the player all the time. */
export const PW = 100, PH = 170;
const BALL = 2.6, G = 105, STEP = 1 / 480, MIRROR = 92, TOP = 250;
type Seg = [x1: number, y1: number, x2: number, y2: number];
const dome: Seg[] = Array.from({ length: 22 }, (_, i) => { const p = (k: number) => { const a = Math.PI * (1 + k / 22); return [50 + 48 * Math.cos(a), 50 + 48 * Math.sin(a)]; }; return [...p(i), ...p(i + 1)] as unknown as Seg; });
const both = (s: Seg): Seg[] => [s, [MIRROR - s[0], s[1], MIRROR - s[2], s[3]]];
/** Rails that never move. */
export const RAILS: Seg[] = [...dome, [2, 50, 2, 172], [98, 50, 98, 172], [90, 52, 90, 172], ...both([10, 117, 10, 136]), ...both([10, 136, 27, 147]), [34, 21, 34, 29], [46, 19, 46, 29], [58, 21, 58, 29]];
/** Rubber triangles that kick the ball away; the long side is the live one. */
export const SLINGS: Seg[] = both([17.5, 112, 27, 133]);
const SLING_BACK: Seg[] = [...both([17.5, 112, 17.5, 128]), ...both([17.5, 128, 27, 133])];
export const BUMPERS: [number, number, number][] = [[32, 50, 6.2], [60, 50, 6.2], [46, 68, 6.2]];
export const TARGETS: Seg[] = [[4.5, 76, 4.5, 82], [4.5, 84, 4.5, 90], [4.5, 92, 4.5, 98]];
export const LANES: [number, number, string][] = [[28, 25, 'Б'], [40, 25, 'А'], [52, 25, 'Р']];
const GATE: Seg = [90, 52, 97.5, 37], PIVOT: [number, number][] = [[27, 148], [65, 148]], LEN = 15.5, REST = 0.5, UP = -0.52;

const line = (c: CanvasRenderingContext2D, s: Seg, w: number, color: string) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); };
/** A round thing cut into `n` flat triangles: light on the upper half, dark on the lower. */
const facet = (c: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, light: string, dark: string) => {
  const at = (k: number): [number, number] => [x + Math.cos(Math.PI / n + (k * Math.PI * 2) / n) * r, y + Math.sin(Math.PI / n + (k * Math.PI * 2) / n) * r];
  for (let k = 0; k < n; k++) { const a = at(k), b = at(k + 1); c.fillStyle = a[1] + b[1] < 2 * y + 0.01 ? light : dark; c.beginPath(); c.moveTo(x, y); c.lineTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.closePath(); c.fill(); }
};
const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, f: string | CanvasGradient) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };

export function pinball(): Machine {
  let x = 94, y = 160, vx = 0, vy = 0, lane = true, pull = 0, held = false, balls = 3, saver = 0, mult = 1, t = 0, idle = 0, saved = false, note = '', noteIn = 0;
  const flip = [REST, REST], spin = [0, 0], lit = BUMPERS.map(() => 0), kicked = SLINGS.map(() => 0), down = TARGETS.map(() => false), letters = LANES.map(() => false);
  const say = (s: string) => { note = s; noteIn = 1.8; };
  const reset = () => { x = 94; y = 160; vx = vy = 0; lane = true; pull = 0; held = false; };
  /** Pushes the ball off a point on a surface that may itself be moving. @returns the speed of the hit, or 0. */
  const touch = (px: number, py: number, r: number, bounce: number, sx = 0, sy = 0): number => {
    const dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
    if (d >= BALL + r || d === 0) return 0;
    const ux = dx / d, uy = dy / d, u = (vx - sx) * ux + (vy - sy) * uy;
    x = px + ux * (BALL + r); y = py + uy * (BALL + r);
    if (u >= 0) return 0.001;
    vx -= (1 + bounce) * u * ux; vy -= (1 + bounce) * u * uy;
    return -u;
  };
  const wall = (s: Seg, bounce: number, r = 0.5): number => {
    const ax = s[2] - s[0], ay = s[3] - s[1], k = Math.max(0, Math.min(1, ((x - s[0]) * ax + (y - s[1]) * ay) / (ax * ax + ay * ay)));
    return touch(s[0] + ax * k, s[1] + ay * k, r, bounce);
  };
  const m: Machine = {
    title: 'Пінбол', help: 'Лапки: ← → або торкніться лівої чи правої половини екрана. Пружина: пробіл або торкніться і відпустіть', goal: 30000, score: 0, over: false, w: PW, h: PH, sound: null,
    update(dt: number, i: Input) {
      t += dt; saver -= dt; noteIn -= dt;
      const add = (n: number) => { m.score += n * mult; };
      const press = i.press || (lane && (i.left || i.right));
      if (lane && Math.abs(vy) < 3 && y > 150) {
        idle += dt;
        // Nobody at the plunger: the machine serves the ball itself.
        if (press && idle < 20) { pull = Math.min(1, pull + dt * 0.9); held = true; } else if (held || idle >= 20) { idle = 0; vy = -(188 + pull * 60); pull = 0; held = false; m.sound = 'kick'; if (!saved) saver = 9; saved = true; }
      }
      const n = Math.ceil(dt / STEP), h = dt / n;
      for (let k = 0; k < n; k++) {
        [i.left, i.right].forEach((on, s) => { const to = on && !lane ? UP : REST, d = to - flip[s], go = Math.min(Math.abs(d), (on ? 22 : 12) * h) * Math.sign(d); flip[s] += go; spin[s] = go / h; });
        vy += G * h;
        const v = Math.hypot(vx, vy);
        if (v > TOP) { vx *= TOP / v; vy *= TOP / v; }
        x += vx * h; y += vy * h;
        if (lane && y > 160) { y = 160; vy = Math.min(0, vy * -0.2); }
        for (const s of RAILS) wall(s, 0.42);
        if (lane && x < 88 && y < 60) lane = false;
        if (!lane) wall(GATE, 0.3);
        SLING_BACK.forEach((s) => wall(s, 0.4));
        SLINGS.forEach((s, j) => { const u = wall(s, 0.5); if (u > 18) { const a = j ? -1 : 1; vx += a * 92; vy -= 42; kicked[j] = 0.15; add(50); m.sound = 'kick'; } });
        BUMPERS.forEach(([bx, by, r], j) => {
          if (!touch(bx, by, r, 0.6)) return;
          const dx = x - bx, dy = y - by, d = Math.hypot(dx, dy) || 1, s = Math.max(125, Math.hypot(vx, vy));
          vx = (dx / d) * s; vy = (dy / d) * s; lit[j] = 0.2; add(100); m.sound = 'bump';
        });
        TARGETS.forEach((s, j) => { if (!down[j] && wall(s, 0.5, 1) > 4) { down[j] = true; add(500); m.sound = 'hit'; } });
        if (down.every(Boolean)) { down.fill(false); add(2000); say(`Усі мішені! +${2000 * mult}`); }
        LANES.forEach(([lx, ly], j) => { if (!letters[j] && Math.abs(x - lx) < 5.5 && Math.abs(y - ly) < 2) { letters[j] = true; add(200); m.sound = 'hit'; } });
        if (letters.every(Boolean)) { letters.fill(false); mult = Math.min(3, mult + 1); say(`Очки ×${mult}`); }
        PIVOT.forEach(([px, py], s) => {
          const dir = s ? -1 : 1, ax = Math.cos(flip[s]) * dir, ay = Math.sin(flip[s]), q = Math.max(0, Math.min(LEN, (x - px) * ax + (y - py) * ay)), w = spin[s] * dir;
          // The surface moves with the flipper: the further from the pivot, the faster.
          touch(px + ax * q, py + ay * q, 2.1 - q * 0.05, 0.32, -w * ay * q, w * ax * q);
        });
      }
      // A ball that lies still somewhere gets a nudge.
      if (!lane && Math.hypot(vx, vy) < 1.5 && !i.left && !i.right) { vx += (Math.random() - 0.5) * 24; vy -= 12; }
      if (y > PH + 4) {
        if (saver > 0) { saver = 0; reset(); say('Куля повертається'); } else { mult = 1; saved = false; letters.fill(false); if (--balls <= 0) m.over = true; else reset(); }
      }
      for (const l of [lit, kicked]) for (let k = 0; k < l.length; k++) l[k] -= dt;
    },
    draw(c: CanvasRenderingContext2D) {
      c.lineCap = 'butt'; c.lineJoin = 'miter';
      c.fillStyle = '#1c2350'; c.fillRect(0, 0, PW, PH);
      // Flat facets in place of a soft gradient: warm at the top, deep blue below.
      [['#3a1030', [[0, 0], [PW, 0], [PW, 46], [0, 62]]], ['#27193f', [[0, 62], [PW, 46], [PW, 96], [0, 110]]], ['#141a3c', [[0, 110], [PW, 96], [PW, PH], [0, PH]]]].forEach(([f, pts]) => { c.fillStyle = f as string; c.beginPath(); (pts as number[][]).forEach(([qx, qy], k) => (k ? c.lineTo(qx, qy) : c.moveTo(qx, qy))); c.closePath(); c.fill(); });
      // Painted playfield: rays from the bumpers and a pair of cherries.
      c.save(); c.globalAlpha = 0.16; c.translate(46, 58);
      for (let k = 0; k < 18; k += 2) { c.fillStyle = k % 4 ? '#ff5d86' : '#ffc45c'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 95, (k * Math.PI) / 9, ((k + 1) * Math.PI) / 9); c.fill(); }
      c.restore();
      c.save(); c.globalAlpha = 0.5; facet(c, 40, 101, 6.5, 6, '#d3224f', '#8f0f31'); facet(c, 53, 104, 6.5, 6, '#e8466d', '#a50f37'); line(c, [41, 95, 50, 86], 1, '#6ca34f'); line(c, [53, 98, 50, 86], 1, '#6ca34f'); c.restore();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      LANES.forEach(([lx, ly, s], j) => { facet(c, lx, ly, 3.2, 6, letters[j] ? '#fff0a8' : 'rgba(255,255,255,.2)', letters[j] ? '#ffc45c' : 'rgba(255,255,255,.1)'); c.fillStyle = letters[j] ? '#5a2500' : '#fff'; c.font = '800 4px "IBM Plex Sans", sans-serif'; c.fillText(s, lx, ly + 0.3); });
      [1, 2, 3].forEach((k) => { facet(c, 34 + k * 6, 122, 2.6, 4, mult >= k ? '#a6f7c6' : 'rgba(255,255,255,.18)', mult >= k ? '#45c47c' : 'rgba(255,255,255,.08)'); c.fillStyle = mult >= k ? '#063' : '#fff'; c.font = '800 2.6px "IBM Plex Sans", sans-serif'; c.fillText(`×${k}`, 34 + k * 6, 122.2); });
      // The plunger and its spring.
      c.fillStyle = '#090d1c'; c.fillRect(90.5, 52, 7, PH - 52);
      const py = 163 + pull * 5; for (let k = 0; k < 6; k++) line(c, [92, py + 1 + k * (1.6 - pull * 0.8), 96, py + 1.8 + k * (1.6 - pull * 0.8)], 0.6, '#9aa4b8');
      c.fillStyle = '#d3224f'; c.fillRect(91.4, py - 1, 5.2, 2);
      const shade = (s: Seg) => line(c, [s[0] + 0.8, s[1] + 1.4, s[2] + 0.8, s[3] + 1.4], 1.6, 'rgba(0,0,0,.4)');
      [...RAILS, ...(lane ? [] : [GATE])].forEach(shade);
      for (const s of RAILS) { line(c, s, 1.5, '#7d879c'); line(c, [s[0] - 0.2, s[1] - 0.3, s[2] - 0.2, s[3] - 0.3], 0.5, '#f2f5fb'); }
      if (!lane) line(c, GATE, 0.8, '#ffc45c');
      SLINGS.forEach((s, j) => {
        const back = SLING_BACK[2 + j], a = kicked[j] > 0;
        c.fillStyle = a ? '#ffe27a' : '#b3123d'; c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.lineTo(back[0], back[1]); c.closePath(); c.fill(); c.strokeStyle = '#fff4e0'; c.lineWidth = 1.3; c.stroke();
      });
      TARGETS.forEach((s, j) => { if (down[j]) line(c, s, 0.7, 'rgba(255,255,255,.2)'); else { shade(s); line(c, s, 2.2, '#ffb02e'); line(c, s, 0.6, '#fff3c9'); } });
      BUMPERS.forEach(([bx, by, r], j) => {
        const on = lit[j] > 0;
        facet(c, bx + 1, by + 2, r, 8, 'rgba(0,0,0,.45)', 'rgba(0,0,0,.45)');
        if (on) facet(c, bx, by, r + 2.5, 8, 'rgba(255,226,122,.4)', 'rgba(255,226,122,.3)');
        facet(c, bx, by, r, 8, '#f4f6fb', '#aeb6c8'); facet(c, bx, by, r - 1.2, 8, on ? '#fff0a8' : '#ff7a98', on ? '#ffb02e' : '#a50f37');
        c.fillStyle = on ? '#7d0b2a' : '#fff'; c.font = '800 3.6px "IBM Plex Sans", sans-serif'; c.fillText('100', bx, by + 0.2);
      });
      PIVOT.forEach(([px, py2], s) => {
        const dir = s ? -1 : 1, ex = px + Math.cos(flip[s]) * dir * LEN, ey = py2 + Math.sin(flip[s]) * LEN;
        line(c, [px + 0.8, py2 + 1.6, ex + 0.8, ey + 1.6], 4, 'rgba(0,0,0,.4)'); line(c, [px, py2, ex, ey], 3.9, '#b3123d'); line(c, [px, py2, ex, ey], 2.6, '#fff4e0'); disc(c, px, py2, 1.1, '#7d879c');
      });
      facet(c, x + 0.8, y + 1.4, BALL, 8, 'rgba(0,0,0,.45)', 'rgba(0,0,0,.45)');
      facet(c, x, y, BALL, 8, '#f4f7fd', '#8a94aa');
      for (let k = 0; k < balls - 1; k++) facet(c, 5 + k * 5, 166, 1.9, 6, '#f4f7fd', '#8a94aa');
      if (saver > 0 && !lane) { c.fillStyle = Math.sin(t * 10) > 0 ? '#7af0a8' : '#2d7a50'; c.font = '800 3px "IBM Plex Sans", sans-serif'; c.fillText('ЗАХИСТ КУЛІ', 46, 162); }
      if (noteIn > 0) { c.fillStyle = '#ffe27a'; c.font = '800 6px "IBM Plex Sans", sans-serif'; c.fillText(note, 46, 86); }
      if (lane && vy === 0 && !held && Math.sin(t * 5) > -0.3) { c.fillStyle = '#fff'; c.font = '700 3.6px "IBM Plex Sans", sans-serif'; c.fillText('Тримайте й відпустіть', 46, 86); }
    },
  };
  return m;
}
