import { HOBBIES, TRAITS, type Passport as Details, type ProfileDetails } from '../models/profile';
import type { Appearance } from '../models/look';
import { PETS } from '../models/pets';
import { Shot } from './Shot';

/** A number that looks official but is only a fingerprint of the nickname. */
export function docNumber(nick: string): string {
  let h = 2166136261;
  for (const ch of nick.toLowerCase()) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0;
  return `BB${String(h % 1e8).padStart(8, '0')}`;
}
const dateText = (d: Date) => d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** The ID card the barman asks for. Shown as the last step of sign-up and again in the bar. `telegram` is a proved account (never a typed one). */
export function Passport({ look, passport, details, issued = new Date(), loading = false, telegram = null }: { look: Appearance; passport: Details; details: Pick<ProfileDetails, 'hobbies'>; issued?: Date; loading?: boolean; telegram?: string | null }) {
  const trait = TRAITS.find(([id]) => id === passport.trait), hobbies = details.hobbies.map((h) => HOBBIES.find(([id]) => id === h)?.[1]).filter(Boolean);
  const number = docNumber(look.name || 'guest');
  return (
    <article aria-label="Паспорт гравця" aria-busy={loading} className="relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[22px] border-2 border-[#b8892b]/80 bg-gradient-to-br from-[#f6ecd2] via-[#fbf5e4] to-[#ead8a8] text-[#2a1f14] shadow-[0_14px_34px_rgba(0,0,0,.4),inset_0_0_0_5px_rgba(255,255,255,.35)]">
      <div aria-hidden className="h-2 bg-[linear-gradient(90deg,#1f5fbf_50%,#f2c230_50%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[.13] [background:repeating-radial-gradient(circle_at_85%_20%,#8a6418_0_1px,transparent_1px_7px)]" />
      <div aria-hidden className="pointer-events-none absolute -right-12 top-10 h-40 w-40 rounded-full bg-[conic-gradient(from_90deg,#7fd4ff66,#ffd27a66,#ff9ad566,#9affc266,#7fd4ff66)] blur-md" />
      <div className="relative p-4 pt-3">
        <header className="flex items-center justify-between gap-2 border-b border-[#b8892b]/45 pb-2.5">
          <div><div className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#8a6418]">Соціальний бар · BarBoss</div><h3 className="text-lg font-black leading-tight">Посвідчення гостя</h3></div>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cherry text-sm font-black text-white ring-2 ring-white/60" aria-label="Лише для дорослих">18+</span>
        </header>
        <div className="mt-3 grid grid-cols-[108px_1fr] gap-3.5">
          <div className="relative grid h-[136px] place-items-center overflow-hidden rounded-xl border-2 border-[#b8892b]/55 bg-[#cfe3e1] shadow-inner">
            {loading ? <span className="h-8 w-8 animate-spin rounded-full border-2 border-wood/20 border-t-cherry" aria-hidden /> : <Shot of={{ look, frame: 'head' }} className="h-full w-full" />}
            <span aria-hidden className="absolute bottom-1 right-1 rounded bg-white/70 px-1 font-mono text-[8px] font-black tracking-widest text-[#8a6418]">BB</span>
          </div>
          <dl className="grid content-start gap-2 text-sm">
            <Row label="Нікнейм" value={look.name || '—'} big />
            <div className="grid grid-cols-[auto_1fr] gap-3"><Row label="Вік" value={passport.age ? String(passport.age) : '—'} /><Row label="Місто" value={passport.city || '—'} /></div>
            <Row label="Характер" value={trait?.[1] ?? '—'} />
          </dl>
        </div>
        {look.pet && (
          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[#b8892b]/40 bg-white/45 p-1.5">
            <Shot of={{ pet: look.pet, wear: { hat: look.petHat, scarf: look.petScarf, coat: look.petCoat } }} className="size-12 shrink-0 rounded-lg bg-[#cfe3e1]" />
            <Row label="Улюбленець" value={look.petName?.trim() || 'Без імені'} /><span className="ml-auto pr-1 text-right text-[11px] font-bold text-[#5a4630]">{PETS.find(([id]) => id === look.pet)?.[1]}</span>
          </div>
        )}
        {!!hobbies.length && <p className="mt-3 text-xs font-bold leading-snug text-[#5a4630]"><span className="font-extrabold uppercase tracking-wider text-[#8a6418]">Захоплення · </span>{hobbies.join(', ')}</p>}
        {telegram && <p className="mt-1.5 text-xs font-bold text-[#5a4630]"><span className="font-extrabold uppercase tracking-wider text-[#8a6418]">Telegram · </span>@{telegram} <span className="text-[#2d7a46]">перевірено</span></p>}
        <footer className="mt-3.5 flex items-end justify-between gap-2 border-t border-dashed border-[#b8892b]/55 pt-2.5 font-mono text-[11px] font-bold tracking-wider text-[#5a4630]">
          <div className="grid gap-0.5"><span>№ {number}</span><span>Видано {dateText(issued)}</span></div>
          <svg viewBox="0 0 64 64" className="size-14 -rotate-12 text-cherry/80" aria-hidden><polygon points="32.0,4.0 51.6,12.4 60.0,32.0 51.6,51.6 32.0,60.0 12.4,51.6 4.0,32.0 12.4,12.4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="miter" /><polygon points="32.0,10.0 47.4,16.6 54.0,32.0 47.4,47.4 32.0,54.0 16.6,47.4 10.0,32.0 16.6,16.6" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" /><text x="32" y="30" textAnchor="middle" fontSize="9" fontWeight="900" fill="currentColor">BAR</text><text x="32" y="41" textAnchor="middle" fontSize="9" fontWeight="900" fill="currentColor">BOSS</text></svg>
        </footer>
        <div aria-hidden className="mt-1 truncate font-mono text-[10px] tracking-[0.18em] text-[#2a1f14]/55">{`P<UKR${(look.name || 'GUEST').toUpperCase().replace(/[^A-Z0-9А-ЯІЇЄҐ]/g, '<')}<<<<<<<<<<<<<<${number}`}</div>
      </div>
    </article>
  );
}
const Row = ({ label, value, big = false }: { label: string; value: string; big?: boolean }) => (
  <div className="min-w-0"><dt className="text-[10px] font-extrabold uppercase tracking-wider text-[#8a6418]">{label}</dt><dd className={`truncate font-black ${big ? 'text-lg leading-tight' : 'text-sm'}`}>{value}</dd></div>
);
