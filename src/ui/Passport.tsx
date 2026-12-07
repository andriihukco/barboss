import { TRAITS, type Passport as Details, type ProfileDetails } from '../models/profile';
import type { Appearance } from '../models/look';
import { PETS } from '../models/pets';
import { mrz } from '../models/mrz';
import { Shot } from './Shot';

/** A number that looks official but is only a fingerprint of the nickname. */
export function docNumber(nick: string): string {
  let h = 2166136261;
  for (const ch of nick.toLowerCase()) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0;
  return `BB${String(h % 1e8).padStart(8, '0')}`;
}
const dateText = (d: Date) => d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
/** The card is good for five years, as plastic cards usually are. */
const expiry = (d: Date) => new Date(d.getFullYear() + 5, d.getMonth(), d.getDate());

/** Security print drawn once: a rosette of thin looping curves (guilloche) and waves across the card, the way banknotes and ID cards are printed. */
const ROSETTE = (() => {
  const out: string[] = [];
  for (let k = 0; k < 6; k++) {
    const pts: string[] = [], R = 34 + k * 3, r = 9 + k, d = 18 - k;
    for (let i = 0; i <= 720; i++) {
      const t = (i / 720) * Math.PI * 2 * 3, x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t), y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      pts.push(`${(x + 272).toFixed(1)},${(y + 104).toFixed(1)}`);
    }
    out.push(pts.join(' '));
  }
  return out;
})();
const WAVES = Array.from({ length: 14 }, (_, k) => {
  const pts: string[] = [];
  for (let x = 0; x <= 340; x += 4) pts.push(`${x},${(96 + k * 5 + Math.sin(x / 19 + k * 0.6) * 4 + Math.sin(x / 53) * 6).toFixed(1)}`);
  return pts.join(' ');
});
const Print = () => (
  <svg className="idc-print" viewBox="0 0 340 214" preserveAspectRatio="none" aria-hidden>
    {WAVES.map((p, i) => <polyline key={`w${i}`} points={p} fill="none" stroke={i % 2 ? '#7a9aa3' : '#c9a3ae'} strokeWidth=".35" />)}
    {ROSETTE.map((p, i) => <polyline key={`r${i}`} points={p} fill="none" stroke={i % 2 ? '#b3123d' : '#2f6f7a'} strokeWidth=".3" opacity=".4" />)}
    {/* Microtext: a line of tiny repeated words that reads as a rule until you look closely. */}
    <text x="0" y="43" fontSize="2.6" fill="#8a6a72" letterSpacing=".2">{'BARBOSS · КАРТКА ГОСТЯ · '.repeat(18)}</text>
    <text x="0" y="161.5" fontSize="2.6" fill="#8a6a72" letterSpacing=".2">{'BARBOSS · GUEST CARD · '.repeat(18)}</text>
  </svg>
);

/**
 * The bar's guest card: an ID-1 plastic card (85.6 × 54 mm) with the security print, the photo and its faded ghost, a signature and the
 * machine-readable lines. It belongs to the bar, so there are no state symbols. Shown as the last step of sign-up and again in the bar.
 * `telegram` is a proved account (never a typed one).
 */
export function Passport({ look, passport, issued = new Date(), loading = false, telegram = null }: { look: Appearance; passport: Details; details?: Pick<ProfileDetails, 'hobbies'>; issued?: Date; loading?: boolean; telegram?: string | null }) {
  const trait = TRAITS.find(([id]) => id === passport.trait)?.[1], nick = look.name || '', number = docNumber(nick || 'guest'), ends = expiry(issued);
  const pet = look.pet ? `${look.petName?.trim() || 'Без імені'} · ${PETS.find(([id]) => id === look.pet)?.[1] ?? ''}` : '';
  const lines = mrz(nick, number, ends);
  // Fields go two to a row; with an odd number of them the character takes a whole row, so the dates always share the last one.
  const characterWide = (5 + (pet ? 1 : 0) + (telegram ? 1 : 0)) % 2 === 1;
  return (
    <article className="idc" aria-label="Картка гостя BarBoss" aria-busy={loading}>
      <Print />
      <header className="idc-head">
        <b className="idc-brand">BARBOSS</b>
        <span className="idc-title">КАРТКА ГОСТЯ<small>GUEST CARD</small></span>
        <span className="idc-age" aria-label="Лише для дорослих">18+</span>
      </header>
      <div className="idc-photo">{loading ? <span className="idc-spin" aria-hidden /> : <Shot of={{ look, frame: 'head' }} className="h-full w-full" />}</div>
      <dl className="idc-fields">
        <Field ua="Прізвисько" en="Nickname" value={nick || '—'} big />
        <Field ua="Місто" en="City" value={passport.city || '—'} />
        <Field ua="Вік" en="Age" value={passport.age ? String(passport.age) : '—'} />
        <Field ua="Характер" en="Character" value={trait ?? '—'} wide={characterWide} />
        {pet && <Field ua="Улюбленець" en="Pet" value={pet} />}
        {telegram && <Field ua="Telegram" en="Verified" value={`@${telegram}`} tick />}
        <Field ua="Видано" en="Issued" value={dateText(issued)} mono />
        <Field ua="Дійсна до" en="Expiry" value={dateText(ends)} mono />
      </dl>
      <span className="idc-no" aria-label={`Номер картки ${number}`}>{number}</span>
      <div className="idc-ghost" aria-hidden>{!loading && <Shot of={{ look, frame: 'head' }} className="h-full w-full" />}</div>
      <span className="idc-ovd" aria-hidden />
      <span className="idc-sign" aria-hidden>{nick}</span>
      <pre className="idc-mrz" aria-hidden>{lines.join('\n')}</pre>
    </article>
  );
}
const Field = ({ ua, en, value, big = false, mono = false, tick = false, wide = false }: { ua: string; en: string; value: string; big?: boolean; mono?: boolean; tick?: boolean; wide?: boolean }) => (
  <div className={`idc-field ${big || wide ? 'wide' : ''}`}>
    <dt>{ua} <i>/ {en}</i></dt>
    <dd className={`${big ? 'big' : ''} ${mono ? 'mono' : ''}`}>{value}{tick && <svg viewBox="0 0 24 24" aria-label="перевірено" role="img"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>}</dd>
  </div>
);
