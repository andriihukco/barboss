import { ApiError, post } from './api';

/** Telegram through the login bot: the page opens t.me/<bot>?start=<code>; the player presses Start in the app; the page asks how it went. */
export type TgKind = 'link' | 'signin';
export interface TgTicket { url: string; code: string; poll: string }
export type TgCheck = { state: 'wait' | 'expired' } | { state: 'error'; error: string } | { state: 'done'; profile?: object; switched?: boolean };

export const tgStart = (kind: TgKind) => post<TgTicket>('telegram/start', { kind });
export const tgCheck = (t: TgTicket) => post<TgCheck>('telegram/check', { code: t.code, poll: t.poll });

export const TG_WORDS: Record<string, string> = {
  telegram_taken: 'Цей Telegram уже прив’язаний до іншого героя. Спершу відв’яжи його там.',
  telegram_unknown: 'До цього Telegram ще не прив’язаний жоден герой. Створи героя й підключи Telegram у ньому.',
  telegram_denied: 'Вхід скасовано в Telegram.',
  telegram_failed: 'Не вдалося підключити Telegram. Спробуй ще раз.',
  telegram_off: 'Прив’язка Telegram ще не налаштована.',
  expired: 'Посилання застаріло. Натисни ще раз.',
  too_fast: 'Забагато спроб. Зачекай хвилину.',
  no_auth: 'Спочатку зайди в бар.',
  offline: 'Немає зв’язку з сервером.',
};
export const tgWords = (e: unknown) => TG_WORDS[e instanceof ApiError ? e.code : 'offline'] ?? TG_WORDS.offline;
