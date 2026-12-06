/** Where players come from, in the admin's words. */
export const SOURCES: Record<string, string> = { invite: 'Запрошення друга', instagram: 'Instagram', threads: 'Threads', facebook: 'Facebook', telegram: 'Telegram', tiktok: 'TikTok', youtube: 'YouTube', x: 'X (Twitter)', reddit: 'Reddit', linkedin: 'LinkedIn', google: 'Пошук Google', search: 'Інший пошук', other: 'Інший сайт', direct: 'Напряму (адреса чи закладка)', unknown: 'Невідомо (до обліку джерел)', '': 'Невідомо (до обліку джерел)' };
export const sourceName = (s: string) => SOURCES[s] ?? s;
/** Seconds as "2 год 5 хв", "7 хв" or "40 с". */
export const span = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} год ${Math.round((s % 3600) / 60)} хв` : s >= 60 ? `${Math.round(s / 60)} хв` : `${Math.round(s)} с`);
/** Age of an account from its creation date. */
export const age = (iso: string) => { const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000); return d < 1 ? 'сьогодні' : d < 31 ? `${d} дн` : d < 365 ? `${Math.floor(d / 30)} міс ${d % 30} дн` : `${Math.floor(d / 365)} р ${Math.floor((d % 365) / 30)} міс`; };
export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
