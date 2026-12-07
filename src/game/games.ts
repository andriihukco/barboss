import type { Reward } from './content';

/** Played against a real person; the server keeps the board and decides who won. */
export type MatchGame = 'ttt' | 'four' | 'pool' | 'hockey' | 'dice';
/** Played alone, for a place on the board of records. */
export type SoloGame = 'pinball' | 'catch' | 'snake';
export const MATCHES: Record<MatchGame, { title: string; help: string; reward: Reward; /** Seconds for one move. */ clock: number }> = {
  ttt: { title: 'Хрестики-нулики', help: 'Три в ряд', reward: 'ttt_win', clock: 30 },
  four: { title: 'Чотири в ряд', help: 'Киньте фішку в стовпець', reward: 'four_win', clock: 30 },
  pool: { title: 'Більярд', help: 'Потягніть, щоб прицілитися. Силу задає кий збоку', reward: 'pool_win', clock: 60 },
  hockey: { title: 'Аерохокей', help: 'Ведіть біту пальцем або мишкою. До 7 голів', reward: 'hockey_win', clock: 0 },
  dice: { title: 'Кості', help: 'Більша сума бере раунд. Хто перший візьме два, той виграв', reward: 'dice_win', clock: 30 },
};
/** `goal` pays a prize; `rate` is the most points a second anybody can make. The same numbers stand in 013_games.sql. */
export const SOLO: Record<SoloGame, { title: string; goal: number; rate: number }> = {
  pinball: { title: 'Пінбол', goal: 30000, rate: 3000 }, catch: { title: 'Вишнепад', goal: 20, rate: 4 }, snake: { title: 'Змійка', goal: 12, rate: 4 },
};
export const isMatch = (g: unknown): g is MatchGame => typeof g === 'string' && Object.hasOwn(MATCHES, g);
export const isSolo = (g: unknown): g is SoloGame => typeof g === 'string' && Object.hasOwn(SOLO, g);
