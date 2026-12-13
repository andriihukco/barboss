import type { Reward } from './content';
import { pickSettings, type Setting } from './games';

/** Games for a company at one table. The server keeps each table; these are the rules both sides share. */
export type PartyGame = 'durak' | 'words' | 'phone' | 'codes' | 'quiz' | 'cities' | 'spy' | 'hang' | 'who' | 'jest' | 'bluff' | 'shed';
export interface PartyInfo { title: string; help: string; min: number; max: number; teams: boolean; /** Fewest people in each team (default 2: a captain or explainer needs somebody to answer to). */ teamMin?: number; /** Computer guests may fill the table (see company/bots.ts). */ bots?: true; reward: Reward | null; /** What the host chooses before the start; the first value is the default. */ settings?: Setting[] }

const set = (id: string, title: string, ...values: [string, string][]): Setting => ({ id, title, values });
const seconds = (title: string, ...s: number[]) => set('clock', title, ...s.map((v): [string, string] => [String(v), v < 120 ? `${v} с` : `${v / 60} хв`]));
const numbers = (id: string, title: string, ...n: number[]) => set(id, title, ...n.map((v): [string, string] => [String(v), String(v)]));

export const PARTY: Record<PartyGame, PartyInfo> = {
  durak: { title: 'Дурак', help: 'Підкидний, 36 карт. Хто перший скине всі карти, той виграв', min: 2, max: 6, teams: false, bots: true, reward: 'durak_win' },
  words: { title: 'Поясни слово', help: 'Пояснюйте слово своїй команді, не називаючи його. 60 секунд на хід', min: 4, max: 10, teams: true, reward: 'words_win' },
  phone: { title: 'Зіпсований телефон', help: 'Пишіть фразу, малюйте чужу, вгадуйте малюнок. Наприкінці дивимося, що вийшло', min: 2, max: 10, teams: false, reward: null },
  codes: { title: 'Кодові слова', help: 'Капітан дає одне слово й число, команда відкриває свої слова й оминає пастку', min: 4, max: 10, teams: true, reward: 'codes_win', settings: [seconds('Час на хід', 90, 60, 120), numbers('traps', 'Пасток', 1, 2, 3)] },
  quiz: { title: 'Своя гра', help: 'Запитання з чотирма відповідями. Команда набирає за частку тих, хто відповів правильно', min: 2, max: 10, teams: true, teamMin: 1, bots: true, reward: 'quiz_win', settings: [set('topic', 'Тема', ['all', 'Усе'], ['ua', 'Україна'], ['world', 'Світ'], ['science', 'Наука']), numbers('count', 'Запитань', 10, 15, 20), seconds('Час на відповідь', 20, 15, 30)] },
  cities: { title: 'Міста', help: 'Команди по черзі називають місто на останню літеру попереднього', min: 2, max: 10, teams: true, teamMin: 1, bots: true, reward: 'cities_win', settings: [set('where', 'Міста', ['world', 'Увесь світ'], ['ua', 'Лише Україна']), numbers('lives', 'Життів', 3, 1, 5), seconds('Час на хід', 30, 20, 60)] },
  spy: { title: 'Шпигун', help: 'Усі знають місце, крім шпигуна. Розпитуйте одне одного й знайдіть його', min: 3, max: 10, teams: false, bots: true, reward: 'spy_win', settings: [seconds('Час на розмову', 300, 180, 480), numbers('places', 'Місць у списку', 16, 10, 24)] },
  hang: { title: 'Шибениця', help: 'Відгадуйте слово по літері. Хто набере більше, той виграв', min: 2, max: 8, teams: false, bots: true, reward: 'hang_win', settings: [numbers('words', 'Слів', 3, 1, 5), numbers('lives', 'Помилок на слово', 8, 6, 10), seconds('Час на хід', 30, 60)] },
  who: { title: 'Хто я', help: 'Усі бачать, хто ви, крім вас. Питайте й відгадайте себе першими', min: 2, max: 8, teams: false, reward: 'who_win', settings: [set('cast', 'Ким бути', ['all', 'Ким завгодно'], ['tales', 'Героєм казки'], ['famous', 'Відомою людиною'], ['animals', 'Твариною']), seconds('Час на хід', 90, 45, 150)] },
  jest: { title: 'Смішні відповіді', help: 'Дайте відповідь на дивне завдання, потім оберіть найкращу чужу', min: 3, max: 10, teams: false, bots: true, reward: 'jest_win', settings: [numbers('rounds', 'Раундів', 3, 5, 8), seconds('Час на відповідь', 60, 45, 90)] },
  bluff: { title: 'Вірю — не вірю', help: 'Кладіть карти сорочкою вгору й називайте їх. Хто перший скине всі, той виграв', min: 2, max: 6, teams: false, bots: true, reward: 'bluff_win', settings: [numbers('deck', 'Карт у колоді', 36, 52), seconds('Час на хід', 45, 30, 90)] },
  shed: { title: 'Скидай', help: 'Кладіть карту того ж кольору чи знака. Хто перший скине всі, той виграв', min: 2, max: 8, teams: false, bots: true, reward: 'shed_win', settings: [numbers('hand', 'Карт на руки', 7, 5, 10), set('stack', '+2 на +2', ['yes', 'Можна'], ['no', 'Не можна']), seconds('Час на хід', 30, 60, 15)] },
};
/** Only the values a game offers; anything else falls back to the default. */
export function partyOpts(game: PartyGame, raw: unknown): Record<string, string> {
  return pickSettings(PARTY[game].settings ?? [], raw);
}
/** Most computer guests at one table, and the id prefix that tells them from people. */
export const MOST_BOTS = 4;
export const isBot = (id: string) => id.startsWith('bot:');
export const isParty = (g: unknown): g is PartyGame => typeof g === 'string' && Object.hasOwn(PARTY, g);

export type Msg = Record<string, unknown>;
/** One game's rules for the server. `act` and `tick` change the state in place and say whether anybody needs to hear about it. */
export interface PartyRules<S> {
  start(players: number, o: { teams: number[]; rand: () => number; now: number; opts?: Record<string, string> }): S;
  act(s: S, seat: number, m: Msg, now: number): boolean;
  tick(s: S, now: number): boolean;
  /** The player left the table; the game goes on without them if it can. */
  leave(s: S, seat: number, now: number): void;
  /** What this seat may see: never another player's cards or the word to guess. */
  view(s: S, seat: number, now: number): Msg;
  /** The game is over: who won (empty when nobody did), and whether it ended by its own rules or because people left. */
  result(s: S): { winners: number[]; fair: boolean } | null;
}

export const shuffle = <T>(a: T[], rand: () => number): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Text from the browser: one line, at most `n` characters. */
// eslint-disable-next-line no-control-regex -- control characters are exactly what is removed
export const line = (v: unknown, n: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
