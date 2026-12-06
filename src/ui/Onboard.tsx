import { useEffect, useState } from 'react';
import { randomNick } from '../game/nickname';
import { CITIES, CITY_FORM, HOBBIES, MAX_AGE, MAX_BIO_LENGTH, MAX_HOBBIES, MIN_AGE, TRAITS, passportReady, type Passport as Details, type ProfileDetails } from '../models/profile';
import type { Appearance } from '../models/look';
import { askMic, type MicProblem } from '../net/mic';
import { MailLink } from './Account';
import { Builder, LookBar, Suits } from './Builder';
import { Nick } from './Nick';
import { Passport } from './Passport';
import { useNickCheck } from './useNickCheck';

export const STEPS = ['Нікнейм', 'Образ', 'Захоплення', 'Характер', 'Вік і місто', 'Про тебе', 'Голос', 'Пошта', 'Паспорт'] as const;
export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** The first step that still has a gap, for a hero that was made before these questions existed. */
export const firstGap = (d: Pick<ProfileDetails, 'hobbies'>, p: Details): Step => (!d.hobbies.length ? 2 : !p.trait ? 3 : !passportReady(p) ? 4 : 8);
const MIC_WORDS: Record<MicProblem, string> = { denied: 'Доступ не надано. Дозволь мікрофон у налаштуваннях сайту (значок біля адреси) і спробуй ще.', missing: 'Мікрофон не знайдено. Підключи його й спробуй ще.', busy: 'Мікрофон зайнятий іншою програмою. Закрий її й спробуй ще.', insecure: 'Цей браузер не дає мікрофон. Відкрий бар у Chrome, Safari або Firefox.' };
const STARTERS = ['Люблю караоке', 'Тут заради компанії', 'Шукаю, з ким зіграти в кубики', 'Приходжу по настрій'];

const Back = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;
const Title = ({ children, hint }: { children: string; hint: string }) => <div><h2 className="text-xl font-black leading-tight">{children}</h2><p className="mt-0.5 text-sm font-semibold text-wood/70">{hint}</p></div>;

/**
 * The first visit, one question at a time: nickname, look, hobbies, character, a few facts, and the ID card.
 * A full-height sheet on a phone (the hero is a small preview above it), a full-height card at the side on a computer.
 * Every step fits without vertical scrolling: long lists slide sideways, long forms are split in two.
 */
export function Onboard({ look, owned, ownNick, details, passport, busy = false, step: first = 0, say = () => undefined, onChange, onDetails, onPassport, onStep, onDone }: {
  look: Appearance; owned: string[]; ownNick: string | null; details: ProfileDetails; passport: Details; busy?: boolean; step?: Step; say?: (t: string) => void;
  onChange: (a: Appearance) => void; onDetails: (d: ProfileDetails) => void; onPassport: (p: Details) => void; onStep?: (s: Step) => void; onDone: () => void;
}) {
  const [step, setStep] = useState<Step>(first), [detail, setDetail] = useState(false), nick = useNickCheck(look.name, ownNick);
  const [mic, setMic] = useState<'idle' | 'asking' | 'on' | MicProblem>('idle'), [mailed, setMailed] = useState(false);
  /** Voice is part of the bar, so the player cannot go on until the browser has allowed the microphone. */
  const allowMic = async () => { setMic('asking'); setMic((await askMic()) ?? 'on'); };
  const go = (s: Step) => { setStep(s); onStep?.(s); };
  // A new player starts with a ready name; the dice gives another one.
  useEffect(() => { if (!look.name) onChange({ ...look, name: randomNick() }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = [nick === 'free' || nick === 'offline', true, details.hobbies.length > 0, !!passport.trait, passportReady(passport), true, mic !== 'asking', true, passportReady(passport) && nick !== 'taken'][step];
  const next = () => (step === 8 ? onDone() : step === 6 && mic !== 'on' ? void allowMic() : go((step + 1) as Step));
  const patch = (p: Partial<Details>) => onPassport({ ...passport, ...p });
  const picked = new Set(details.hobbies), q = passport.city.trim().toLowerCase(), cities = CITIES.filter((c) => !q || c.toLowerCase().startsWith(q)).slice(0, 8);
  const label = step === 8 ? 'Усе гаразд, заходжу' : step === 6 ? (mic === 'on' ? 'Далі' : mic === 'asking' ? 'Чекаємо на відповідь браузера…' : mic === 'idle' ? 'Дозволити мікрофон' : 'Спробувати ще') : step === 7 ? (mailed ? 'Далі' : 'Пізніше') : step === 5 ? (details.bio.trim() ? 'До голосу' : 'Пропустити') : 'Далі';
  return (
    <section role="dialog" aria-label={`Створення героя: ${STEPS[step]}`} className="panel absolute inset-x-0 bottom-0 top-[24dvh] z-10 flex flex-col !rounded-b-none !rounded-t-3xl pt-3 md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:w-[420px] md:!rounded-3xl md:pt-4">
      <header className="flex items-center gap-2 px-4 pb-2 md:px-5">
        {step > 0 ? <button className="hud-key shrink-0" aria-label="Назад" onClick={() => go((step - 1) as Step)}><Back /></button> : null}
        <div className="min-w-0 flex-1"><div className="text-xs font-extrabold uppercase tracking-wider text-wood/60">Крок {step + 1} з {STEPS.length}</div>
          <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }} aria-hidden>{STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-colors ${i <= step ? 'bg-cherry' : 'bg-cream-2'}`} />)}</div></div>
      </header>
      <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [scrollbar-width:none] md:px-5 [&::-webkit-scrollbar]:hidden">
        {step === 0 && <>
          <Title hint="Його бачитимуть усі в барі. Змінити можна раз на 60 днів.">Як тебе називати?</Title>
          <Nick value={look.name} status={nick} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} onEnter={ok ? next : undefined} />
        </>}
        {step === 1 && <>
          <Title hint="Готовий образ або кубик. Усе довкола стає прозорим, щоб герой був видний.">Твій вигляд</Title>
          {detail ? <Builder look={look} owned={owned} onChange={onChange} lockPaid rail /> : <><LookBar look={look} owned={owned} onChange={onChange} /><Suits look={look} owned={owned} onChange={onChange} lockPaid rail /></>}
          <button className="btn btn-ghost !min-h-11" aria-pressed={detail} onClick={() => setDetail((d) => !d)}>{detail ? 'Лише готові образи' : 'Змінити деталі'}</button>
        </>}
        {step === 2 && <>
          <Title hint={`Обери до ${MAX_HOBBIES}: за ними гості знайдуть, про що з тобою говорити.`}>Що тобі до вподоби?</Title>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Захоплення">
            {HOBBIES.map(([id, t]) => { const on = picked.has(id); return <button key={id} type="button" className="chip !min-h-11 !px-4" aria-pressed={on} disabled={!on && picked.size >= MAX_HOBBIES} onClick={() => onDetails({ ...details, hobbies: on ? details.hobbies.filter((h) => h !== id) : [...details.hobbies, id] })}>{t}</button>; })}
          </div>
          <p className="text-xs font-bold text-wood/65" aria-live="polite">Обрано {picked.size} з {MAX_HOBBIES}</p>
        </>}
        {step === 3 && <>
          <Title hint="Один з шести. Це видно в посвідченні.">Який у тебе характер?</Title>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Характер">
            {TRAITS.map(([id, t, d]) => <button key={id} role="radio" aria-checked={passport.trait === id} className="pick !items-start !px-3 !py-2.5 !text-left !text-xs" aria-pressed={passport.trait === id} onClick={() => patch({ trait: id })}><span className="block w-full text-left"><b className="block text-sm leading-tight">{t}</b><span className="text-[11px] font-semibold leading-snug text-wood/70">{d}</span></span></button>)}
          </div>
        </>}
        {step === 4 && <>
          <Title hint="Потрібні для посвідчення. Дату народження не збираємо.">Вік і місто</Title>
          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <label className="grid gap-1 text-sm font-bold">Вік
              <span className="flex items-center gap-1.5">
                <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Менше" onClick={() => patch({ age: Math.max(MIN_AGE, (passport.age ?? MIN_AGE + 1) - 1) })}>−</button>
                <input className="field !w-16 text-center text-lg" inputMode="numeric" value={passport.age ?? ''} placeholder="18+" aria-invalid={passport.age === null && false} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 2)); patch({ age: e.target.value === '' ? null : n }); }} />
                <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Більше" onClick={() => patch({ age: Math.min(MAX_AGE, (passport.age ?? MIN_AGE - 1) + 1) })}>+</button>
              </span>
            </label>
            <label className="grid gap-1 text-sm font-bold">Місто<input className="field" value={passport.city} maxLength={30} autoComplete="off" placeholder="Де ти зараз?" aria-invalid={!!passport.city && !CITY_FORM.test(passport.city.trim())} onChange={(e) => patch({ city: e.target.value })} /></label>
          </div>
          {passport.age !== null && (passport.age < MIN_AGE || passport.age > MAX_AGE) && <p className="-mt-1 text-xs font-bold text-cherry" role="alert">У бар пускають з {MIN_AGE} років (до {MAX_AGE}).</p>}
          <div className="flex flex-wrap gap-1.5" aria-label="Міста">{cities.map((c) => <button key={c} type="button" className="chip !min-h-9 !px-3 text-sm" aria-pressed={passport.city === c} onClick={() => patch({ city: c })}>{c}</button>)}</div>
        </>}
        {step === 5 && <>
          <Title hint="Одне-два речення. Можна пропустити.">Коротко про себе</Title>
          <label className="grid gap-1 text-sm font-bold">Про себе <span className="font-semibold text-wood/60">· за бажанням</span>
            <textarea className="field min-h-28 resize-none text-base" value={details.bio} maxLength={MAX_BIO_LENGTH} placeholder="Що любиш у барі та поза ним?" onChange={(e) => onDetails({ ...details, bio: e.target.value })} />
            <span className="text-right text-xs font-semibold text-wood/60">{details.bio.length}/{MAX_BIO_LENGTH}</span>
          </label>
          <div className="flex flex-wrap gap-1.5" aria-label="Підказки">{STARTERS.filter((s) => !details.bio.includes(s)).map((s) => <button key={s} type="button" className="chip !min-h-9 !px-3 text-sm" disabled={details.bio.length + s.length + 2 > MAX_BIO_LENGTH} onClick={() => onDetails({ ...details, bio: `${details.bio ? `${details.bio}. ` : ''}${s}` })}>+ {s}</button>)}</div>
        </>}
        {step === 6 && <>
          <Title hint="Без голосу в бар не пускають: тут люди розмовляють.">Голосовий чат</Title>
          <div className="rounded-2xl border border-[var(--edge)] bg-white/60 p-3 text-sm font-semibold">
            <p>Мікрофон потрібен для голосу в барі: тебе чують гості, що стоять поруч. Звук нікуди не записується і не зберігається.</p>
            <p className="mt-1.5 text-wood/70">Усередині бару мікрофон можна вимкнути й увімкнути будь-коли кнопкою вгорі екрана.</p>
          </div>
          {mic === 'on' && <p role="status" className="text-sm font-black text-[#2f7a3d]">Мікрофон дозволено</p>}
          {mic !== 'on' && mic !== 'idle' && mic !== 'asking' && <p role="alert" className="text-sm font-bold text-cherry">{MIC_WORDS[mic]}</p>}
        </>}
        {step === 7 && <>
          <Title hint="Це можна зробити й пізніше, у меню гри.">Зберегти героя</Title>
          <MailLink say={say} onSaved={() => setMailed(true)} />
        </>}
        {step === 8 && <>
          <Title hint="Саме це покаже бармен на вході. Усе гаразд?">Твоє посвідчення</Title>
          <Passport look={look} passport={passport} details={details} loading={busy} />
          <div className="grid grid-cols-2 gap-2"><button className="btn btn-ghost !min-h-11" onClick={() => go(1)}>Змінити вигляд</button><button className="btn btn-ghost !min-h-11" onClick={() => go(4)}>Змінити дані</button></div>
        </>}
      </div>
      <footer className="border-t border-[var(--edge)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
        <button className="btn btn-primary w-full !min-h-14 text-lg" disabled={!ok || busy} onClick={next}>{busy ? 'Зберігаємо…' : label}</button>
      </footer>
    </section>
  );
}
