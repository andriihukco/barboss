import { useEffect, useState } from 'react';
import { randomNick } from '../game/nickname';
import type { Appearance } from '../models/look';
import { Builder, LookBar, Suits } from './Builder';
import { Nick } from './Nick';
import { Grabber, useSheet } from './Sheet';
import { Shot } from './Shot';
import { useNickCheck } from './useNickCheck';

/** Three steps and the player is in: a name, a look, and the door. Everything else is filled in later from the hero editor. */
export const STEPS = ['Нікнейм', 'Образ', 'Вхід'] as const;
export type Step = 0 | 1 | 2;

const Back = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;
const Title = ({ children, hint }: { children: string; hint: string }) => <div><h2 className="text-xl font-black leading-tight">{children}</h2><p className="mt-0.5 text-sm font-semibold text-wood/70">{hint}</p></div>;

/**
 * The first visit, one question at a time. A bottom sheet on a phone, a card at the side on a computer; the hero stays visible next to it.
 * The name is checked in the background, so nobody waits for it. The only paperwork is the confirmation of 18+.
 */
export function Onboard({ look, owned, ownNick, adult: known = false, busy = false, step: first = 0, onChange, onStep, onDone }: {
  look: Appearance; owned: string[]; ownNick: string | null; /** Already confirmed on this account. */ adult?: boolean; busy?: boolean; step?: Step;
  onChange: (a: Appearance) => void; onStep?: (s: Step) => void; onDone: () => void;
}) {
  const [step, setStep] = useState<Step>(first), [detail, setDetail] = useState(false), [adult, setAdult] = useState(known), nick = useNickCheck(look.name, ownNick), sheet = useSheet([40, 66, 92], 1);
  const go = (s: Step) => { setStep(s); onStep?.(s); };
  // A new player starts with a ready name; the dice gives another one.
  useEffect(() => { if (!look.name) onChange({ ...look, name: randomNick() }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const taken = nick === 'taken';
  // Only "free", "checking" and "offline" let the name pass: the server asks once more when the hero is saved.
  const ok = [nick !== 'short' && nick !== 'bad' && !taken, true, adult && !taken][step];
  const next = () => (step === 2 ? onDone() : go((step + 1) as Step));
  return (
    <section role="dialog" aria-label={`Створення героя: ${STEPS[step]}`} style={innerWidth < 768 ? sheet.style : undefined} className="panel absolute inset-x-0 bottom-0 z-10 flex flex-col !rounded-b-none !rounded-t-3xl pt-1 md:!h-auto md:inset-x-auto md:bottom-auto md:right-8 md:top-1/2 md:max-h-[90dvh] md:w-[400px] md:-translate-y-1/2 md:!rounded-3xl md:pt-4">
      <Grabber handle={sheet.handle} />
      <header className="flex items-center gap-2 px-4 pb-2 md:px-5">
        {step > 0 ? <button className="hud-key shrink-0" aria-label="Назад" onClick={() => go((step - 1) as Step)}><Back /></button> : null}
        <div className="min-w-0 flex-1"><div className="text-xs font-extrabold uppercase tracking-wider text-wood/60">Крок {step + 1} з {STEPS.length}</div>
          <div className="mt-1 grid grid-cols-3 gap-1" aria-hidden>{STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-colors ${i <= step ? 'bg-cherry' : 'bg-cream-2'}`} />)}</div></div>
      </header>
      <div className="scroll-y grid min-h-0 content-start gap-3 px-4 pb-3 md:px-5">
        {taken && step > 0 && <p role="alert" className="rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">Нікнейм «{look.name}» уже зайнятий. <button className="underline" onClick={() => go(0)}>Обрати інший</button></p>}
        {step === 0 && <>
          <Title hint="Його бачитимуть усі в барі. Змінити можна раз на 60 днів.">Як тебе називати?</Title>
          <Nick value={look.name} status={nick} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} onEnter={ok ? next : undefined} />
        </>}
        {step === 1 && <>
          <Title hint="Обирай готовий образ або кидай кубик. Зріст однаковий в усіх образів.">Твій вигляд</Title>
          <LookBar look={look} owned={owned} onChange={onChange} onDetail={() => setDetail((d) => !d)} detail={detail} />
          {detail ? <Builder look={look} owned={owned} onChange={onChange} lockPaid /> : <Suits look={look} owned={owned} onChange={onChange} lockPaid />}
        </>}
        {step === 2 && <>
          <Title hint="Бармен питає лише одне.">Тобі є 18?</Title>
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--edge)] bg-white/60 p-3">
            <Shot of={{ look, frame: 'face' }} className="size-16 shrink-0 rounded-full bg-gradient-to-br from-[#f3d9b8] to-[#b3123d]/20 p-1" />
            <div className="min-w-0"><div className="truncate text-lg font-black">{look.name || '—'}</div><div className="text-xs font-bold text-wood/65">Гість бару BarBoss</div></div>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--edge)] bg-white/60 p-3">
            <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-[#b3123d]" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span><b className="block">Так, мені є 18 років</b><span className="text-xs font-semibold text-wood/70">Гроші в грі вигадані. Вік, місто, характер і захоплення допишеш пізніше: «Вигляд героя», вкладка «Профіль».</span></span>
          </label>
          <p className="text-xs font-semibold text-wood/65">Мікрофон не обов’язковий: без нього ти слухаєш, а заговорити зможеш будь-коли кнопкою вгорі екрана. Пошту для збереження героя можна додати в барі.</p>
        </>}
      </div>
      <footer className="border-t border-[var(--edge)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
        <button className="btn btn-primary w-full !min-h-14 text-lg" disabled={!ok || busy} onClick={next}>{busy ? 'Зберігаємо…' : step === 2 ? 'Зайти в бар' : 'Далі'}</button>
      </footer>
    </section>
  );
}
