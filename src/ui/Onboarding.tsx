import { RULES } from '../game/content';
import type { Goal } from '../scene/Engine';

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
