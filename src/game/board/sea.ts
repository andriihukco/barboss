import { int, other, type Base, type Rules } from './types';

export const SEA = 10, FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
export interface SeaState extends Base {
  /** Each side's ships, every ship as its squares. The view of a side holds only the rival's sunk ones. */
  ships: [number[][], number[][]];
  /** The squares each side has fired at. */
  shots: [number[], number[]];
  /** Those of the shots that struck a ship: shown while the ship itself is still hidden. */
  hits: [number[], number[]];
  ready: [boolean, boolean];
  /** A hit gives another shot. */
  again: boolean;
}

/** The squares touching `i`, itself included. */
const around = (i: number) => {
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const r = Math.floor(i / SEA) + dr, c = (i % SEA) + dc;
    if (r >= 0 && r < SEA && c >= 0 && c < SEA) out.push(r * SEA + c);
  }
  return out;
};

/** A random fleet in which no two ships touch, not even by a corner. */
export function fleet(rand: () => number): number[][] {
  for (;;) {
    const ships: number[][] = [], taken = new Set<number>();
    for (const length of FLEET) {
      for (let tries = 0; tries < 200; tries++) {
        const across = rand() < 0.5, r = Math.floor(rand() * (across ? SEA : SEA - length + 1)), c = Math.floor(rand() * (across ? SEA - length + 1 : SEA));
        const ship = Array.from({ length }, (_, k) => (r + (across ? 0 : k)) * SEA + c + (across ? k : 0));
        if (ship.some((i) => taken.has(i))) continue;
        ships.push(ship);
        for (const i of ship) for (const j of around(i)) taken.add(j);
        break;
      }
    }
    if (ships.length === FLEET.length) return ships;
  }
}

export const sunk = (ship: number[], shots: number[]) => ship.every((i) => shots.includes(i));

export const sea: Rules<SeaState> = {
  start: (o, rand, first) => ({ ships: [fleet(rand), fleet(rand)], shots: [[], []], hits: [[], []], ready: [false, false], again: o.again !== 'no', turn: first, winner: null, last: [], setup: true }),
  play(s, side, m, rand) {
    if (s.winner !== null) return null;
    if (s.setup) {
      if (s.ready[side]) return null;
      if (m.shuffle === true) { const ships: SeaState['ships'] = [...s.ships]; ships[side] = fleet(rand); return { ...s, ships }; }
      if (m.ready !== true) return null;
      const ready: SeaState['ready'] = [...s.ready];
      ready[side] = true;
      return { ...s, ready, setup: !(ready[0] && ready[1]) };
    }
    const at = int(m.at, SEA * SEA), foe = other(side);
    if (side !== s.turn || at < 0 || s.shots[side].includes(at)) return null;
    const fired = [...s.shots[side], at], ship = s.ships[foe].find((x) => x.includes(at));
    // Nothing can lie next to a sunk ship, so those squares are marked as fired.
    if (ship && sunk(ship, fired)) for (const i of ship) for (const j of around(i)) if (!fired.includes(j)) fired.push(j);
    const shots: SeaState['shots'] = [...s.shots];
    shots[side] = fired;
    const hits: SeaState['hits'] = [...s.hits];
    if (ship) hits[side] = [...hits[side], at];
    // `last` is the square and who fired, so only that board marks it.
    const n: SeaState = { ...s, shots, hits, last: [at, side], turn: ship && s.again ? side : foe };
    if (s.ships[foe].every((x) => sunk(x, fired))) n.winner = side;
    return n;
  },
  /** Time is up while the fleets are being placed: the game begins as they stand. */
  timeout: (s) => (s.setup ? { ...s, ready: [true, true], setup: false } : { ...s, winner: other(s.turn) }),
  view(s, side) {
    if (s.winner !== null) return s;
    const foe = other(side), ships: SeaState['ships'] = [[], []];
    ships[side] = s.ships[side];
    ships[foe] = s.ships[foe].filter((x) => sunk(x, s.shots[side]));
    return { ...s, ships };
  },
  /** For the computer: finish a wounded ship, otherwise search every other square. It reads only what it has hit, never where the ships are. */
  moves(s) {
    if (s.winner !== null) return [];
    if (s.setup) return [{ ready: true }];
    const side = s.turn, foe = other(side), fired = s.shots[side];
    const open = Array.from({ length: SEA * SEA }, (_, i) => i).filter((i) => !fired.includes(i));
    const wounded = s.hits[side].filter((i) => s.ships[foe].some((x) => x.includes(i) && !sunk(x, fired)));
    const next = open.filter((i) => wounded.some((w) => Math.abs(w - i) === SEA || (Math.abs(w - i) === 1 && Math.floor(w / SEA) === Math.floor(i / SEA))));
    const line = next.filter((i) => wounded.some((a) => wounded.some((b) => a !== b && ((Math.abs(a - b) === 1 && Math.floor(i / SEA) === Math.floor(a / SEA)) || (Math.abs(a - b) === SEA && i % SEA === a % SEA)))));
    const hunt = open.filter((i) => (Math.floor(i / SEA) + (i % SEA)) % 2 === 0);
    return (line.length ? line : next.length ? next : hunt.length ? hunt : open).map((at) => ({ at }));
  },
  score: () => 0,
};
