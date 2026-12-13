import type { Reward } from './content';

/** Played against a real person; the server keeps the board and decides who won. */
export type MatchGame = 'ttt' | 'four' | 'pool' | 'hockey' | 'dice' | BoardGame;
/** Turn-based board games: their rules are in `board/`, loaded only when one is opened. */
export type BoardGame = 'chess' | 'checkers' | 'reversi' | 'gomoku' | 'sea' | 'kalah' | 'hex';
/** A choice the host makes before the start. The first value is the default. */
export interface Setting { id: string; title: string; values: [string, string][] }
/** Played alone, for a place on the board of records. */
export type SoloGame = 'pinball' | 'catch' | 'snake';
/** Only the values a game offers; anything else, or nothing, falls back to the first (the default). */
export function pickSettings(settings: Setting[], raw: unknown): Record<string, string> {
  const given = typeof raw === 'object' && raw ? raw as Record<string, unknown> : {};
  return Object.fromEntries(settings.map((s) => [s.id, s.values.some(([v]) => v === given[s.id]) ? String(given[s.id]) : s.values[0][0]]));
}
/** The choices of a machine played alone. They stay on this device and never change a record. */
export const ARCADE_SETTINGS: Setting[] = [{ id: 'players', title: 'Гравців', values: [['1', '1'], ['2', '2 по черзі']] }, { id: 'sound', title: 'Звук гри', values: [['on', 'Є'], ['off', 'Немає']] }];
/** Seconds for one move, the first being the default. */
const clock = (...s: number[]): Setting => ({ id: 'clock', title: 'Час на хід', values: s.map((v) => [String(v), v < 60 ? `${v} с` : `${v / 60} хв`]) });
export const MATCHES: Record<MatchGame, { title: string; help: string; reward: Reward; /** Seconds for one move. */ clock: number; settings?: Setting[] }> = {
  ttt: { title: 'Хрестики-нулики', help: 'Три в ряд', reward: 'ttt_win', clock: 30 },
  four: { title: 'Чотири в ряд', help: 'Киньте фішку в стовпець', reward: 'four_win', clock: 30 },
  pool: { title: 'Більярд', help: 'Потягніть, щоб прицілитися. Силу задає кий збоку', reward: 'pool_win', clock: 60 },
  hockey: { title: 'Аерохокей', help: 'Ведіть біту пальцем або мишкою. До 7 голів', reward: 'hockey_win', clock: 0 },
  dice: { title: 'Кості', help: 'Більша сума бере раунд. Хто перший візьме два, той виграв', reward: 'dice_win', clock: 30 },
  chess: { title: 'Шахи', help: 'Поставте мат королю суперника', reward: 'chess_win', clock: 120, settings: [{ id: 'variant', title: 'Розстановка', values: [['classic', 'Класична'], ['fischer', 'Фішера']] }, clock(120, 30, 300)] },
  checkers: { title: 'Шашки', help: 'Бити обов’язково. Дамка ходить через усю діагональ', reward: 'checkers_win', clock: 60, settings: [{ id: 'variant', title: 'Правила', values: [['classic', 'Звичайні'], ['giveaway', 'Піддавки']] }, clock(60, 30, 120)] },
  reversi: { title: 'Реверсі', help: 'Затисніть чужі фішки між своїми, щоб перевернути', reward: 'reversi_win', clock: 60, settings: [{ id: 'size', title: 'Дошка', values: [['8', '8×8'], ['6', '6×6']] }, clock(60, 30, 120)] },
  gomoku: { title: 'П’ять у ряд', help: 'Перший, хто поставить п’ять поспіль, виграв', reward: 'gomoku_win', clock: 60, settings: [{ id: 'size', title: 'Дошка', values: [['15', '15×15'], ['11', '11×11'], ['19', '19×19']] }, clock(60, 30, 120)] },
  sea: { title: 'Морський бій', help: 'Потопіть увесь чужий флот', reward: 'sea_win', clock: 60, settings: [{ id: 'again', title: 'Після влучання', values: [['yes', 'Ще постріл'], ['no', 'Хід переходить']] }, clock(60, 30, 120)] },
  kalah: { title: 'Калах', help: 'Розкладайте каміння по лунках і зберіть більше у своїй коморі', reward: 'kalah_win', clock: 60, settings: [{ id: 'stones', title: 'Камінців у лунці', values: [['4', '4'], ['3', '3'], ['6', '6']] }, clock(60, 30, 120)] },
  hex: { title: 'Гекс', help: 'З’єднайте свої два краї ланцюжком. Нічиїх не буває', reward: 'hex_win', clock: 60, settings: [{ id: 'size', title: 'Дошка', values: [['9', '9×9'], ['7', '7×7'], ['11', '11×11']] }, clock(60, 30, 120)] },
};
export const BOARD_GAMES: readonly BoardGame[] = ['chess', 'checkers', 'reversi', 'gomoku', 'sea', 'kalah', 'hex'];
export const isBoard = (g: unknown): g is BoardGame => BOARD_GAMES.includes(g as BoardGame);
/** The settings of a game as the server accepts them: anything unknown falls back to the default. */
export function settingsOf(game: MatchGame, raw: unknown): Record<string, string> {
  return pickSettings(MATCHES[game].settings ?? [], raw);
}
/** The chosen settings in words, without the defaults: «Фішера, 30 с». */
export const settingsText = (game: MatchGame, o: Record<string, string> | undefined) => (MATCHES[game].settings ?? []).flatMap((s) => s.values.slice(1).filter(([v]) => v === o?.[s.id]).map(([, label]) => label)).join(', ');
/** `goal` pays a prize; `rate` is the most points a second anybody can make. The same numbers stand in 013_games.sql. */
export const SOLO: Record<SoloGame, { title: string; goal: number; rate: number }> = {
  pinball: { title: 'Пінбол', goal: 30000, rate: 3000 }, catch: { title: 'Вишнепад', goal: 20, rate: 4 }, snake: { title: 'Змійка', goal: 12, rate: 4 },
};
export const isMatch = (g: unknown): g is MatchGame => typeof g === 'string' && Object.hasOwn(MATCHES, g);
export const isSolo = (g: unknown): g is SoloGame => typeof g === 'string' && Object.hasOwn(SOLO, g);
