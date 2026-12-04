/** Connect four: 7 columns, 6 rows, filled from the bottom. */
export type Disc = 0 | 1 | 2;
export const COLS = 7, ROWS = 6;
export const emptyFour = (): Disc[] => Array(COLS * ROWS).fill(0);
export function drop(b: readonly Disc[], col: number, who: 1 | 2): Disc[] | null {
  for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + col]) { const n = [...b]; n[r * COLS + col] = who; return n; }
  return null;
}
export function fourWinner(b: readonly Disc[]): 0 | 1 | 2 | 3 {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const w = b[r * COLS + c];
    if (w) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      let n = 1;
      while (n < 4 && r + dr * n < ROWS && c + dc * n >= 0 && c + dc * n < COLS && b[(r + dr * n) * COLS + c + dc * n] === w) n++;
      if (n === 4) return w;
    }
  }
  return b.every(Boolean) ? 3 : 0;
}
/** Takes a win, blocks a loss, avoids handing one over, otherwise prefers the middle. */
export function fourMove(b: readonly Disc[], rnd = Math.random): number {
  const open = [3, 2, 4, 1, 5, 0, 6].filter((c) => !b[c]);
  for (const who of [2, 1] as const) for (const c of open) if (fourWinner(drop(b, c, who)!) === who && (who === 2 || rnd() < 0.9)) return c;
  const safe = open.filter((c) => { const n = drop(b, c, 2)!, up = drop(n, c, 1); return !up || fourWinner(up) !== 1; }), from = safe.length ? safe : open;
  return from[Math.floor(rnd() * Math.min(3, from.length))] ?? -1;
}
export const rps = (a: number, b: number): -1 | 0 | 1 => (a === b ? 0 : (a - b + 3) % 3 === 1 ? 1 : -1);
