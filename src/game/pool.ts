/**
 * Billiards: physics and the rules of eight-ball, without drawing.
 * Only + - * / and square roots are used, which give the same bits in every browser and on the server.
 * So the server sends just the shot, and everybody sees the same balls roll.
 */
export const L = 198, B = 99, R = 2.86;
const DT = 1 / 480, DRAG = 0.18, ROLL = 12, RAIL = 0.76, HIT = 0.95, MAX = 560;
/** Where a ball counts as fallen, and how wide the mouths are. */
const CORNER = 8.4, SIDE = 7.2;
export const POCKETS: [x: number, y: number, r: number][] = [[-1.2, -1.2, 6.2], [L / 2, -2.6, 5.4], [L + 1.2, -1.2, 6.2], [-1.2, B + 1.2, 6.2], [L / 2, B + 2.6, 5.4], [L + 1.2, B + 1.2, 6.2]];
/** Ends of the cushions: a ball can rattle between them. */
const JAWS: [number, number][] = [0, B].flatMap((y) => [[CORNER, y], [L / 2 - SIDE, y], [L / 2 + SIDE, y], [L - CORNER, y]] as [number, number][]).concat([0, L].flatMap((x) => [[x, CORNER], [x, B - CORNER]] as [number, number][]));

/** Number 0 is the cue ball; 1 to 7 are solid, 8 is black, 9 to 15 are striped. */
export interface Ball { n: number; x: number; y: number; vx: number; vy: number; in: boolean }
export interface Shot { dx: number; dy: number; power: number; /** Where the cue ball is put down, when it is in hand. */ x?: number; y?: number }
export type Group = 'solid' | 'stripe';
export interface PoolState { balls: Ball[]; turn: 0 | 1; /** What the first player pots; null while the table is open. */ first: Group | null; hand: boolean; broke: boolean; winner: 0 | 1 | null; note: string }

export const groupOf = (n: number): Group | null => (n === 0 || n === 8 ? null : n < 8 ? 'solid' : 'stripe');
export const mine = (s: PoolState, side: 0 | 1): Group | null => (s.first === null ? null : side === 0 ? s.first : s.first === 'solid' ? 'stripe' : 'solid');
export const left = (s: PoolState, g: Group): number => s.balls.filter((b) => !b.in && groupOf(b.n) === g).length;

export function rack(turn: 0 | 1 = 0): PoolState {
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 6, 13, 14, 7, 15], balls: Ball[] = [{ n: 0, x: L / 4, y: B / 2, vx: 0, vy: 0, in: false }];
  for (let row = 0, k = 0; row < 5; row++) for (let i = 0; i <= row; i++, k++) balls.push({ n: order[k], x: L * 0.72 + row * R * 1.74, y: B / 2 + (i - row / 2) * R * 2.01, vx: 0, vy: 0, in: false });
  return { balls, turn, first: null, hand: true, broke: false, winner: null, note: 'Розбивайте піраміду' };
}
/** The cue ball in hand may lie anywhere on the cloth that is free; behind the line before the break. */
export function canPlace(s: PoolState, x: number, y: number): boolean {
  return x >= R && x <= (s.broke ? L - R : L / 4) && y >= R && y <= B - R && s.balls.every((b) => b.n === 0 || b.in || (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > 4 * R * R);
}

export interface Trace { first: number; potted: number[]; /** For sounds: how hard balls met in the last step. */ knock: number; drop: boolean }
export const trace = (): Trace => ({ first: 0, potted: [], knock: 0, drop: false });
/** One moment of physics. @returns false when everything lies still. */
export function step(balls: Ball[], t: Trace): boolean {
  let moving = false;
  for (const b of balls) {
    if (b.in) continue;
    const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (v === 0) continue;
    const slow = v - (ROLL + DRAG * v) * DT;
    if (slow <= 0.4) { b.vx = b.vy = 0; continue; }
    moving = true;
    b.vx *= slow / v; b.vy *= slow / v; b.x += b.vx * DT; b.y += b.vy * DT;
    for (const [px, py, pr] of POCKETS) if ((b.x - px) * (b.x - px) + (b.y - py) * (b.y - py) < pr * pr) { b.in = true; break; }
    // Nothing leaves the table: what slipped past the jaws has fallen.
    if (!b.in && (b.x < -R || b.x > L + R || b.y < -R || b.y > B + R)) b.in = true;
    if (b.in) { b.vx = b.vy = 0; t.potted.push(b.n); t.drop = true; continue; }
    const alongY = b.y > CORNER && b.y < B - CORNER, alongX = (b.x > CORNER && b.x < L / 2 - SIDE) || (b.x > L / 2 + SIDE && b.x < L - CORNER);
    if (alongY) { if (b.x < R) { b.x = R; if (b.vx < 0) b.vx *= -RAIL; } else if (b.x > L - R) { b.x = L - R; if (b.vx > 0) b.vx *= -RAIL; } }
    if (alongX) { if (b.y < R) { b.y = R; if (b.vy < 0) b.vy *= -RAIL; } else if (b.y > B - R) { b.y = B - R; if (b.vy > 0) b.vy *= -RAIL; } }
    for (const [jx, jy] of JAWS) {
      const dx = b.x - jx, dy = b.y - jy, d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, u = b.vx * ux + b.vy * uy;
      b.x = jx + ux * R; b.y = jy + uy * R;
      if (u < 0) { b.vx -= (1 + RAIL) * u * ux; b.vy -= (1 + RAIL) * u * uy; }
    }
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (a.in) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (b.in || (a.vx === 0 && a.vy === 0 && b.vx === 0 && b.vy === 0)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, gap = (2 * R - d) / 2, u = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
      a.x -= ux * gap; a.y -= uy * gap; b.x += ux * gap; b.y += uy * gap;
      if (u <= 0) continue;
      if (a.n === 0 && !t.first) t.first = b.n;
      const k = (u * (1 + HIT)) / 2;
      a.vx -= k * ux; a.vy -= k * uy; b.vx += k * ux; b.vy += k * uy;
      if (u > t.knock) t.knock = u;
      moving = true;
    }
  }
  return moving;
}
/** Checks a shot that came from a browser and sets the cue ball rolling. @returns null when it is not allowed. */
export function strike(s: PoolState, shot: Shot): Ball[] | null {
  const d = Math.sqrt(shot.dx * shot.dx + shot.dy * shot.dy);
  if (s.winner !== null || !(d > 0.001) || !Number.isFinite(d) || !(shot.power >= 0.02 && shot.power <= 1)) return null;
  const balls = s.balls.map((b) => ({ ...b })), cue = balls[0];
  if (s.hand) {
    const x = shot.x ?? cue.x, y = shot.y ?? cue.y;
    if (!canPlace(s, x, y)) return null;
    cue.x = x; cue.y = y; cue.in = false;
  }
  cue.vx = (shot.dx / d) * shot.power * MAX; cue.vy = (shot.dy / d) * shot.power * MAX;
  return balls;
}
/** Plays a whole shot at once. `seconds` is how long the balls rolled. */
export function shoot(s: PoolState, shot: Shot): { state: PoolState; seconds: number } | null {
  const balls = strike(s, shot);
  if (!balls) return null;
  const t = trace();
  let n = 0;
  while (step(balls, t) && n < 480 * 25) n++;
  for (const b of balls) b.vx = b.vy = 0;
  return { state: judge(s, balls, t), seconds: n * DT };
}
export function judge(s: PoolState, balls: Ball[], t: Trace): PoolState {
  const me = s.turn, other = (1 - me) as 0 | 1, group = mine(s, me), cleared = group !== null && left(s, group) === 0;
  const scratch = t.potted.includes(0), wrong = s.broke && (group === null ? t.first === 8 : cleared ? t.first !== 8 : groupOf(t.first) !== group);
  const foul = scratch || t.first === 0 || wrong, next: PoolState = { ...s, balls, broke: true, hand: false, note: '' };
  if (scratch) { balls[0].in = false; spot(balls, balls[0], L / 4); }
  if (t.potted.includes(8)) {
    if (!s.broke) { const eight = balls.find((b) => b.n === 8)!; eight.in = false; spot(balls, eight, L * 0.72); }
    else return { ...next, winner: cleared && !foul ? me : other, note: cleared && !foul ? 'Вісімка в лузі!' : 'Вісімка впала зарано' };
  }
  const good = t.potted.filter((n) => n !== 0 && n !== 8);
  if (s.broke && s.first === null && !foul && good.length) { const g = groupOf(good[0])!; next.first = me === 0 ? g : g === 'solid' ? 'stripe' : 'solid'; }
  const own = mine(next, me), again = !foul && good.some((n) => own === null || groupOf(n) === own);
  next.turn = again ? me : other; next.hand = foul;
  next.note = scratch ? 'Биток упав у лузу' : t.first === 0 ? 'Жодної кулі не зачеплено' : wrong ? 'Спершу зачеплено чужу кулю' : again ? 'Ще один удар' : '';
  return next;
}
/** Puts a ball back on the long line, at the first free place. */
function spot(balls: Ball[], b: Ball, x: number): void {
  for (let i = 0; i < 80; i++) {
    const at = x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * R * 0.5;
    if (balls.every((o) => o === b || o.in || (o.x - at) * (o.x - at) + (o.y - B / 2) * (o.y - B / 2) > 4 * R * R)) { b.x = at; b.y = B / 2; b.vx = b.vy = 0; return; }
  }
}
/** What the aiming line shows: where the cue ball stops, and which way the ball it meets will go. */
export function aim(balls: Ball[], x: number, y: number, dx: number, dy: number): { x: number; y: number; hit: Ball | null; tx: number; ty: number } {
  let far = Infinity, hit: Ball | null = null;
  for (const b of balls) {
    if (b.in || b.n === 0) continue;
    const ox = b.x - x, oy = b.y - y, along = ox * dx + oy * dy, off = ox * ox + oy * oy - along * along;
    if (along <= 0 || off >= 4 * R * R) continue;
    const d = along - Math.sqrt(4 * R * R - off);
    if (d < far) { far = d; hit = b; }
  }
  if (!hit) far = Math.min(dx > 0 ? (L - R - x) / dx : dx < 0 ? (R - x) / dx : Infinity, dy > 0 ? (B - R - y) / dy : dy < 0 ? (R - y) / dy : Infinity);
  const ex = x + dx * far, ey = y + dy * far;
  return { x: ex, y: ey, hit, tx: hit ? (hit.x - ex) / (2 * R) : 0, ty: hit ? (hit.y - ey) / (2 * R) : 0 };
}

/**
 * The computer's shot for the player who is to move. It tries a ball into every pocket at a few strengths, plays each on a copy of the table,
 * and keeps the best result. `level` 0 aims loosely, 2 almost exactly. Nothing here is random except the slip of the aim.
 */
export function pcShot(s: PoolState, level: 0 | 1 | 2, rnd: () => number = Math.random): Shot {
  const me = s.turn, group = mine(s, me), cleared = group !== null && left(s, group) === 0;
  const cue = s.balls[0];
  let from = { x: cue.x, y: cue.y };
  if (s.hand) { const spots: [number, number][] = [[L / 4, B / 2], [L / 4, B / 3], [L / 4, (2 * B) / 3], [L / 5, B / 2], [L / 2, B / 2]]; const ok = spots.find(([x, y]) => canPlace(s, x, y)); if (ok) from = { x: ok[0], y: ok[1] }; }
  const targets = s.balls.filter((b) => !b.in && b.n !== 0 && (cleared ? b.n === 8 : group ? groupOf(b.n) === group : b.n !== 8));
  const tries: { shot: Shot; near: number }[] = [];
  for (const t of targets) for (const [px, py] of POCKETS) {
    const ux = px - t.x, uy = py - t.y, len = Math.hypot(ux, uy) || 1, gx = t.x - (ux / len) * 2 * R, gy = t.y - (uy / len) * 2 * R, dx = gx - from.x, dy = gy - from.y, d = Math.hypot(dx, dy);
    if (d < 1) continue;
    const behind = (t.x - from.x) * ux + (t.y - from.y) * uy; // the pocket must lie beyond the ball
    if (behind <= 0) continue;
    for (const power of [0.38, 0.62, 0.9]) tries.push({ shot: { dx, dy, power, ...(s.hand ? { x: from.x, y: from.y } : {}) }, near: d + len });
  }
  tries.sort((a, b) => a.near - b.near);
  const slip = [0.06, 0.025, 0.006][level];
  let best: { shot: Shot; score: number } | null = null;
  for (const { shot } of tries.slice(0, level === 0 ? 10 : level === 1 ? 22 : 40)) {
    const r = shoot(s, shot);
    if (!r) continue;
    const after = r.state, gone = after.balls.filter((b, i) => b.in && !s.balls[i].in && b.n !== 0 && b.n !== 8).length;
    const score = after.winner === me ? 1000 : after.winner !== null ? -1000 : (after.turn === me && !after.hand ? 40 : 0) + gone * 25 - (after.hand ? 30 : 0) + rnd();
    if (!best || score > best.score) best = { shot, score };
  }
  // Nothing good was found: roll the cue ball gently at the nearest target, or anywhere.
  const pick = best?.shot ?? { dx: (targets[0]?.x ?? L * 0.72) - from.x, dy: (targets[0]?.y ?? B / 2) - from.y, power: 0.5, ...(s.hand ? { x: from.x, y: from.y } : {}) };
  const turn = (rnd() - 0.5) * 2 * slip, c = Math.cos(turn), n = Math.sin(turn);
  return { ...pick, dx: pick.dx * c - pick.dy * n, dy: pick.dx * n + pick.dy * c };
}
