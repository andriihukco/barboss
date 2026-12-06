import type { Reward } from './content';

/** Games for a company at one table. The server keeps each table; these are the rules both sides share. */
export type PartyGame = 'durak' | 'words' | 'phone';
export const PARTY: Record<PartyGame, { title: string; help: string; min: number; max: number; teams: boolean; reward: Reward | null }> = {
  durak: { title: 'Дурак', help: 'Підкидний, 36 карт. Хто перший скине всі карти, той виграв', min: 2, max: 6, teams: false, reward: 'durak_win' },
  words: { title: 'Поясни слово', help: 'Пояснюйте слово своїй команді, не називаючи його. 60 секунд на хід', min: 4, max: 10, teams: true, reward: 'words_win' },
  phone: { title: 'Зіпсований телефон', help: 'Пишіть фразу, малюйте чужу, вгадуйте малюнок. Наприкінці дивимося, що вийшло', min: 3, max: 10, teams: false, reward: null },
};
export const isParty = (g: unknown): g is PartyGame => typeof g === 'string' && Object.hasOwn(PARTY, g);

export type Msg = Record<string, unknown>;
/** One game's rules for the server. `act` and `tick` change the state in place and say whether anybody needs to hear about it. */
export interface PartyRules<S> {
  start(players: number, o: { teams: number[]; rand: () => number; now: number }): S;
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
