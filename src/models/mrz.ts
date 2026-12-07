/**
 * The machine-readable lines at the foot of the guest card, laid out like an ICAO TD1 card (three lines of 30) with real check digits.
 * The issuer is the bar («BAR»), never a country, so the card cannot pass for a state document.
 */
const UA: Record<string, string> = {
  а: 'A', б: 'B', в: 'V', г: 'H', ґ: 'G', д: 'D', е: 'E', є: 'IE', ж: 'ZH', з: 'Z', и: 'Y', і: 'I', ї: 'I', й: 'I', к: 'K', л: 'L', м: 'M', н: 'N', о: 'O', п: 'P',
  р: 'R', с: 'S', т: 'T', у: 'U', ф: 'F', х: 'KH', ц: 'TS', ч: 'CH', ш: 'SH', щ: 'SHCH', ь: '', ю: 'IU', я: 'IA', ы: 'Y', э: 'E', ъ: '', ё: 'E', '’': '', "'": '',
};
/** Ukrainian (and stray Russian) letters in Latin, the rest of the nickname in A–Z and 0–9; anything else is a filler. */
export const latin = (s: string): string => [...s.toLowerCase()].map((c) => UA[c] ?? c.toUpperCase()).join('').replace(/[^A-Z0-9]/g, '<');
/** The 7-3-1 check digit of ICAO 9303. */
export function check(s: string): string {
  let sum = 0;
  [...s].forEach((c, i) => { const v = c === '<' ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55; sum += v * [7, 3, 1][i % 3]; });
  return String(sum % 10);
}
const fit = (s: string, n: number) => (s + '<'.repeat(n)).slice(0, n);
const ymd = (d: Date) => `${String(d.getFullYear() % 100).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

/** Three lines of 30: card number, expiry, the nickname. The birth date is unknown to the bar, so it stays filler. */
export function mrz(nick: string, number: string, expires: Date): [string, string, string] {
  const no = fit(number.replace(/[^A-Z0-9]/g, ''), 9), one = fit(`I<BAR${no}${check(no)}`, 30);
  const exp = ymd(expires), head = `<<<<<<<<${exp}${check(exp)}BAR`, body = fit(head, 29);
  const two = body + check(`${one.slice(5, 30)}${body.slice(0, 7)}${body.slice(8, 15)}${body.slice(18, 29)}`);
  return [one, two, fit(`${latin(nick || 'GUEST')}<<BARBOSS`, 30)];
}
