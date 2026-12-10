import { WEAR, starsText, unpaid } from '../game/wear';
import { nickProblem } from '../game/names';
import type { Profile } from '../net/store';
import { randomNick } from '../game/nickname';
import { Nick } from './Nick';
import { petNameOk, type Appearance } from '../models/look';
import { PETS } from '../models/pets';
import { useState, type ReactNode } from 'react';
import { Builder } from './Builder';
import { BodyFields } from './BodyFields';
import { Companion } from './Companion';
import { Grabber, useSheet } from './Sheet';
import { Shot } from './Shot';
import { Install } from './Install';
import { AchievementsPage, OnTop } from './Achievements';
import { BioField, GoalsField, HobbiesField, PassportFields, SocialsField } from './ProfileFields';
import { ACHIEVEMENT_COUNT, achievements, levelOf, levelTitle, xpOf, type PlayerStats } from '../game/ranks';
import { MAX_GOALS, MAX_HOBBIES, TRAITS, passportReady, type Passport, type ProfileDetails } from '../models/profile';

export type EditorPage = 'hub' | 'look' | 'body' | 'pet' | 'nick' | 'passport' | 'bio' | 'hobbies' | 'goals' | 'socials';
const TITLE: Record<EditorPage, string> = { hub: 'Профіль', look: 'Вигляд', body: 'Тіло', pet: 'Улюбленець', nick: 'Нікнейм', passport: 'Паспорт', bio: 'Опис', hobbies: 'Захоплення', goals: 'Що шукаю', socials: 'Соцмережі' };

const Chev = () => <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-wood/40" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>;
const Back = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;

/** A grouped list, like the settings of a phone: a small title over cells that share one card. */
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title}>
    <h3 className="mb-1.5 px-1 text-xs font-black uppercase tracking-[0.14em] text-wood/55">{title}</h3>
    <div className="divide-y divide-wood/10 overflow-hidden rounded-2xl border border-[var(--edge)] bg-white/70 shadow-[0_1px_0_var(--edge-deep)]">{children}</div>
  </section>
);
const CELL = 'flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-cream-2 active:bg-cream-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cherry';
/** One cell: what it is, what is set now (or what is missing), and a chevron to its page. */
const Cell = ({ label, value, warn = false, onClick }: { label: string; value: string; warn?: boolean; onClick: () => void }) => (
  <button type="button" className={CELL} onClick={onClick}>
    <span className="shrink-0 font-extrabold">{label}</span>
    <span className={`min-w-0 grow truncate text-right text-sm font-semibold ${warn ? 'text-cherry' : 'text-wood/60'}`}>{warn && <span className="sr-only">Потрібно: </span>}{value}</span>
    <Chev />
  </button>
);
const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="grid min-w-0 justify-items-center rounded-xl bg-white/70 px-1 py-2 text-center">
    <b className="max-w-full truncate text-lg font-black tabular-nums leading-tight">{value}</b>
    <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-wood/55">{label}</span>
  </div>
);

/** Who the player is in numbers, on top of the profile. `stats` undefined: the server's counts are not available; null: still loading. */
function Stats({ look, profile, stats }: { look: Appearance; profile: Profile; stats?: PlayerStats | null }) {
  const full = stats ? { ...stats, aura: profile.aura } : null, xp = full ? xpOf(full) : 0, lv = levelOf(xp), part = full ? Math.round(((xp - lv.from) / (lv.to - lv.from)) * 100) : 0;
  const got = full ? achievements(full).filter((a) => a.got).length : null, wait = stats === null ? '…' : '—';
  return (
    <section aria-label="Статистика" aria-busy={stats === null} className="rounded-2xl bg-cream-2 p-3">
      <div className="flex items-center gap-3">
        <span className="size-14 shrink-0 overflow-hidden rounded-full border border-[var(--edge)] bg-white"><Shot of={{ look, frame: 'head' }} className="h-full w-full" /></span>
        <div className="min-w-0 grow">
          <b className="block truncate text-lg font-black leading-tight">{look.name || 'Без імені'}{profile.vip && <span className="ml-1.5 rounded-full bg-cherry px-2 py-0.5 align-middle text-[11px] font-black text-white">VIP</span>}</b>
          <span className="text-sm font-bold text-wood/65">{full ? `Рівень ${lv.level} · ${levelTitle(lv.level)}` : stats === null ? 'Рахую рівень…' : 'Рівень недоступний'}</span>
          {full && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-wood/10" role="progressbar" aria-label="До наступного рівня" aria-valuemin={0} aria-valuemax={100} aria-valuenow={part}><i className="block h-full rounded-full bg-gold" style={{ width: `${part}%` }} /></div>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        <Tile label="Гривні" value={`${profile.wallet}`} />
        <Tile label="Аура" value={`${profile.aura}`} />
        <Tile label="Нагороди" value={got === null ? wait : `${got}/${ACHIEVEMENT_COUNT}`} />
        <Tile label="Днів" value={stats ? `${stats.days}` : wait} />
      </div>
    </section>
  );
}

/**
 * The player's profile: the numbers on top, then grouped cells, each opening a page of its own (look, pet, nickname, passport, bio, hobbies,
 * goals, links). One «Зберегти» saves every page; «Назад» on the profile drops unsaved changes.
 */
export function Editor({ look, profile, details, passport, onPassport, onDetailsChange, busy, onBuy, onChange, onDone, onBack, onAccount, stats, doneLabel = 'Зберегти', start = 'hub' }: {
  look: Appearance; profile: Profile; details: ProfileDetails; passport: Passport; onPassport: (p: Passport) => void; onDetailsChange: (details: ProfileDetails) => void; busy: boolean; onBuy: (item: string) => void; onChange: (a: Appearance) => void; onDone: () => void; onBack: () => void;
  /** Opens «Вхід і збереження». */ onAccount?: () => void; /** The server's counts for the level and achievements: null while loading, undefined when unavailable. */ stats?: PlayerStats | null; doneLabel?: string; /** The page that opens first; «Назад» from it still goes to the profile. */ start?: EditorPage;
}) {
  const { owned } = profile, item = unpaid(look, owned), cost = item ? WEAR[item] : null, sheet = useSheet([46, 70, 92], 1);
  const [page, setPage] = useState<EditorPage>(start), [prizes, setPrizes] = useState(false);
  const nickBad = !!nickProblem(look.name), petBad = !petNameOk(look);
  const pet = look.pet ? `${look.petName?.trim() || 'Без імені'} · ${PETS.find(([id]) => id === look.pet)?.[1] ?? ''}` : 'Немає';
  const pass = passportReady(passport) ? [passport.age, passport.city, TRAITS.find(([id]) => id === passport.trait)?.[1]].filter(Boolean).join(' · ') : 'Додай вік';
  const links = details.socials.filter((s) => s.url).length, got = stats ? achievements({ ...stats, aura: profile.aura }).filter((a) => a.got).length : 0;
  const body: Record<Exclude<EditorPage, 'hub'>, ReactNode> = {
    look: <Builder look={look} owned={owned} onChange={onChange} wallet={profile.wallet} />,
    body: <BodyFields look={look} onChange={onChange} />,
    pet: <div className="grid gap-3"><Companion look={look} owned={owned} onChange={onChange} /></div>,
    nick: <div className="grid gap-2"><Nick value={look.name} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} /><p className="text-xs font-semibold text-wood/60">Нікнейм можна змінювати раз на добу.</p></div>,
    passport: <PassportFields passport={passport} onChange={onPassport} />,
    bio: <BioField details={details} onChange={onDetailsChange} />,
    hobbies: <HobbiesField details={details} onChange={onDetailsChange} />,
    goals: <GoalsField details={details} onChange={onDetailsChange} />,
    socials: <SocialsField details={details} onChange={onDetailsChange} />,
  };
  return (
    <section aria-label={TITLE[page]} style={innerWidth < 768 ? sheet.style : undefined} className="panel absolute z-10 flex flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 inset-x-0 bottom-0 !rounded-b-none !rounded-t-3xl md:inset-x-auto md:right-5 md:top-5 md:bottom-5 md:!h-auto md:w-[410px] md:!rounded-3xl md:p-4">
      <Grabber handle={sheet.handle} />
      <header className="flex items-center gap-2">
        <button className="hud-key shrink-0" aria-label={page === 'hub' ? 'Закрити профіль' : 'До профілю'} onClick={() => (page === 'hub' ? onBack() : setPage('hub'))}><Back /></button>
        <h2 className="text-xl font-black">{TITLE[page]}</h2>
      </header>
      <div key={page} className="scroll-y flex min-h-0 flex-1 flex-col gap-4 pb-1">
        {page === 'hub' ? <>
          <Stats look={look} profile={profile} stats={stats} />
          <Group title="Герой">
            <Cell label="Вигляд" value={item ? 'Є неоплачена річ' : 'Одяг, зачіска, колір'} warn={!!item} onClick={() => setPage('look')} />
            <Cell label="Тіло" value={look.height || look.build || look.muscle ? 'Своє: зріст, статура, м’язи' : 'Зріст, статура, м’язи, шкіра'} onClick={() => setPage('body')} />
            <Cell label="Улюбленець" value={petBad ? 'Перевір ім’я' : pet} warn={petBad} onClick={() => setPage('pet')} />
            <Cell label="Нікнейм" value={nickBad ? 'Перевір нікнейм' : look.name} warn={nickBad} onClick={() => setPage('nick')} />
          </Group>
          <Group title="Про тебе">
            <Cell label="Паспорт" value={pass} warn={!passportReady(passport)} onClick={() => setPage('passport')} />
            <Cell label="Опис" value={details.bio.trim() || 'Порожньо'} onClick={() => setPage('bio')} />
            <Cell label="Захоплення" value={`${details.hobbies.length} з ${MAX_HOBBIES}`} onClick={() => setPage('hobbies')} />
            <Cell label="Що шукаю" value={`${details.goals.length} з ${MAX_GOALS}`} onClick={() => setPage('goals')} />
            <Cell label="Соцмережі" value={links ? `${links} · ${details.share_socials ? 'видно всім' : 'приховано'}` : 'Немає'} onClick={() => setPage('socials')} />
          </Group>
          <Group title="Інше">
            {stats && <Cell label="Досягнення" value={`${got} з ${ACHIEVEMENT_COUNT}`} onClick={() => setPrizes(true)} />}
            {onAccount && <Cell label="Вхід і збереження" value="Пошта, Telegram" onClick={onAccount} />}
            <Install className={CELL}><span className="grow font-extrabold">Додати гру на екран</span><Chev /></Install>
          </Group>
        </> : body[page]}
      </div>
      {item && cost?.stars ? <button className="btn btn-primary" disabled={busy || (profile.stars ?? 0) < cost.stars} onClick={() => onBuy(item)}>{(profile.stars ?? 0) < cost.stars ? `Не вистачає: ${starsText(cost.stars - (profile.stars ?? 0))} із Задзеркалля` : `Купити за ${starsText(cost.stars)}`}</button>
       : item && cost ? <button className="btn btn-primary" disabled={busy || profile.wallet < cost.price || profile.aura < (cost.aura ?? 0)} onClick={() => onBuy(item)}>{profile.aura < (cost.aura ?? 0) ? `Потрібна аура ${cost.aura}` : profile.wallet < cost.price ? `Не вистачає ${cost.price - profile.wallet} ₴` : `Купити за ${cost.price} ₴`}</button>
        : <button className="btn btn-primary" disabled={busy || nickBad || petBad} onClick={onDone}>{busy ? 'Зберігаю…' : doneLabel}</button>}
      {prizes && stats && <OnTop><AchievementsPage stats={{ ...stats, aura: profile.aura }} onClose={() => setPrizes(false)} /></OnTop>}
    </section>
  );
}
