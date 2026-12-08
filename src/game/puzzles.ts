/** Puzzles played alone for a place on the board of records. What both sides know: names and settings. The rules live on the server. */
import type { Setting } from './games';

export type PuzzleGame = 'daily' | 'sudoku' | 'mines' | 'merge' | 'nono' | 'fifteen' | 'anagram' | 'sprint';
const set = (id: string, title: string, ...values: [string, string][]): Setting => ({ id, title, values });
export const PUZZLES: Record<PuzzleGame, { title: string; help: string; /** What earns the prize. */ goal: string; settings: Setting[] }> = {
  daily: { title: 'Слово дня', help: 'Відгадайте слово за шість спроб. Щодня нове', goal: 'відгадати слово', settings: [set('length', 'Літер', ['5', '5'], ['4', '4'], ['6', '6'])] },
  sudoku: { title: 'Судоку', help: 'У кожному рядку, стовпці й квадраті цифри 1–9 без повторів', goal: 'розв’язати', settings: [set('level', 'Складність', ['easy', 'Легко'], ['mid', 'Середньо'], ['hard', 'Важко'])] },
  mines: { title: 'Сапер', help: 'Відкрийте всі клітинки без мін. Число показує, скільки мін поруч', goal: 'розмінувати поле', settings: [set('size', 'Поле', ['8', '8×8'], ['10', '10×10'])] },
  merge: { title: '2048', help: 'Зсувайте плитки: однакові зливаються', goal: 'зібрати 512', settings: [set('size', 'Поле', ['4', '4×4'], ['5', '5×5'])] },
  nono: { title: 'Нонограми', help: 'Зафарбуйте клітинки так, щоб ряди збіглися з числами', goal: 'розв’язати', settings: [set('size', 'Поле', ['5', '5×5'], ['10', '10×10'])] },
  fifteen: { title: 'П’ятнашки', help: 'Складіть числа по порядку, рухаючи плитки в порожнє місце', goal: 'скласти', settings: [set('size', 'Поле', ['4', '4×4'], ['3', '3×3'], ['5', '5×5'])] },
  anagram: { title: 'Анаграми', help: 'Складіть слово з перемішаних літер, доки йде час', goal: '5 слів', settings: [set('long', 'Слова', ['short', 'Короткі'], ['long', 'Довгі']), set('clock', 'Час', ['90', '90 с'], ['60', '60 с'], ['120', '2 хв'])] },
  sprint: { title: 'Математичний спринт', help: 'Рахуйте якнайшвидше. Помилка забирає очки', goal: '15 правильних', settings: [set('level', 'Складність', ['easy', 'Легко'], ['mid', 'Середньо'], ['hard', 'Важко']), set('clock', 'Час', ['60', '60 с'], ['90', '90 с'])] },
};
export const isPuzzle = (g: unknown): g is PuzzleGame => typeof g === 'string' && Object.hasOwn(PUZZLES, g);
/** Only the values a game offers; anything else falls back to the default. */
export function puzzleOpts(game: PuzzleGame, raw: unknown): Record<string, string> {
  const given = typeof raw === 'object' && raw ? raw as Record<string, unknown> : {};
  return Object.fromEntries(PUZZLES[game].settings.map((s) => [s.id, s.values.some(([v]) => v === given[s.id]) ? String(given[s.id]) : s.values[0][0]]));
}
