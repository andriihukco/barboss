import { int, other, type Base, type Rules, type Side } from './types';

/** Pits 0–5 and the store 6 belong to side 0, pits 7–12 and the store 13 to side 1; stones go round in that order. */
export interface KalahState extends Base { pits: number[] }
export const store = (side: Side) => side * 7 + 6;
const own = (side: Side) => [0, 1, 2, 3, 4, 5].map((i) => side * 7 + i);

export const kalah: Rules<KalahState> = {
  start(o, _rand, first) {
    const k = ['4', '3', '6'].includes(o.stones) ? Number(o.stones) : 4;
    return { pits: Array.from({ length: 14 }, (_, i) => (i % 7 === 6 ? 0 : k)), turn: first, winner: null, last: [] };
  },
  /** `at` is the pit counted along the player's own row, 0 to 5. */
  play(s, side, m) {
    if (s.winner !== null || side !== s.turn) return null;
    const at = int(m.at, 6), from = side * 7 + at;
    if (at < 0 || !s.pits[from]) return null;
    const pits = [...s.pits], path = [from];
    let hand = pits[from], i = from;
    pits[from] = 0;
    while (hand) {
      i = (i + 1) % 14;
      if (i === store(other(side))) continue;
      pits[i]++; hand--; path.push(i);
    }
    // The last stone in an own empty pit takes it and the pit across.
    if (own(side).includes(i) && pits[i] === 1 && pits[12 - i]) { pits[store(side)] += pits[12 - i] + 1; pits[i] = 0; pits[12 - i] = 0; }
    const n: KalahState = { pits, turn: i === store(side) ? side : other(side), winner: null, last: path };
    if ([0, 1].some((x) => own(x as Side).every((p) => !pits[p]))) {
      for (const x of [0, 1] as const) for (const p of own(x)) { pits[store(x)] += pits[p]; pits[p] = 0; }
      const a = pits[6], b = pits[13];
      n.winner = a === b ? 'draw' : a > b ? 0 : 1;
    }
    return n;
  },
  moves: (s) => (s.winner === null ? [0, 1, 2, 3, 4, 5].filter((at) => s.pits[s.turn * 7 + at]).map((at) => ({ at })) : []),
  score: (s, side) => (s.pits[store(side)] - s.pits[store(other(side))]) * 10 + own(side).reduce((a, p) => a + s.pits[p], 0),
};
