import { useEffect, useState } from 'react';
import { randomNick } from '../game/nickname';
import { WEAR, randomOwned, unpaid } from '../game/wear';
import { CITIES, CITY_FORM, HOBBIES, MAX_AGE, MAX_BIO_LENGTH, MAX_HOBBIES, MIN_AGE, TRAITS, passportReady, type Passport as Details, type ProfileDetails } from '../models/profile';
import { OUTFITS, type Appearance, type Gender } from '../models/look';
import { Builder, Suits } from './Builder';
import { EarnList } from './Earn';
import { Install } from './Install';
import { Dice, Nick } from './Nick';
import { Passport } from './Passport';
import { Shot } from './Shot';
import { EmailLink, TelegramLink } from './TelegramLink';
import { useNickCheck } from './useNickCheck';

export const STEPS = ['Нікнейм', 'Стать', 'Образ', 'Захоплення', 'Характер', 'Вік і місто', 'Про тебе', 'Паспорт'] as const;
export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const LAST = 7;
/** The first step that still has a gap, for a hero made before these questions existed. */
export const firstGap = (d: Pick<ProfileDetails, 'hobbies'>, p: Details): Step => (!d.hobbies.length ? 3 : !p.trait ? 4 : !passportReady(p) ? 5 : LAST);
const STARTERS = ['Люблю караоке', 'Тут заради компанії', 'Шукаю, з ким зіграти в кубики', 'Приходжу по настрій'];
const GENDERS: [Gender, string][] = [['female', 'Жінка'], ['male', 'Чоловік']];
/** What the sign-up needs to link Telegram: the bot to show, the proved account, and what to do when Telegram answers. */
export interface TelegramProps { bot: { bot: string; id: string } | null; username: string | null; busy?: boolean; error?: string; onAuth: (user: object) => void; onUnlink: () => void }

const Back = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;
const Chevron = ({ up }: { up: boolean }) => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>;
const Title = ({ children, hint }: { children: string; hint?: string }) => <div><h2 className="text-xl font-black leading-tight">{children}</h2>{hint && <p className="mt-0.5 text-sm font-semibold text-wood/70">{hint}</p>}</div>;

/**
 * The first visit, one question at a time: nickname, gender, look, hobbies, character, a few facts, contacts, and the ID card.
 * A bottom sheet on a phone that is only as tall as its step needs (the look step can be folded away to see the hero), a card at the side on a computer.
 * New players start with a bank (see the wallet chip): ready outfits and details can be bought right here, and a price that is too high says
 * so and opens the list of ways to earn.
 */
export function Onboard({ look, owned, wallet, ownNick, details, passport, telegram, email = null, onEmail, busy = false, step: first = 0, onChange, onDetails, onPassport, onStep, onBuy, onDone }: {
  look: Appearance; owned: string[]; /** The bank, in hryvnias. */ wallet: number; ownNick: string | null; details: ProfileDetails; passport: Details; telegram?: TelegramProps; /** The linked e-mail, if any. */ email?: string | null; onEmail?: () => void; busy?: boolean; step?: Step;
  onChange: (a: Appearance) => void; onDetails: (d: ProfileDetails) => void; onPassport: (p: Details) => void; onStep?: (s: Step) => void; onBuy?: (item: string) => void; onDone: () => void;
}) {
  const [step, setStep] = useState<Step>(first), [mode, setMode] = useState<'suits' | 'details'>('suits'), [folded, setFolded] = useState(false), [info, setInfo] = useState(false), [spin, setSpin] = useState(0), nick = useNickCheck(look.name, ownNick);
  const go = (s: Step) => { setStep(s); setFolded(false); setInfo(false); onStep?.(s); };
  // A new player starts with a ready name; the dice gives another one.
  useEffect(() => { if (!look.name) onChange({ ...look, name: randomNick() }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const taken = nick === 'taken';
  const item = unpaid(look, owned), cost = item ? WEAR[item] : null, short = cost ? Math.max(0, cost.price - wallet) : 0, needAura = !!cost?.aura;
  // Only "free", "checking" and "offline" let the name pass: the server asks once more when the hero is saved.
  const ok = [nick !== 'short' && nick !== 'bad' && !taken, true, true, details.hobbies.length > 0, !!passport.trait, passportReady(passport), true, !taken][step];
  const next = () => (step === LAST ? onDone() : go((step + 1) as Step));
  const patch = (p: Partial<Details>) => onPassport({ ...passport, ...p });
  const roll = (g: Gender) => { setSpin((n) => n + 1); onChange({ ...randomOwned(owned, look.name, g), pet: look.pet, petName: look.petName, petHat: look.petHat, petScarf: look.petScarf, petCoat: look.petCoat }); };
  const picked = new Set(details.hobbies), q = passport.city.trim().toLowerCase(), cities = CITIES.filter((c) => !q || c.toLowerCase().startsWith(q)).slice(0, 8);
  const buying = step === 2 && !!item && !!cost;
  const label = buying ? (needAura ? `Потрібна аура ${cost.aura}` : short > 0 ? `Не вистачає ${short} ₴` : `Купити за ${cost.price} ₴`) : step === LAST ? 'Зайти в бар' : step === 6 ? (details.bio.trim() ? 'Далі' : 'Пропустити') : 'Далі';
  const act = buying && item ? () => onBuy?.(item) : next;
  const blocked = buying ? busy || needAura || short > 0 || !onBuy : !ok || busy;
  const tall = step === 2 && !folded;
  return (
    <section role="dialog" aria-label={`Створення героя: ${STEPS[step]}`} className={`panel absolute inset-x-0 bottom-0 z-10 flex flex-col !rounded-b-none !rounded-t-3xl pt-3 md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:h-auto md:max-h-none md:w-[420px] md:!rounded-3xl md:pt-4 ${tall ? 'h-[64dvh]' : step === LAST ? 'max-h-[88dvh]' : 'max-h-[64dvh]'}`}>
      <header className="flex items-center gap-2 px-4 pb-2 md:px-5">
        {step > 0 ? <button className="hud-key shrink-0" aria-label="Назад" onClick={() => go((step - 1) as Step)}><Back /></button> : null}
        <div className="min-w-0 flex-1"><div className="text-xs font-extrabold uppercase tracking-wider text-wood/60">Крок {step + 1} з {STEPS.length}</div>
          <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }} aria-hidden>{STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-colors ${i <= step ? 'bg-cherry' : 'bg-cream-2'}`} />)}</div></div>
      </header>
      <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [scrollbar-width:none] md:px-5 [&::-webkit-scrollbar]:hidden">
        {taken && step > 0 && <p role="alert" className="rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">Нікнейм «{look.name}» уже зайнятий. <button className="underline" onClick={() => go(0)}>Обрати інший</button></p>}
        {step === 0 && <>
          <Title hint="Його бачитимуть усі в барі. Змінити можна раз на 60 днів.">Як тебе називати?</Title>
          <Nick value={look.name} status={nick} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} onEnter={ok ? next : undefined} />
        </>}
        {step === 1 && <>
          <Title hint="Згодом можна змінити.">Хто ти?</Title>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Стать героя">
            {GENDERS.map(([g, t]) => (
              <button key={g} role="radio" aria-checked={look.gender === g} aria-pressed={look.gender === g} className="pick !min-h-[9.5rem] !justify-between !py-2 !text-base !font-black" onClick={() => look.gender !== g && roll(g)}>
                <Shot of={{ look: { ...look, gender: g, outfit: OUTFITS[g][0][0], topColor: '', layerColor: '', bottomColor: '', shoeColor: '' }, frame: 'outfit' }} className="h-28 w-full" />
                <span>{t}</span>
              </button>
            ))}
          </div>
        </>}
        {step === 2 && <>
          <div className="flex items-center gap-2" role="group" aria-label="Герой">
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">{GENDERS.map(([g, t]) => <button key={g} className="chip !min-h-10 justify-center" aria-pressed={look.gender === g} onClick={() => look.gender !== g && roll(g)}>{t}</button>)}</div>
            <button className="btn btn-ghost !min-h-10 !w-11 shrink-0 !px-0 text-cherry" aria-label="Інший вигляд" title="Інший вигляд" onClick={() => roll(look.gender)}><span key={spin} className="inline-block motion-safe:animate-[spin_0.45s_ease-out]"><Dice /></span></button>
            <button className="btn btn-ghost !min-h-10 !w-11 shrink-0 !px-0" aria-expanded={!folded} aria-label={folded ? 'Показати одяг' : 'Сховати одяг, щоб бачити героя'} title={folded ? 'Показати одяг' : 'Сховати одяг'} onClick={() => setFolded((f) => !f)}><Chevron up={folded} /></button>
          </div>
          <div className="flex items-center gap-2">
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5" role="tablist" aria-label="Що обирати">
              {([['suits', 'Образи'], ['details', 'Деталі']] as const).map(([id, t]) => <button key={id} role="tab" aria-selected={mode === id} aria-pressed={mode === id} className="chip !min-h-10 justify-center" onClick={() => { setMode(id); setFolded(false); }}>{t}</button>)}
            </div>
            <span className="shrink-0 rounded-full bg-wood px-3 py-1.5 text-sm font-black text-gold" aria-label={`На рахунку ${wallet} гривень`}>{wallet} ₴</span>
          </div>
          {!folded && (mode === 'suits'
            ? <Suits look={look} owned={owned} onChange={onChange} cols={2} wallet={wallet} />
            : <Builder look={look} owned={owned} onChange={onChange} rail hideLook wallet={wallet} />)}
          {!folded && buying && (needAura || short > 0) && (
            <div role="alert" className="flex items-center gap-2 rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">
              <span className="min-w-0 flex-1">{needAura ? `Для цього потрібна аура ${cost.aura}.` : `Недостатньо коштів: потрібно ${cost.price} ₴, на рахунку ${wallet} ₴.`}</span>
              <button type="button" className="chip !min-h-10 shrink-0" onClick={() => setInfo(true)} aria-label="Як заробити гривні">Як заробити</button>
            </div>
          )}
        </>}
        {step === 3 && <>
          <Title hint={`Обери до ${MAX_HOBBIES}: за ними гості знайдуть, про що з тобою говорити.`}>Що тобі до вподоби?</Title>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Захоплення">
            {HOBBIES.map(([id, t]) => { const on = picked.has(id); return <button key={id} type="button" className="chip !min-h-11 !px-4" aria-pressed={on} disabled={!on && picked.size >= MAX_HOBBIES} onClick={() => onDetails({ ...details, hobbies: on ? details.hobbies.filter((h) => h !== id) : [...details.hobbies, id] })}>{t}</button>; })}
          </div>
          <p className="text-xs font-bold text-wood/65" aria-live="polite">Обрано {picked.size} з {MAX_HOBBIES}</p>
        </>}
        {step === 4 && <>
          <Title hint="Один з шести. Це видно в посвідченні.">Який у тебе характер?</Title>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Характер">
            {TRAITS.map(([id, t, d]) => <button key={id} role="radio" aria-checked={passport.trait === id} className="pick !items-start !px-3 !py-2.5 !text-left !text-xs" aria-pressed={passport.trait === id} onClick={() => patch({ trait: id })}><span className="block w-full text-left"><b className="block text-sm leading-tight">{t}</b><span className="text-[11px] font-semibold leading-snug text-wood/70">{d}</span></span></button>)}
          </div>
        </>}
        {step === 5 && <>
          <Title hint={`У бар пускають з ${MIN_AGE} років. Дату народження не збираємо.`}>Вік і місто</Title>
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
          <div className="flex flex-wrap gap-1.5" aria-label="Міста">{cities.map((c) => <button key={c} type="button" className="chip !min-h-9 !px-3 text-sm" aria-pressed={passport.city === c} onClick={() => patch({ city: c })}>{c}</button>)}</div>
        </>}
        {step === 6 && <>
          <Title hint="Одне-два речення, Telegram і пошта. Усе можна пропустити.">Коротко про себе</Title>
          <label className="grid gap-1 text-sm font-bold"><span>Про себе <span className="font-semibold text-wood/60">· за бажанням</span></span>
            <textarea className="field min-h-20 resize-none text-base" value={details.bio} maxLength={MAX_BIO_LENGTH} placeholder="Що любиш у барі та поза ним?" onChange={(e) => onDetails({ ...details, bio: e.target.value })} />
            <span className="text-right text-xs font-semibold text-wood/60">{details.bio.length}/{MAX_BIO_LENGTH}</span>
          </label>
          <div className="flex flex-wrap gap-1.5" aria-label="Підказки">{STARTERS.filter((s) => !details.bio.includes(s)).map((s) => <button key={s} type="button" className="chip !min-h-9 !px-3 text-sm" disabled={details.bio.length + s.length + 2 > MAX_BIO_LENGTH} onClick={() => onDetails({ ...details, bio: `${details.bio ? `${details.bio}. ` : ''}${s}` })}>+ {s}</button>)}</div>
          <h3 className="-mb-1 text-sm font-extrabold">Повернутися до героя</h3>
          {telegram && <TelegramLink bot={telegram.bot} username={telegram.username} share={details.share_socials} busy={telegram.busy} error={telegram.error} onAuth={telegram.onAuth} onUnlink={telegram.onUnlink} onShare={(on) => onDetails({ ...details, share_socials: on })} />}
          {onEmail && <EmailLink email={email} onLink={onEmail} />}
        </>}
        {step === LAST && <>
          <Title hint="Бармен перевірить його біля дверей.">Твоє посвідчення</Title>
          <Passport look={look} passport={passport} details={details} telegram={telegram?.username ?? null} />
          <Install hint="Іконка на екрані й гра без адресного рядка." />
          <p className="text-xs font-semibold text-wood/65">Мікрофон не обов’язковий: без нього ти слухаєш, а заговорити зможеш будь-коли кнопкою вгорі екрана.</p>
        </>}
      </div>
      <footer className="border-t border-[var(--edge)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
        <button className="btn btn-primary w-full !min-h-14 text-lg" disabled={blocked} onClick={act}>{busy ? 'Зберігаємо…' : label}</button>
      </footer>
      {info && (
        <div role="dialog" aria-modal="true" aria-label="Як заробити гривні" className="absolute inset-0 z-20 flex flex-col gap-3 rounded-[inherit] bg-cream p-4 md:p-5">
          <Title hint="Усе це можна робити в барі, щойно зайдеш.">Як заробити гривні</Title>
          <EarnList className="min-h-0 flex-1 overflow-y-auto" />
          <p className="text-xs font-semibold text-wood/65">Повний список правил і сум є в книзі «Як грати» в барі. Образи, що вже є на рахунку, можна взяти одразу.</p>
          <button className="btn btn-primary !min-h-12" autoFocus onClick={() => setInfo(false)}>Зрозуміло</button>
        </div>
      )}
    </section>
  );
}
