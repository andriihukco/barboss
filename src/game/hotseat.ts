import type { MatchGame } from './games';

/** Two people taking turns on one device: no prizes, no records, no server. Names of the two seats. */
export const PLAYER = ['Гравець 1', 'Гравець 2'] as const;

/**
 * The table games that can be played by two on one screen. Sea battle cannot: each side hides its fleet, and the other would see it.
 * Billiards and air hockey need two hands on one small screen at the same time, or a turn that is a physics shot: they stay online or against the computer.
 */
export const HOTSEAT: readonly MatchGame[] = ['ttt', 'four', 'chess', 'checkers', 'reversi', 'gomoku', 'kalah', 'hex'];
export const canHotseat = (g: string): g is MatchGame => (HOTSEAT as readonly string[]).includes(g);

/** Who won when each of two players played a run alone: the higher score; the same score is a draw. */
export const higher = (a: number, b: number): 0 | 1 | 'draw' => (a > b ? 0 : b > a ? 1 : 'draw');
/** «Гравець 2 виграв» or «Нічия». */
export const said = (w: 0 | 1 | 'draw'): string => (w === 'draw' ? 'Нічия' : `${PLAYER[w]} виграв`);
