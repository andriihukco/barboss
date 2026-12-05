/** Nicknames: 4–25 characters, can include Latin/Cyrillic letters, digits, and special characters (#@?'_), not starting with a digit or special char. The server checks them too. */
const FORM = /^[a-z\u0400-\u04ff][a-z0-9\u0400-\u04ff#@?'_]{3,24}$/i;
export const NICK_MAX = 25;

/** Never allowed, wherever they stand in the name. */
const ANYWHERE = ['xuy', 'xui', 'khuy', 'khui', 'huilo', 'huylo', 'huesos', 'nahuy', 'nahui', 'pohuy', 'pohui', 'ohuen', 'ahuen', 'pizd', 'pyzd', 'yeban', 'yoban', 'eblan', 'zaeb', 'zayeb', 'vyeb', 'dolboeb', 'dolboyeb', 'dolbayeb', 'dolbaeb', 'blyad', 'bliad', 'blyat', 'bliat', 'mudak', 'mudyl', 'gandon', 'hondon', 'handon', 'pidor', 'pidar', 'pidaras', 'zalupa', 'shlyuh', 'shluha', 'shlyukh', 'drochi', 'drochy', 'fuck', 'bullshit', 'nigger', 'nigga', 'faggot', 'bitch', 'whore', 'asshole', 'hitler', 'gitler', 'zigheil', 'siegheil'];
/** Allowed as a part of a longer word (Asuka, Dickens), but not alone. */
const ALONE = ['huy', 'hui', 'huj', 'eb', 'yob', 'ebat', 'yebat', 'ebal', 'yebal', 'suka', 'suki', 'suchka', 'cyka', 'kurva', 'kurwa', 'zhyd', 'zhid', 'chmo', 'zhopa', 'jopa', 'sraka', 'govno', 'gavno', 'hivno', 'hovno', 'minet', 'sperma', 'pedik', 'shit', 'cunt', 'dick', 'cock', 'pussy', 'slut', 'penis', 'vagina', 'porn', 'rape', 'rapist', 'retard', 'nazi', 'heil', 'kkk'];
const RESERVED = ['admin', 'administrator', 'moderator', 'barboss', 'support', 'system', 'barmen', 'bartender', 'адмін', 'адміністратор', 'модератор', 'барбос', 'бармен', 'підтримка'];
/** Cyrillic is read in Latin letters too, so one list of rude words covers both alphabets. */
const TR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'yu', я: 'ya', ы: 'y', э: 'e', ъ: '', ё: 'yo' };
const CYR = /[\u0400-\u04ff]/;
const latin = (s: string, alt: boolean) => [...s].map((c) => { const l = c.toLowerCase(), t = TR[l]; if (t === undefined) return c; const r = alt ? (l === 'х' ? 'x' : l === 'и' ? 'i' : t) : t; return c === l ? r : r.charAt(0).toUpperCase() + r.slice(1); }).join('');
const DIGITS: Record<string, string> = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 6: 'b', 7: 't', 8: 'b', 9: 'g' };

/** Letters may be repeated: "fuuuck" is still the same word. */
const loose = (words: string[]) => words.map((w) => [...w].map((c) => `${c}+`).join('')).join('|');
const bad = new RegExp(loose(ANYWHERE)), alone = new RegExp(`^(?:${loose(ALONE)})$`);

function rude(nick: string): boolean {
  const low = nick.toLowerCase();
  if (low.includes('1488')) return true;
  const words = nick.split(/_+|(?<=[a-z0-9])(?=[A-Z])/).map((w) => w.toLowerCase());
  // "1" may stand for "i" or for "l".
  for (const one of ['i', 'l']) {
    const read = (w: string) => w.replace(/\d/g, (d) => (d === '1' ? one : DIGITS[d] ?? ''));
    if (bad.test(read(low.replaceAll('_', ''))) || [low.replaceAll('_', ''), ...words].some((w) => alone.test(read(w)) || alone.test(w.replace(/^\d+|\d+$/g, '')))) return true;
  }
  return bad.test(low.replace(/[_\d]/g, ''));
}
/** True for a rude word in either alphabet. Used for nicknames and for pet names, which have no length rule of their own. */
export const isRude = (text: string): boolean => { const t = text.trim().replace(/[\s-]+/g, '_'); return rude(t) || (CYR.test(t) && (rude(latin(t, false)) || rude(latin(t, true)))); };
export type NickProblem = 'nick_form' | 'nick_rude' | 'nick_reserved';
export function nickProblem(nick: unknown): NickProblem | null {
  if (typeof nick !== 'string' || !FORM.test(nick)) return 'nick_form';
  if (RESERVED.includes(nick.toLowerCase().replace(/[_\d#@?']/g, ''))) return 'nick_reserved';
  return isRude(nick) ? 'nick_rude' : null;
}
