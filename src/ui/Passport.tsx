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

/** The ID card the barman asks for. Shown at the end of sign-up and again in the bar. */
export function Passport({ look, passport, details, issued = new Date(), loading = false }: { look: Appearance; passport: Details; details: Pick<ProfileDetails, 'hobbies'>; issued?: Date; loading?: boolean }) {
  const trait = TRAITS.find(([id]) => id === passport.trait), hobbies = details.hobbies.map((h) => HOBBIES.find(([id]) => id === h)?.[1]).filter(Boolean);
  const number = docNumber(look.name || 'guest');
  return (
    <article aria-label="Паспорт гравця" aria-busy={loading} className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border-2 border-[#b8892b]/70 bg-gradient-to-br from-[#f6ecd2] via-[#fbf5e4] to-[#efdfb6] p-3.5 text-[#2a1f14] shadow-[0_10px_30px_rgba(0,0,0,.35)]">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[conic-gradient(from_90deg,#7fd4ff55,#ffd27a55,#ff9ad555,#9affc255,#7fd4ff55)] blur-md" />
      <header className="flex items-center justify-between gap-2 border-b border-[#b8892b]/40 pb-2">
        <div><div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#8a6418]">Соціальний бар · BarBoss</div><h3 className="text-base font-black leading-tight">Посвідчення гостя</h3></div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cherry text-xs font-black text-white" aria-label="Лише для дорослих">18+</span>
      </header>
      <div className="mt-3 grid grid-cols-[104px_1fr] gap-3">
        <div className="grid h-[132px] place-items-center overflow-hidden rounded-xl border border-[#b8892b]/50 bg-[#cfe3e1]">{loading ? <span className="h-8 w-8 animate-spin rounded-full border-2 border-wood/20 border-t-cherry" aria-hidden /> : <Shot of={{ look, frame: 'head' }} className="h-full w-full" />}</div>
        <dl className="grid content-start gap-1.5 text-sm">
          <Row label="Нікнейм" value={look.name || '—'} big />
          <div className="grid grid-cols-2 gap-2"><Row label="Вік" value={passport.age ? String(passport.age) : '—'} /><Row label="Місто" value={passport.city || '—'} /></div>
          <Row label="Характер" value={trait?.[1] ?? '—'} />
        </dl>
      </div>
      {look.pet && (
        <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-[#b8892b]/40 bg-white/40 p-1.5">
          <Shot of={{ pet: look.pet, wear: { hat: look.petHat, scarf: look.petScarf, coat: look.petCoat } }} className="size-12 shrink-0 rounded-lg bg-[#cfe3e1]" />
          <Row label="Улюбленець" value={look.petName?.trim() || 'Без імені'} /><span className="ml-auto pr-1 text-right text-[11px] font-bold text-[#5a4630]">{PETS.find(([id]) => id === look.pet)?.[1]}</span>
        </div>
      )}
      {!!hobbies.length && <p className="mt-2.5 text-xs font-bold text-[#5a4630]"><span className="font-extrabold uppercase tracking-wider text-[#8a6418]">Захоплення · </span>{hobbies.join(', ')}</p>}
      <footer className="mt-3 flex items-end justify-between gap-2 border-t border-dashed border-[#b8892b]/50 pt-2 font-mono text-[11px] font-bold tracking-wider text-[#5a4630]">
        <span>№ {number}</span><span>Видано {dateText(issued)}</span>
      </footer>
      <div aria-hidden className="mt-1 truncate font-mono text-[10px] tracking-[0.18em] text-[#2a1f14]/55">{`P<UKR${(look.name || 'GUEST').toUpperCase().replace(/[^A-Z0-9А-ЯІЇЄҐ]/g, '<')}<<<<<<<<<<<<<<${number}`}</div>
    </article>
  );
}
const Row = ({ label, value, big = false }: { label: string; value: string; big?: boolean }) => (
  <div className="min-w-0"><dt className="text-[10px] font-extrabold uppercase tracking-wider text-[#8a6418]">{label}</dt><dd className={`truncate font-black ${big ? 'text-lg leading-tight' : 'text-sm'}`}>{value}</dd></div>
);
