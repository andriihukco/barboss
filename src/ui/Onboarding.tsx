import { useEffect, useState } from 'react';
import { NICK_MAX, nickProblem } from '../game/names';
import { randomNick } from '../game/nickname';
import { has, randomOwned } from '../game/wear';
import { Dice, Nick } from './Nick';
import { Grabber, useSheet } from './Sheet';
import { OUTFITS, type Appearance, type Gender } from '../models/look';
import { RULES } from '../game/content';
import type { Goal } from '../scene/Engine';
import { Companion } from './Companion';
import { Pick } from './Editor';
import { ProfileFields } from './ProfileFields';
import type { ProfileDetails } from '../models/profile';

const ABOUT: [string, string][] = [
  ['Твій герой', 'Створи персонажа: вишиванка, зачіска, окуляри й улюбленець. Ім’я бачать усі гості.'],
  ['Живий бар', 'Наливай коктейлі, танцюй, сідай за столики й знайомся з іншими гравцями в реальному часі.'],
  ['Караоке та ігри', 'Співай улюблені пісні зі словами на екрані, грай у кубики, армрестлінг та автомати.'],
  ['Дбай про себе', 'Спрага, енергія, настрій і здоров’я. Тут усе як у житті, але гроші вигадані.'],
];

export function Title({ onStart }: { onStart: () => void }) {
  return (
    <aside className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#171310]/95 via-[#171310]/82 to-[#171310]/30 px-6 pb-8 pt-24 text-cream md:px-12 md:pb-10 lg:inset-y-0 lg:left-auto lg:right-0 lg:flex lg:w-[min(400px,34vw)] lg:flex-col lg:justify-center lg:border-l lg:border-white/15 lg:bg-[#171310]/90 lg:px-8 lg:py-10 lg:backdrop-blur-xl">
      <div className="mb-5 text-xs font-extrabold uppercase tracking-[0.22em] text-[#e2a93b]">Соціальний бар · 2030s</div>
      <h1 className="-ml-3 md:-ml-6 lg:ml-0"><img src="/logo-barboss.webp" width={1000} height={352} alt="BarBoss" className="w-[min(30rem,86vw)] drop-shadow-[0_0_24px_rgba(28,140,255,.35)] lg:w-full" /></h1>
      <p className="mt-2 max-w-md text-base font-bold opacity-90 md:text-lg">Український онлайн-бар для живих зустрічей, музики та вечорів із друзями.</p>
      <div className="mt-6 grid gap-3">
        {ABOUT.map(([title, detail], i) => <div key={title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e2a93b]/15 text-sm font-black text-[#f1c86b]">0{i + 1}</span>
          <div><h2 className="font-extrabold">{title}</h2><p className="mt-0.5 text-sm leading-snug text-cream/75">{detail}</p></div>
        </div>)}
      </div>
      <p className="mt-5 text-xs leading-relaxed text-cream/60">18+ · Гроші в грі вигадані. Ім’я героя обираєш ти; особисті дані не потрібні.</p>
      <button className="btn btn-primary mt-6 !min-h-14 !px-7 text-lg lg:mt-8" onClick={onStart}>Створити героя й зайти</button>
    </aside>
  );
}

const RULES_KEY = 'try-vyshni-rules';
export const readRules = () => { try { return localStorage.getItem(RULES_KEY) === '1'; } catch { return false; } };
export const saveRules = () => { try { localStorage.setItem(RULES_KEY, '1'); } catch { /* private mode: asked again next time */ } };
/** Nobody gets in without agreeing, so there is no way to close this. */
export function Rules({ onAccept }: { onAccept: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/60 md:items-center md:p-4">
      <section role="dialog" aria-modal="true" aria-label="Правила спільноти" className="panel flex max-h-[94dvh] w-full max-w-[460px] flex-col !rounded-b-none px-5 pb-5 pt-3 md:!rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-wood/20 md:hidden" />
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-cherry text-lg font-black text-white ring-4 ring-cherry/20" aria-label="Лише для дорослих">18+</span>
          <div><h2 className="text-2xl font-black leading-tight">Правила бару</h2><p className="text-sm font-bold text-wood/70">Тут грають живі люди</p></div>
        </div>
        <ul className="scroll-y my-4 min-h-0 space-y-2.5">
          {RULES.map(([t, d, icon]) => (
            <li key={t} className="flex items-center gap-3 rounded-2xl bg-cream-2 p-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-wood text-gold"><svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon} /></svg></span>
              <div className="leading-snug"><b>{t}</b><div className="text-sm text-wood/75">{d}</div></div>
            </li>
          ))}
        </ul>
        <button className="btn btn-primary !min-h-13 text-lg" onClick={onAccept}>Погоджуюсь</button>
        <p className="mt-2 text-center text-xs font-bold text-wood/60">За порушення профіль можуть заблокувати</p>
      </section>
    </div>
  );
}

const Venus = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="12" cy="9" r="5" /><path d="M12 14v7M9 18h6" /></svg>;
const Mars = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="10" cy="14" r="5" /><path d="M14 10l6-6M15 4h5v5" /></svg>;
const Pen = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" /></svg>;
const Check = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.500 4.500L19 7" /></svg>;

/** First look in the bar: a bottom sheet on a phone, a card on the side of a computer. The hero stays visible above it. */
export function QuickLook({ look, owned, details, onDetailsChange, onChange, onMore, onDone }: { look: Appearance; owned: string[]; details: ProfileDetails; onDetailsChange: (details: ProfileDetails) => void; onChange: (a: Appearance) => void; onMore: () => void; onDone: () => void }) {
  const [tab, setTab] = useState<'outfit' | 'pet' | 'profile'>('outfit'), [spin, setSpin] = useState(0), problem = nickProblem(look.name), ok = !problem;
  const roll = (g: Gender) => { setSpin((n) => n + 1); onChange({ ...randomOwned(owned, look.name, g), pet: look.pet }); };
  // A new player starts with a ready name; the dice gives another one.
  useEffect(() => { if (!look.name) onChange({ ...look, name: randomNick() }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sheet = useSheet([34, 60, 90], 1);
  const outfits = OUTFITS[look.gender].filter(([id]) => has(owned, `outfit:${id}`));
  return (
    <section role="dialog" aria-label="Мій герой" style={innerWidth < 768 ? sheet.style : undefined} className="panel absolute inset-x-0 bottom-0 z-10 flex flex-col !rounded-b-none !rounded-t-3xl pt-1 md:!h-auto md:max-h-[88dvh] md:inset-x-auto md:bottom-auto md:right-8 md:top-1/2 md:max-h-[88dvh] md:w-[380px] md:-translate-y-1/2 md:!rounded-3xl md:pt-4">
      <Grabber handle={sheet.handle} />
      <header className="flex items-center justify-between gap-2 px-4 pb-2 md:px-5"><h2 className="text-xl font-black">Мій герой</h2></header>
      <div className="scroll-y grid min-h-0 gap-3 px-4 pb-3 md:px-5">
        <div>
          <Nick value={look.name} onChange={(name) => onChange({ ...look, name })} onEnter={ok ? onDone : undefined} dice={() => onChange({ ...look, name: randomNick() })} />
          <p className={`mt-1 flex items-center gap-1 text-xs font-bold ${ok ? 'text-leaf' : 'text-wood/60'}`} aria-live="polite">{ok ? <><Check /> Гарне ім’я · {look.name.length}/{NICK_MAX}</> : <span className="sr-only">Ім’я не підходить</span>}</p>
        </div>
        <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-2" role="group" aria-label="Герой">
          {([['female', Venus, 'Жінка'], ['male', Mars, 'Чоловік']] as const).map(([g, Icon, t]) => <button key={g} className="chip inline-flex items-center justify-center gap-1.5 !min-h-11" aria-pressed={look.gender === g} onClick={() => look.gender !== g && roll(g)}><Icon />{t}</button>)}
          <button className="btn btn-ghost !min-h-11 !w-12 !px-0 text-cherry" aria-label="Інший вигляд" title="Інший вигляд" onClick={() => roll(look.gender)}><span key={spin} className="inline-block motion-safe:animate-[spin_0.45s_ease-out]"><Dice /></span></button>
          <button className="btn btn-ghost !min-h-11 !w-12 !px-0" aria-label="Змінити деталі" title="Змінити деталі" onClick={onMore}><Pen /></button>
        </div>
        <div role="tablist" aria-label="Що змінити" className="grid grid-cols-3 gap-1 rounded-xl bg-cream-2 p-1">
          {([['outfit', 'Одяг'], ['pet', 'Улюбленець'], ['profile', 'Профіль']] as const).map(([id, t]) => <button key={id} role="tab" aria-selected={tab === id} className={`min-h-10 rounded-lg text-sm font-extrabold ${tab === id ? 'bg-white shadow' : 'text-wood/70'}`} onClick={() => setTab(id)}>{t}</button>)}
        </div>
        {tab === 'outfit'
          ? <div className="grid grid-cols-3 gap-2">{outfits.map(([id, label]) => <Pick key={id} look={look} field="outfit" id={id} label={label} owned={owned} onChange={onChange} />)}</div>
          : tab === 'pet' ? <Companion look={look} owned={owned} onChange={onChange} />
            : <section>
              <h3 className="mb-1 text-base font-black">Трохи більше про тебе</h3>
              <p className="mb-3 text-xs font-semibold text-wood/65">Необов’язково. Опис і захоплення бачать гості твоєї зали; посилання — лише якщо дозволиш.</p>
              <ProfileFields details={details} onChange={onDetailsChange} />
            </section>}
      </div>
      <footer className="border-t border-[var(--edge)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
        <button className="btn btn-primary w-full !min-h-14 text-lg" disabled={!ok} onClick={onDone}>Грати</button>
      </footer>
    </section>
  );
}

const GUIDE: [Goal, string, string][] = [
  ['enter', 'Зайдіть до бару', 'Натисніть на червоні двері або йдіть клавішами WASD.'],
  ['drink', 'Замовте коктейль', 'Натисніть на барну стійку.'],
  ['talk', 'Познайомтеся з кимось', 'Натисніть на гостя, а тоді «Поговорити».'],
  ['serve', 'Заробіть перші гривні', 'Натисніть на стійку, а тоді «Стати за стійку».'],
];
const KEY = 'try-vyshni-guide';
export const readGuide = (): Goal[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Goal[]; } catch { return []; } };
export const saveGuide = (done: Goal[]) => localStorage.setItem(KEY, JSON.stringify(done));
export const ALL_GOALS = GUIDE.map(([g]) => g);
export const nextGoal = (done: Goal[]) => ALL_GOALS.find((g) => !done.includes(g)) ?? null;

export function Guide({ goal, onSkip }: { goal: Goal; onSkip: () => void }) {
  const i = ALL_GOALS.indexOf(goal);
  return (
    <aside className="panel absolute left-1/2 top-[76px] z-10 w-[min(420px,calc(100%-24px))] -translate-x-1/2 px-4 py-3 lg:top-3" aria-live="polite">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1"><b className="text-lg leading-tight">{GUIDE[i][1]}</b><p className="text-sm font-bold text-wood/75">{GUIDE[i][2]}</p></div>
        <button className="chip shrink-0" onClick={onSkip}>Пропустити</button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1" aria-label={`Крок ${i + 1} з 4`}>{ALL_GOALS.map((g, n) => <span key={g} className={`h-1 rounded-full ${n <= i ? 'bg-cherry' : 'bg-cream-2'}`} />)}</div>
    </aside>
  );
}
