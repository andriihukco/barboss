import { useEffect, useRef, useState } from 'react';
import { randomNick } from '../game/nickname';
import { WEAR, randomOwned, unpaid } from '../game/wear';
import { CITIES, CITY_FORM, GOALS, HOBBY_GROUPS, MAX_AGE, MAX_BIO_LENGTH, MAX_GOALS, MAX_HOBBIES, MIN_AGE, TRAITS, passportReady, type Passport as Details, type ProfileDetails } from '../models/profile';
import { OUTFITS, type Appearance, type Gender } from '../models/look';
import { Builder, Suits } from './Builder';
import { Grabber, useSheet } from './Sheet';
import { EarnList } from './Earn';
import { Install } from './Install';
import { PetPick, PetWearPicker } from './Companion';
import { Nick } from './Nick';
import { Passport } from './Passport';
import { Shot } from './Shot';
import { EmailLink, TelegramLink } from './TelegramLink';
import { useNickCheck } from './useNickCheck';

export const STEPS = ['Нікнейм і стать', 'Образ', 'Улюбленець', 'Одяг друга', 'Захоплення', 'Мета', 'Характер', 'Вік і місто', 'Про тебе', 'Паспорт'] as const;
export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const LAST = 9;
const AGE_STEP: Step = 7;
/** Only an age is required (the bar is 18+). Everything else can be skipped, so a hero with an age has no gap. */
export const firstGap = (p: Details): Step => (passportReady(p) ? LAST : AGE_STEP);
const GENDERS: [Gender, string][] = [['female', 'Жінка'], ['male', 'Чоловік']];
/** What the sign-up needs to link Telegram: the bot to show, the proved account, and what to do when Telegram answers. */
export interface TelegramProps { bot: { bot: string; id: string } | null; username: string | null; busy?: boolean; error?: string; onAuth: (user: object) => void; onUnlink: () => void }

/** A wallet cut from a few flat facets, like the rest of the bar. */
const WalletIcon = () => <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden><path d="M3 7.5 6 4h12l3 3.500V18l-3 3H6l-3-3z" fill="#b3123d" /><path d="M3 7.500 6 4h12l3 3.500z" fill="#d4325c" /><path d="M13.500 11H21v5h-7.500L11.500 13.500z" fill="#f2c14e" /><path d="M16 12.500 17.500 13.500 16 14.500z" fill="#6b4a12" /></svg>;
const Back = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;
const Title = ({ children, hint }: { children: string; hint?: string }) => <div><h2 className="text-xl font-black leading-tight">{children}</h2>{hint && <p className="mt-0.5 text-sm font-semibold text-wood/70">{hint}</p>}</div>;

/**
 * The first visit, one question at a time: nickname and gender, look, pet, hobbies, goals, character, age and city, a few facts with contacts, and the ID card.
 * Only the age is required; every other step can be skipped. A bottom sheet on a phone, a card at the side on a computer.
 * New players start with a bank (the wallet chip floats outside the card): ready outfits and pets can be bought right here, and a price that is too high says
 * so and opens the list of ways to earn.
 */
export function Onboard({ look, owned, wallet, ownNick, details, passport, telegram, email = null, onEmail, mail, guessCity, busy = false, step: first = 0, onChange, onDetails, onPassport, onStep, onBuy, onSheet, onDone }: {
  look: Appearance; owned: string[]; /** The bank, in hryvnias. */ wallet: number; ownNick: string | null; details: ProfileDetails; passport: Details; telegram?: TelegramProps; /** The linked e-mail, if any. */ email?: string | null; onEmail?: () => void; /** Taking the e-mail off: the call, whether it is running, and what went wrong. */ mail?: { busy: boolean; error: string; onUnlink: () => void }; /** Asks where this device is (a city of the list, or ''), to suggest it on the city step. */ guessCity?: () => Promise<string>; busy?: boolean; step?: Step;
  onChange: (a: Appearance) => void; onDetails: (d: ProfileDetails) => void; onPassport: (p: Details) => void; onStep?: (s: Step) => void; onBuy?: (item: string) => void; /** Tells the scene how much of the screen height the sheet covers (0 to 1), so the hero is framed above it. */ onSheet?: (share: number) => void; onDone: () => void;
}) {
  const [step, setStep] = useState<Step>(first), [mode, setMode] = useState<'suits' | 'details'>('suits'), [info, setInfo] = useState(false), [guessed, setGuessed] = useState(''), asked = useRef(false), nick = useNickCheck(look.name, ownNick), panel = useRef<HTMLElement>(null), sheet = useSheet([40, 62, 88], 1);
  // The scene frames the hero in the strip above the sheet, whatever height the sheet has now (a step, a drag, a snap).
  useEffect(() => {
    const el = panel.current;
    if (!el || !onSheet) return;
    const tell = () => onSheet(innerWidth < 768 ? el.offsetHeight / innerHeight : 0);
    const ro = new ResizeObserver(tell); ro.observe(el); tell();
    return () => { ro.disconnect(); onSheet(0.64); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (s: Step) => { setStep(s); setInfo(false); onStep?.(s); };
  // A new player starts with a ready name; the dice gives another one.
  useEffect(() => { if (!look.name) onChange({ ...look, name: randomNick() }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const taken = nick === 'taken';
  const item = unpaid(look, owned), cost = item ? WEAR[item] : null, short = cost ? Math.max(0, cost.price - wallet) : 0, needAura = !!cost?.aura;
  // Only "free", "checking" and "offline" let the name pass: the server asks once more when the hero is saved.
  const ok = [nick !== 'short' && nick !== 'bad' && !taken, true, true, true, true, true, true, passportReady(passport), true, !taken][step];
  // The pet's clothes only make sense with a pet: without one that step is passed over, both ways.
  const next = () => (step === LAST ? onDone() : go((step === 2 && !look.pet ? 4 : step + 1) as Step));
  const back = () => go((step === 4 && !look.pet ? 2 : step - 1) as Step);
  const patch = (p: Partial<Details>) => onPassport({ ...passport, ...p });
  const roll = (g: Gender) => { onChange({ ...randomOwned(owned, look.name, g), pet: look.pet, petName: look.petName, petHat: look.petHat, petScarf: look.petScarf, petCoat: look.petCoat }); };
  const picked = new Set(details.hobbies), goals = new Set<string>(details.goals), q = passport.city.trim().toLowerCase(), whole = CITIES.some((c) => c.toLowerCase() === q);
  // The city seen from this address comes first, so the usual answer is one tap (or none: it is filled in already).
  const cities = [...CITIES].filter((c) => !q || whole || c.toLowerCase().startsWith(q)).sort((a, b) => Number(b === guessed) - Number(a === guessed));
  // On the city step the device is asked once where it is; a city the player has already typed is never replaced.
  useEffect(() => {
    if (step !== AGE_STEP || asked.current || !guessCity) return;
    asked.current = true;
    void guessCity().then((c) => { if (c) { setGuessed(c); if (!passport.city.trim()) onPassport({ ...passport, city: c }); } }, () => undefined);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const buying = (step === 1 || step === 2 || step === 3) && !!item && !!cost;
  const skippable = step === 2 ? !look.pet : step === 3 ? !look.petHat && !look.petScarf && !look.petCoat : step === 4 ? !details.hobbies.length : step === 5 ? !details.goals.length : step === 6 ? !passport.trait : step === 8 ? !details.bio.trim() : false;
  const label = buying ? (needAura ? `Потрібна аура ${cost.aura}` : short > 0 ? `Не вистачає ${short} ₴` : `Купити за ${cost.price} ₴`) : step === LAST ? 'Зайти в бар' : skippable ? 'Пропустити' : 'Далі';
  const act = buying && item ? () => onBuy?.(item) : next;
  const blocked = buying ? busy || needAura || short > 0 || !onBuy : !ok || busy;
  const tall = step === 1 || step === 3;
  return (
    <>
    <span className="pointer-events-none absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 inline-flex items-center gap-1.5 rounded-full bg-wood py-1 pl-2 pr-3.5 text-base font-black text-gold shadow-lg" role="status" aria-label={`На рахунку ${wallet} гривень`}><WalletIcon />{wallet} ₴</span>
    <section ref={panel} style={tall && innerWidth < 768 ? sheet.style : undefined} role="dialog" aria-label={`Створення героя, ${STEPS[step]}`} className={`panel absolute inset-x-0 bottom-0 z-10 flex flex-col !rounded-b-none !rounded-t-3xl pt-3 md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:h-auto md:max-h-none md:w-[420px] md:!rounded-3xl md:pt-4 ${tall ? 'h-[62dvh]' : step === LAST ? 'max-h-[88dvh]' : 'max-h-[64dvh]'}`}>
      {tall && <Grabber handle={sheet.handle} label="Потягніть, щоб побачити більше або менше" />}
      <header className="flex items-center gap-2 px-4 pb-2 md:px-5">
        {step > 0 ? <button className="hud-key shrink-0" aria-label="Назад" onClick={back}><Back /></button> : null}
        <div className="min-w-0 flex-1"><div className="text-xs font-extrabold uppercase tracking-wider text-wood/60">Крок {step + 1} з {STEPS.length}</div>
          <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }} aria-hidden>{STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-colors ${i <= step ? 'bg-cherry' : 'bg-cream-2'}`} />)}</div></div>
      </header>
      <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [scrollbar-width:none] md:px-5 [&::-webkit-scrollbar]:hidden">
        {taken && step > 0 && <p role="alert" className="rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">Нікнейм «{look.name}» уже зайнятий. <button className="underline" onClick={() => go(0)}>Обрати інший</button></p>}
        {step === 0 && <>
          <Title hint="Його бачитимуть усі в барі. Змінити можна раз на 60 днів.">Як тебе називати?</Title>
          <Nick value={look.name} status={nick} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} onEnter={ok ? next : undefined} />
          <h3 className="-mb-1 text-sm font-extrabold">Хто ти? <span className="font-semibold text-wood/60">Це можна змінити потім</span></h3>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Стать героя">
            {GENDERS.map(([g, t]) => (
              <button key={g} role="radio" aria-checked={look.gender === g} aria-pressed={look.gender === g} className="pick !min-h-[8rem] !justify-between !py-2 !text-base !font-black" onClick={() => look.gender !== g && roll(g)}>
                <Shot of={{ look: { ...look, gender: g, outfit: OUTFITS[g][0][0], topColor: '', layerColor: '', bottomColor: '', shoeColor: '' }, frame: 'outfit' }} className="h-24 w-full" />
                <span>{t}</span>
              </button>
            ))}
          </div>
        </>}
        {step === 1 && <>
          <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Що обирати">
            {([['suits', 'Образи'], ['details', 'Деталі']] as const).map(([id, t]) => <button key={id} role="tab" aria-selected={mode === id} aria-pressed={mode === id} className="chip !min-h-10 justify-center" onClick={() => setMode(id)}>{t}</button>)}
          </div>
          {mode === 'suits'
            ? <Suits look={look} owned={owned} onChange={onChange} cols={3} wallet={wallet} />
            : <Builder look={look} owned={owned} onChange={onChange} hideLook wallet={wallet} />}
        </>}
        {step === 2 && <>
          <Title hint="Можна пропустити й додати потім.">Хто прийде з тобою?</Title>
          <PetPick look={look} owned={owned} onChange={onChange} />
        </>}
        {step === 3 && <>
          <Title hint="Можна пропустити й додати потім.">Одяг для друга</Title>
          <PetWearPicker look={look} owned={owned} onChange={onChange} tabs />
        </>}
        {buying && (needAura || short > 0) && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">
            <span className="min-w-0 flex-1">{needAura ? `Для цього потрібна аура ${cost.aura}.` : `Потрібно ${cost.price} ₴, а на рахунку ${wallet} ₴.`}</span>
            <button type="button" className="chip !min-h-10 shrink-0" onClick={() => setInfo(true)} aria-label="Як заробити гривні">Як заробити</button>
          </div>
        )}
        {step === 4 && <>
          <Title hint={`Обери до ${MAX_HOBBIES}. Так гостям буде про що з тобою поговорити.`}>Що тобі до вподоби?</Title>
          {HOBBY_GROUPS.map(([title, list]) => (
            <div key={title} role="group" aria-label={title}>
              <h3 className="mb-1.5 text-xs font-black uppercase tracking-[0.14em] text-wood/60">{title}</h3>
              <div className="flex flex-wrap gap-2">
                {list.map(([id, t]) => { const on = picked.has(id); return <button key={id} type="button" className="chip !min-h-11 !px-4" aria-pressed={on} disabled={!on && picked.size >= MAX_HOBBIES} onClick={() => onDetails({ ...details, hobbies: on ? details.hobbies.filter((h) => h !== id) : [...details.hobbies, id] })}>{t}</button>; })}
              </div>
            </div>
          ))}
          <p className="text-xs font-bold text-wood/65" aria-live="polite">Обрано {picked.size} з {MAX_HOBBIES}</p>
        </>}
        {step === 5 && <>
          <Title hint={`Обери до ${MAX_GOALS}. Це побачать інші гравці.`}>Що ти шукаєш у барі?</Title>
          <div className="grid gap-2" role="group" aria-label="Мета">
            {GOALS.map(([id, t, d]) => { const on = goals.has(id); return <button key={id} type="button" className="pick !items-start !px-4 !py-3 !text-left" aria-pressed={on} disabled={!on && goals.size >= MAX_GOALS} onClick={() => onDetails({ ...details, goals: on ? details.goals.filter((g) => g !== id) : [...details.goals, id] })}><span className="block w-full text-left"><b className="block text-base leading-tight">{t}</b><span className="text-xs font-semibold leading-snug text-wood/70">{d}</span></span></button>; })}
          </div>
          <p className="text-xs font-bold text-wood/65" aria-live="polite">Обрано {goals.size} з {MAX_GOALS}</p>
        </>}
        {step === 6 && <>
          <Title hint="Обери один. Це буде в посвідченні.">Який у тебе характер?</Title>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Характер">
            {TRAITS.map(([id, t, d]) => <button key={id} role="radio" aria-checked={passport.trait === id} className="pick !items-start !px-3 !py-2.5 !text-left !text-xs" aria-pressed={passport.trait === id} onClick={() => patch({ trait: passport.trait === id ? '' : id })}><span className="block w-full text-left"><b className="block text-sm leading-tight">{t}</b><span className="text-[11px] font-semibold leading-snug text-wood/70">{d}</span></span></button>)}
          </div>
        </>}
        {step === 7 && <>
          <Title hint={`У бар пускають з ${MIN_AGE} років. Дату народження не збираємо. Місто можна пропустити.`}>Вік і місто</Title>
          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <label className="grid gap-1 text-sm font-bold">Вік
              <span className="flex items-center gap-1.5">
                <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Менше" onClick={() => patch({ age: Math.max(MIN_AGE, (passport.age ?? MIN_AGE + 1) - 1) })}>−</button>
                <input className="field !w-16 text-center text-lg" inputMode="numeric" value={passport.age ?? ''} placeholder="18+" onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 2)); patch({ age: e.target.value === '' ? null : n }); }} />
                <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Більше" onClick={() => patch({ age: Math.min(MAX_AGE, (passport.age ?? MIN_AGE - 1) + 1) })}>+</button>
              </span>
            </label>
            <label className="grid gap-1 text-sm font-bold">Місто<input className="field" value={passport.city} maxLength={30} autoComplete="off" placeholder="Де ти зараз?" aria-invalid={!!passport.city && !CITY_FORM.test(passport.city.trim())} onChange={(e) => patch({ city: e.target.value })} /></label>
          </div>
          {passport.age !== null && (passport.age < MIN_AGE || passport.age > MAX_AGE) && <p className="-mt-1 text-xs font-bold text-cherry" role="alert">У бар пускають з {MIN_AGE} років (до {MAX_AGE}).</p>}
          {guessed && passport.city === guessed && <p className="-mt-1 text-xs font-bold text-wood/65" role="status">Місто визначено автоматично. Обери інше, якщо це не так.</p>}
          <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Міста">{cities.map((c) => <button key={c} type="button" className="chip !min-h-9 !px-3 text-sm" aria-pressed={passport.city === c} onClick={() => patch({ city: passport.city === c ? '' : c })}>{c}</button>)}</div>
        </>}
        {step === 8 && <>
          <Title hint="Кілька слів, Telegram і пошта. Усе можна пропустити.">Коротко про себе</Title>
          <label className="grid gap-1 text-sm font-bold"><span>Про себе <span className="font-semibold text-wood/60">Можна пропустити</span></span>
            <textarea className="field min-h-20 resize-none text-base" value={details.bio} maxLength={MAX_BIO_LENGTH} placeholder="Що любиш у барі та поза ним?" onChange={(e) => onDetails({ ...details, bio: e.target.value })} />
            <span className="text-right text-xs font-semibold text-wood/60">{details.bio.length}/{MAX_BIO_LENGTH}</span>
          </label>
          <h3 className="-mb-1 text-sm font-extrabold">Збережи героя</h3>
          {telegram && <TelegramLink bot={telegram.bot} username={telegram.username} share={details.share_socials} busy={telegram.busy} error={telegram.error} lock={ownNick && !email ? 'Це єдиний спосіб повернути героя. Щоб відв’язати Telegram, спершу прив’яжи пошту.' : ''} onAuth={telegram.onAuth} onUnlink={telegram.onUnlink} onShare={(on) => onDetails({ ...details, share_socials: on })} />}
          {onEmail && <EmailLink email={email} busy={mail?.busy} error={mail?.error} onLink={onEmail} onUnlink={ownNick && !telegram?.username ? undefined : mail?.onUnlink} />}
        </>}
        {step === LAST && <>
          <Title hint="Бармен перевірить його біля дверей.">Твоє посвідчення</Title>
          <Passport look={look} passport={passport} details={details} telegram={telegram?.username ?? null} />
          <Install hint="Іконка на екрані й гра без адресного рядка." />
          <p className="text-xs font-semibold text-wood/65">Мікрофон не потрібен. Без нього ти слухаєш, а говорити можна будь-коли кнопкою вгорі.</p>
        </>}
      </div>
      <footer className="border-t border-[var(--edge)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
        <button className="btn btn-primary w-full !min-h-14 text-lg" disabled={blocked} onClick={act}>{busy ? 'Зберігаємо' : label}</button>
      </footer>
      {info && (
        <div role="dialog" aria-modal="true" aria-label="Як заробити гривні" className="absolute inset-0 z-20 flex flex-col gap-3 rounded-[inherit] bg-cream p-4 md:p-5">
          <Title hint="Усе це можна робити в барі, щойно зайдеш.">Як заробити гривні</Title>
          <EarnList className="min-h-0 flex-1 overflow-y-auto" />
          <p className="text-xs font-semibold text-wood/65">Повний список є в книзі «Як грати» у барі.</p>
          <button className="btn btn-primary !min-h-12" autoFocus onClick={() => setInfo(false)}>Закрити</button>
        </div>
      )}
    </section>
    </>
  );
}
