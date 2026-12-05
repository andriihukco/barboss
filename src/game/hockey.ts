/** Air hockey. The server runs this 60 times a second; browsers run it too, so the puck moves smoothly between two messages. */
export const HW = 100, HH = 200, PUCK = 5, MALLET = 7.5, GOAL = 36, TO = 7;
const FAST = 330, HAND = 520, AIR = 0.16, WALL = 0.9;

export interface Disk { x: number; y: number; vx: number; vy: number }
/** Player 0 defends the near end (y = 200), player 1 the far one. */
export interface HockeyState { puck: Disk; hands: [Disk, Disk]; score: [number, number]; /** Seconds before the puck is in play. */ wait: number; winner: 0 | 1 | null }
const disk = (x: number, y: number): Disk => ({ x, y, vx: 0, vy: 0 }), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const faceOff = (): HockeyState => ({ puck: disk(HW / 2, HH / 2), hands: [disk(HW / 2, HH - 30), disk(HW / 2, 30)], score: [0, 0], wait: 2, winner: null });
/** A hand stays on its own half. */
export const reach = (side: 0 | 1, x: number, y: number): [number, number] => [clamp(x, MALLET, HW - MALLET), side === 0 ? clamp(y, HH / 2 + MALLET, HH - MALLET) : clamp(y, MALLET, HH / 2 - MALLET)];

/** Moves everything by `dt`; `want` is where each player holds their hand. @returns 'hit', 'wall' or 'goal' for the sound. */
export function play(s: HockeyState, want: readonly (readonly [number, number] | null)[], dt: number): 'hit' | 'wall' | 'goal' | null {
  let heard: 'hit' | 'wall' | 'goal' | null = null;
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, p = s.puck;
  for (let k = 0; k < n; k++) {
    for (const side of [0, 1] as const) {
      const m = s.hands[side], w = want[side], [tx, ty] = w ? reach(side, w[0], w[1]) : [m.x, m.y], dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy), go = Math.min(d, HAND * h), x = m.x, y = m.y;
      if (d > 0) { m.x += (dx / d) * go; m.y += (dy / d) * go; }
      m.vx = (m.x - x) / h; m.vy = (m.y - y) / h;
    }
    if (s.winner !== null) continue;
    if (s.wait > 0) { s.wait -= h; continue; }
    const slow = 1 - AIR * h;
    p.vx *= slow; p.vy *= slow; p.x += p.vx * h; p.y += p.vy * h;
    for (const m of s.hands) {
      const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), min = PUCK + MALLET;
      if (d >= min) continue;
      const ux = d ? dx / d : 0, uy = d ? dy / d : m.y > HH / 2 ? -1 : 1, u = (p.vx - m.vx) * ux + (p.vy - m.vy) * uy;
      p.x = m.x + ux * min; p.y = m.y + uy * min;
      if (u < 0) { p.vx -= 1.85 * u * ux; p.vy -= 1.85 * u * uy; if (u < -25) heard = 'hit'; }
    }
    const v = Math.hypot(p.vx, p.vy);
    if (v > FAST) { p.vx *= FAST / v; p.vy *= FAST / v; }
    const mouth = Math.abs(p.x - HW / 2) < GOAL / 2 - PUCK * 0.6;
    if (p.x < PUCK || p.x > HW - PUCK) { p.x = clamp(p.x, PUCK, HW - PUCK); p.vx *= -WALL; heard ??= 'wall'; }
    if (!mouth && p.y > -PUCK / 2 && p.y < HH + PUCK / 2 && (p.y < PUCK || p.y > HH - PUCK)) { p.y = clamp(p.y, PUCK, HH - PUCK); p.vy *= -WALL; heard ??= 'wall'; }
    // A puck squeezed against the wall pushes the hand back instead of sinking into it.
    for (const m of s.hands) { const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy), min = PUCK + MALLET; if (d < min && d > 0) { m.x = p.x + (dx / d) * min; m.y = p.y + (dy / d) * min; } }
    if (p.y < -PUCK || p.y > HH + PUCK) {
      const scorer = p.y < 0 ? 0 : 1;
      s.score[scorer]++; heard = 'goal';
      if (s.score[scorer] >= TO) s.winner = scorer;
      // The one who let it in starts.
      Object.assign(p, disk(HW / 2, scorer === 0 ? HH / 2 - 25 : HH / 2 + 25)); s.wait = 1.2;
    }
  }
  return heard;
}
/** A short form for the network: thousandths are not needed. */
export const pack = (s: HockeyState): number[] => [s.puck.x, s.puck.y, s.puck.vx, s.puck.vy, s.hands[0].x, s.hands[0].y, s.hands[1].x, s.hands[1].y, s.score[0], s.score[1], s.wait, s.winner ?? -1].map((n) => Math.round(n * 100) / 100);
export function unpack(a: number[]): HockeyState {
  return { puck: { x: a[0], y: a[1], vx: a[2], vy: a[3] }, hands: [disk(a[4], a[5]), disk(a[6], a[7])], score: [a[8], a[9]], wait: a[10], winner: a[11] < 0 ? null : (a[11] as 0 | 1) };
}

/**
 * Where the computer holds its hand (side 1, the far end). Level 0 is slow and misses, 2 is quick and clever.
 * It waits at the goal, steps out to meet a puck that comes slowly, and drives it down the table.
 */
export function pcHand(s: HockeyState, level: 0 | 1 | 2): [number, number] {
  const p = s.puck, k = [0.4, 0.62, 0.85][level], home = 26 + level * 4;
  if (s.wait > 0 || p.y > HH / 2 + 6) return [HW / 2 + (p.x - HW / 2) * k * 0.5, home]; // the puck is on the other half
  const slow = Math.hypot(p.vx, p.vy) < 70 + level * 60 || p.vy < 0;
  if (slow && p.y < HH / 2 + 4) {
    const open = s.hands[0].x < HW / 2 ? 1 : -1, gx = HW / 2 + open * (GOAL / 2 - 7) * (level + 1) / 3 - p.x, gy = HH - p.y, l = Math.hypot(gx, gy) || 1, ux = gx / l, uy = gy / l, m = s.hands[1], gap = PUCK + MALLET + 1;
    const behind = (m.x - p.x) * ux + (m.y - p.y) * uy, side = Math.abs((m.x - p.x) * uy - (m.y - p.y) * ux);
    // Lined up behind the puck: strike through it. Otherwise get round to the back of it.
    if (behind < 0 && side < 9) return [p.x + ux * 14, p.y + uy * 14];
    return [p.x - ux * gap * 1.15, p.y - uy * gap * 1.15];
  }
  return [HW / 2 + (p.x - HW / 2) * k, Math.min(p.y - 18, home + 22)];
}
