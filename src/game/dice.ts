/** Dice for two: each round both players throw two dice, the bigger sum takes the round, a tie is thrown again. First to two rounds wins. */
export type Side = 0 | 1;
export interface DiceState {
  /** This round's throws; null until that player has thrown. */ rolls: [number[] | null, number[] | null];
  /** The throws of the round just finished, so both screens can show them. */ last: [number[], number[]] | null;
  score: [number, number]; round: number; turn: Side; winner: Side | null;
}
export const ROUNDS_TO_WIN = 2;
export const sum = (r: readonly number[] | null) => (r ? r.reduce((a, b) => a + b, 0) : 0);
export const newDice = (first: Side): DiceState => ({ rolls: [null, null], last: null, score: [0, 0], round: 0, turn: first, winner: null });
const die = (rand: () => number) => 1 + Math.min(5, Math.floor(rand() * 6));

/** The player whose turn it is throws. Returns null when it is not their turn or the game is over. */
export function throwDice(s: DiceState, side: Side, rand: () => number = Math.random): DiceState | null {
  if (s.winner !== null || s.turn !== side || s.rolls[side]) return null;
  const rolls: DiceState['rolls'] = [...s.rolls]; rolls[side] = [die(rand), die(rand)];
  const other = (1 - side) as Side;
  if (!rolls[other]) return { ...s, rolls, turn: other };
  const a = sum(rolls[0]), b = sum(rolls[1]), score: [number, number] = [...s.score];
  if (a !== b) score[a > b ? 0 : 1]++;
  const winner = score[0] >= ROUNDS_TO_WIN ? 0 : score[1] >= ROUNDS_TO_WIN ? 1 : null;
  // Whoever threw second opens the next round, so the openers take turns.
  return { rolls: [null, null], last: [rolls[0]!, rolls[1]!], score, round: s.round + 1, turn: side, winner };
}
