import { isRude } from './names';

/** The guest book in the consumer corner. The player picks one of these five bar scales and rates the bar from 1 to 5 on it. */
export type Scale = 'glass' | 'star' | 'cherry' | 'chili' | 'lime';
export const SCALES: { id: Scale; name: string; one: string; color: string }[] = [
  { id: 'glass', name: 'Келихи', one: 'келих', color: '#c98a1b' },
  { id: 'star', name: 'Зірки', one: 'зірка', color: '#e2a93b' },
  { id: 'cherry', name: 'Вишні', one: 'вишня', color: '#b3123d' },
  { id: 'chili', name: 'Перчини', one: 'перчина', color: '#d4351c' },
  { id: 'lime', name: 'Лайми', one: 'лайм', color: '#5f9a1e' },
];
/** What each step on a scale means, so the number is never only a count of icons. */
export const STEPS = ['Погано', 'Так собі', 'Нормально', 'Добре', 'Відмінно'] as const;
export const NOTE_MAX = 140;

export interface Review { nick: string; scale: Scale; rating: number; note: string; at: string; me: boolean }
export interface Mine { scale: Scale; rating: number; note: string }
export interface Book { count: number; avg: number; entries: Review[]; mine: Mine | null }

export const isScale = (v: unknown): v is Scale => SCALES.some((s) => s.id === v);

export type ReviewProblem = 'bad_review' | 'review_rude' | 'review_link';
/** What is wrong with a note, if anything. A note may be empty. Links are refused like everywhere else in the bar. */
export function reviewProblem(note: unknown): ReviewProblem | null {
  if (note === undefined || note === null || note === '') return null;
  if (typeof note !== 'string' || note.trim().length > NOTE_MAX) return 'bad_review';
  if (/https?:|www\.|t\.me\/|@\w|\.(com|ua|net|org|bar|me|io)\b/i.test(note)) return 'review_link';
  return isRude(note) ? 'review_rude' : null;
}
