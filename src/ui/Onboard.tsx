import { useEffect, useRef, useState } from 'react';
import { randomNick } from '../game/nickname';
import { WEAR, randomOwned, unpaid } from '../game/wear';
import { GOALS, HOBBY_GROUPS, MAX_AGE, MAX_BIO_LENGTH, MAX_CUSTOM_HOBBIES, MAX_GOALS, MAX_HOBBIES, MIN_AGE, TRAITS, customHobby, hobbyLabel, isCustomHobby, passportReady, type Passport as Details, type ProfileDetails } from '../models/profile';
import { isRude } from '../game/names';
import { PROFESSIONS, asProfession, professionOf, professionPrice } from '../game/professions';
import type { Appearance, Gender } from '../models/look';
import { Builder } from './Builder';
import { Dice } from './Nick';
import { PlaceField, type PlaceHit, type PlaceSearch } from './PlaceField';
import { UkraineMap } from './UkraineMap';
import { usePlayerMap } from './usePlayerMap';
import type { PlayerMap } from '../models/playerMap';
import { PolyIcon } from './PolyIcons';
import { Grabber, useSheet } from './Sheet';
import { EarnList } from './Earn';
import { Companion } from './Companion';
import { Nick } from './Nick';
import { Passport } from './Passport';
import { Shot } from './Shot';
import { MAIL_LOCK, TG_LOCK } from './Account';
import { EmailLink, TelegramLink } from './TelegramLink';
import { useNickCheck } from './useNickCheck';
import { AGE_STEP, LAST, firstGap, type Step } from './onboardSteps';

/** Four steps, each with its own icon, then the ID card (which is the summary, not a step of its own). */
export const STEPS = ['Хто ти', 'Супутник', 'Захоплення', 'Де ти', 'Паспорт'] as const;
const STEP_ICONS = ['step-who', 'step-pet', 'step-you', 'step-where'] as const;
export { LAST, firstGap, type Step };
const GENDERS: [Gender, string][] = [['female', 'Жінка'], ['male', 'Чоловік']];
/** A short heading inside a step. */
const Sub = ({ children, note }: { children: string; note?: string }) => <h3 className="-mb-1 text-sm font-extrabold">{children}{note && <> <span className="font-semibold text-wood/60">{note}</span></>}</h3>;
/** What the sign-up needs to link Telegram: the bot to show, the proved account, and what to do when Telegram answers. */
export interface TelegramProps { enabled: boolean; linked: boolean; username: string | null; busy?: boolean; error?: string; onLinked: (profile: object) => void; onUnlink: () => void }

/** A wallet cut from a few flat facets, like the rest of the bar. */
const WalletIcon = () => <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden><path d="M3 7.5 6 4h12l3 3.500V18l-3 3H6l-3-3z" fill="#b3123d" /><path d="M3 7.500 6 4h12l3 3.500z" fill="#d4325c" /><path d="M13.500 11H21v5h-7.500L11.500 13.500z" fill="#f2c14e" /><path d="M16 12.500 17.500 13.500 16 14.500z" fill="#6b4a12" /></svg>;
const Back = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;
const Title = ({ children, hint }: { children: string; hint?: string }) => <div><h2 className="text-xl font-black leading-tight">{children}</h2>{hint && <p className="mt-0.5 text-sm font-semibold text-wood/70">{hint}</p>}</div>;

/**
 * The first visit in four steps with icons: who you are (name, and a ready hero by profession or your own in the editor), a companion, what you like (hobbies, goals, character), and where you are (age, city, a few facts with contacts). Then the ID card.
 * Only the age is required; every other step can be skipped. A bottom sheet on a phone, a card at the side on a computer.
 * New players start with a bank (the wallet chip floats outside the card): ready outfits and pets can be bought right here, and a price that is too high says
 * so and opens the list of ways to earn.
 */
/** The little map under the city: where players are from, with the picked place marked. */
function CityMap({ load, at }: { load: () => Promise<PlayerMap>; at: PlaceHit | null }) {
  const [data, retry] = usePlayerMap(load);
  return <UkraineMap key={at?.id ?? 0} compact data={data} mine={at ? { lat: at.lat, lon: at.lon, name: at.name } : null} zoom={at ? 2.5 : 1} onRetry={retry} />;
}

export function Onboard({ look, owned, wallet, ownNick, details, passport, telegram, email = null, onEmail, guessCity, searchPlaces, loadMap = () => Promise.resolve({ total: 0, pins: [], oblasts: [] }), busy = false, step: first = 0, editor = false, onChange, onDetails, onPassport, onStep, onBuy, onSheet, onDone }: {
  /** Counts for the little map under the city (the server's /api/player-map). */ loadMap?: () => Promise<PlayerMap>;
  look: Appearance; owned: string[]; /** The bank, in hryvnias. */ wallet: number; ownNick: string | null; details: ProfileDetails; passport: Details; telegram?: TelegramProps; /** The linked e-mail, if any. */ email?: string | null; /** Told the address once it is saved, or null once it is taken off. */ onEmail?: (email: string | null) => void; /** Asks where this device is (a place of the list, or an empty city), to suggest it on the city step. */ guessCity?: () => Promise<{ city: string; place: number | null }>; /** The search of the city list (the server's, unless a story brings its own). */ searchPlaces?: PlaceSearch; busy?: boolean; step?: Step; /** Opens the editor of the look first (stories). */ editor?: boolean;
  onChange: (a: Appearance) => void; onDetails: (d: ProfileDetails) => void; onPassport: (p: Details) => void; onStep?: (s: Step) => void; onBuy?: (item: string) => void; /** Tells the scene how much of the screen height the sheet covers (0 to 1), so the hero is framed above it. */ onSheet?: (share: number) => void; onDone: () => void;
}) {
  const [step, setStep] = useState<Step>(first), [editing, setEditing] = useState(editor), [mine, setMine] = useState(''), [info, setInfo] = useState(false), [guessed, setGuessed] = useState<number | null>(null), [pickedAt, setPickedAt] = useState<PlaceHit | null>(null), asked = useRef(false), nick = useNickCheck(look.name, ownNick), panel = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), sheet = useSheet([40, 62, 88], 1);
  // The scene frames the hero in the strip above the sheet, whatever height the sheet has now (a step, a drag, a snap).
  useEffect(() => {
    const el = panel.current;
    if (!el || !onSheet) return;
    const tell = () => onSheet(innerWidth < 768 ? el.offsetHeight / innerHeight : 0);
    const ro = new ResizeObserver(tell); ro.observe(el); tell();
    return () => { ro.disconnect(); onSheet(0.64); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (s: Step) => { setStep(s); setEditing(false); setInfo(false); onStep?.(s); };
  // A new player starts with a ready name; the dice gives another one.
  useEffect(() => { if (!look.name) onChange({ ...look, name: randomNick() }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A new step starts at its top, not where the last one was scrolled to.
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [step, editing]);
  const taken = nick === 'taken';
  const item = unpaid(look, owned), cost = item ? WEAR[item] : null, short = cost ? Math.max(0, cost.price - wallet) : 0, needAura = !!cost?.aura;
  // Only "free", "checking" and "offline" let the name pass: the server asks once more when the hero is saved.
  const ok = [nick !== 'short' && nick !== 'bad' && !taken, true, true, passportReady(passport) && (!passport.city.trim() || passport.place != null), !taken][step];
  const next = () => (step === LAST ? onDone() : go((step + 1) as Step));
  const back = () => (editing ? setEditing(false) : go((step - 1) as Step));
  const patch = (p: Partial<Details>) => onPassport({ ...passport, ...p });
  const dressed = professionOf(look);
  // Changing gender keeps the profession (as its other form); a custom look is rolled anew.
  const setGender = (g: Gender) => { if (look.gender === g) return; if (dressed) onChange(asProfession({ ...look, gender: g }, dressed)); else roll(g); };
  const roll = (g: Gender) => { onChange({ ...randomOwned(owned, look.name, g), pet: look.pet, petName: look.petName, petHat: look.petHat, petScarf: look.petScarf, petCoat: look.petCoat }); };
  const picked = new Set(details.hobbies), goals = new Set<string>(details.goals);
  // On the city step the device is asked once where it is; a city the player has already typed is never replaced.
  useEffect(() => {
    if (step !== AGE_STEP || asked.current || !guessCity) return;
    asked.current = true;
    void guessCity().then((g) => { if (g.city && g.place) { setGuessed(g.place); if (!passport.city.trim()) onPassport({ ...passport, city: g.city, place: g.place }); } }, () => undefined);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const buying = step < 2 && !!item && !!cost;
  const skippable = step === 1 ? !look.pet : step === 2 ? !details.hobbies.length && !details.goals.length && !passport.trait : false;
  const addMine = () => { const h = customHobby(mine); if (h && !picked.has(h) && !isRude(mine)) { onDetails({ ...details, hobbies: [...details.hobbies, h] }); setMine(''); } };
  const mineBad = !!mine.trim() && (!customHobby(mine) || isRude(mine)), customs = details.hobbies.filter(isCustomHobby);
  const toggleHobby = (id: string, on: boolean) => onDetails({ ...details, hobbies: on ? details.hobbies.filter((h) => h !== id) : [...details.hobbies, id as ProfileDetails['hobbies'][number]] });
  const label = buying ? (needAura ? `Потрібна аура ${cost.aura}` : short > 0 ? `Не вистачає ${short} ₴` : `Купити за ${cost.price} ₴`) : step === LAST ? 'Зайти в бар' : editing ? 'Готово' : skippable ? 'Пропустити' : 'Далі';
  const act = buying && item ? () => onBuy?.(item) : editing ? () => setEditing(false) : next;
  const blocked = buying ? busy || needAura || short > 0 || !onBuy : !ok || busy;
  const tall = step < 3;
  return (
    <>
    <span className="pointer-events-none absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 inline-flex items-center gap-1.5 rounded-full bg-wood py-1 pl-2 pr-3.5 text-base font-black text-gold shadow-lg" role="status" aria-label={`На рахунку ${wallet} гривень`}><WalletIcon />{wallet} ₴</span>
    <section ref={panel} style={tall && innerWidth < 768 ? sheet.style : undefined} role="dialog" aria-label={`Створення героя, ${editing ? 'свій образ' : STEPS[step]}`} className={`panel absolute inset-x-0 bottom-0 z-10 flex flex-col !rounded-b-none !rounded-t-3xl pt-3 md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:h-auto md:max-h-none md:w-[420px] md:!rounded-3xl md:pt-4 ${tall ? 'h-[62dvh]' : step === LAST ? 'max-h-[88dvh]' : 'max-h-[64dvh]'}`}>
      {tall && <Grabber handle={sheet.handle} label="Потягніть, щоб побачити більше або менше" />}
      <header className="flex items-center gap-2 px-4 pb-2 md:px-5">
        {step > 0 || editing ? <button className="hud-key shrink-0" aria-label="Назад" onClick={back}><Back /></button> : null}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-extrabold uppercase tracking-wider text-wood/60">{step === LAST ? 'Усе готово' : `Крок ${step + 1} з ${STEP_ICONS.length}`}</div>
          <ol className="mt-1.5 flex items-center" aria-label="Кроки">{STEP_ICONS.map((icon, i) => (
            <li key={icon} className="flex min-w-0 items-center" style={{ flex: i < STEP_ICONS.length - 1 ? '1 1 0' : '0 0 auto' }} aria-current={i === step ? 'step' : undefined}>
              <button type="button" disabled={i > step} onClick={() => i < step && go(i as Step)} aria-label={`${STEPS[i]}${i < step ? ', готово' : ''}`} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 transition-colors ${i === step ? 'border-cherry bg-white' : i < step ? 'border-cherry/40 bg-cherry/10' : 'border-transparent bg-cream-2 opacity-60'}`}><PolyIcon name={icon} size={22} /></button>
              {i < STEP_ICONS.length - 1 && <span className={`mx-1 h-1 min-w-2 flex-1 rounded-full transition-colors ${i < step ? 'bg-cherry' : 'bg-cream-2'}`} aria-hidden />}
            </li>))}
          </ol></div>
      </header>
      <div ref={body} className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [scrollbar-width:none] md:px-5 [&::-webkit-scrollbar]:hidden">
        {taken && step > 0 && <p role="alert" className="rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">Нікнейм «{look.name}» уже зайнятий. <button className="underline" onClick={() => go(0)}>Обрати інший</button></p>}
        {step === 0 && !editing && <>
          <Title hint="Його бачитимуть усі в барі. Змінити можна раз на 60 днів.">Як тебе називати?</Title>
          <Nick value={look.name} status={nick} onChange={(name) => onChange({ ...look, name })} dice={() => onChange({ ...look, name: randomNick() })} onEnter={ok ? next : undefined} />
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Стать героя">
            {GENDERS.map(([g, t]) => <button key={g} role="radio" aria-checked={look.gender === g} aria-pressed={look.gender === g} className="chip !min-h-11 justify-center" onClick={() => setGender(g)}>{t}</button>)}
          </div>
          <Sub note="Обери готового героя або створи свого">Ким ти працюєш?</Sub>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Герої">
            <button type="button" className="pick !justify-center !gap-1 !border-dashed text-cherry" onClick={() => setEditing(true)}><Dice className="h-9 w-9" /><span>Свій образ</span><span className="text-[11px] font-semibold text-wood/65">Редактор</span></button>
            {PROFESSIONS.map((p) => {
              const on = dressed === p.id, price = professionPrice(look, p.id, owned);
              return (
                <button key={p.id} type="button" className="pick" aria-pressed={on} onClick={() => onChange(asProfession(look, p.id))}>
                  <Shot of={{ look: asProfession(look, p.id), frame: 'outfit' }} className="h-28 w-full" />
                  <span>{p.name[look.gender]}</span>
                  {price > 0 && <b className={`price ${wallet < price ? '!bg-cherry' : ''}`}>{price} ₴</b>}
                </button>
              );
            })}
          </div>
        </>}
        {step === 0 && editing && <>
          <Title hint="Кубик змінює все одразу. Далі обери частини й кольори.">Свій образ</Title>
          <Builder look={look} owned={owned} onChange={onChange} wallet={wallet} />
        </>}
        {step === 1 && <>
          <Title hint="Можна пропустити й додати потім.">Хто прийде з тобою?</Title>
          <Companion look={look} owned={owned} onChange={onChange} />
        </>}
        {buying && (needAura || short > 0) && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-cherry/10 p-2.5 text-sm font-bold text-cherry">
            <span className="min-w-0 flex-1">{needAura ? `Для цього потрібна аура ${cost.aura}.` : `Потрібно ${cost.price} ₴, а на рахунку ${wallet} ₴.`}</span>
            <button type="button" className="chip !min-h-10 shrink-0" onClick={() => setInfo(true)} aria-label="Як заробити гривні">Як заробити</button>
          </div>
        )}
        {step === 2 && <>
          <Title hint={`Обери до ${MAX_HOBBIES}. Так гостям буде про що з тобою поговорити.`}>Що тобі до вподоби?</Title>
          {HOBBY_GROUPS.map(([title, list]) => (
            <div key={title} role="group" aria-label={title}>
              <h3 className="mb-1.5 text-xs font-black uppercase tracking-[0.14em] text-wood/60">{title}</h3>
              <div className="flex flex-wrap gap-2">
                {list.map(([id, t]) => { const on = picked.has(id); return <button key={id} type="button" className="chip inline-flex !min-h-11 items-center gap-1.5 !pl-2 !pr-3.5" aria-pressed={on} disabled={!on && picked.size >= MAX_HOBBIES} onClick={() => toggleHobby(id, on)}><PolyIcon name={id} size={24} />{t}</button>; })}
              </div>
            </div>
          ))}
          <div role="group" aria-label="Твоє захоплення">
            <h3 className="mb-1.5 text-xs font-black uppercase tracking-[0.14em] text-wood/60">Своє</h3>
            {customs.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{customs.map((id) => <button key={id} type="button" className="chip inline-flex !min-h-11 items-center gap-1.5 !pl-2 !pr-3.5" aria-pressed aria-label={`${hobbyLabel(id)}, прибрати`} onClick={() => toggleHobby(id, true)}><PolyIcon name="soul" size={24} />{hobbyLabel(id)}<span aria-hidden>×</span></button>)}</div>}
            {customs.length < MAX_CUSTOM_HOBBIES && picked.size < MAX_HOBBIES
              ? <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addMine(); }}>
                  <input className="field min-w-0 flex-1" value={mine} maxLength={20} autoComplete="off" placeholder="Наприклад, йога" aria-label="Додати своє захоплення" aria-invalid={mineBad} onChange={(e) => setMine(e.target.value)} />
                  <button type="submit" className="btn btn-ghost !min-h-12 shrink-0" disabled={!mine.trim() || mineBad}>Додати</button>
                </form>
              : <p className="text-xs font-semibold text-wood/65">{customs.length >= MAX_CUSTOM_HOBBIES ? `Своїх можна ${MAX_CUSTOM_HOBBIES}.` : 'Вільних місць немає.'}</p>}
            {mineBad && <p className="mt-1 text-xs font-bold text-cherry" role="alert">{customHobby(mine) ? 'Це слово не підходить.' : 'Тільки літери, пробіл і дефіс, від 2 до 20 знаків.'}</p>}
          </div>
          <p className="text-xs font-bold text-wood/65" aria-live="polite">Обрано {picked.size} з {MAX_HOBBIES}</p>
          <Sub note={`Обери до ${MAX_GOALS}. Це побачать інші гравці.`}>Що ти шукаєш у барі?</Sub>
          <div className="grid gap-2" role="group" aria-label="Мета">
            {GOALS.map(([id, t, d]) => { const on = goals.has(id); return <button key={id} type="button" className="pick !flex-row !items-center !gap-3 !px-3 !py-2.5 !text-left" aria-pressed={on} disabled={!on && goals.size >= MAX_GOALS} onClick={() => onDetails({ ...details, goals: on ? details.goals.filter((g) => g !== id) : [...details.goals, id] })}><PolyIcon name={id} size={36} /><span className="block min-w-0 flex-1 text-left"><b className="block text-base leading-tight">{t}</b><span className="text-xs font-semibold leading-snug text-wood/70">{d}</span></span></button>; })}
          </div>
          <Sub note="Обери один. Це буде в посвідченні.">Який у тебе характер?</Sub>
          <div className="grid gap-2" role="radiogroup" aria-label="Характер">
            {TRAITS.map(([id, t, d]) => <button key={id} role="radio" aria-checked={passport.trait === id} className="pick !flex-row !items-center !gap-3 !px-3 !py-2.5 !text-left" aria-pressed={passport.trait === id} onClick={() => patch({ trait: passport.trait === id ? '' : id })}><PolyIcon name={id} size={36} /><span className="block min-w-0 flex-1 text-left"><b className="block text-base leading-tight">{t}</b><span className="text-xs font-semibold leading-snug text-wood/70">{d}</span></span></button>)}
          </div>
        </>}
        {step === 3 && <>
          <Title hint={`У бар пускають з ${MIN_AGE} років. Дату народження не збираємо. Місто можна пропустити.`}>Де ти і що про тебе знати?</Title>
          <div className="grid gap-3">
            <label className="grid gap-1 text-sm font-bold">Вік
              <span className="flex items-center gap-1.5">
                <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Менше" onClick={() => patch({ age: Math.max(MIN_AGE, (passport.age ?? MIN_AGE + 1) - 1) })}>−</button>
                <input className="field !w-16 text-center text-lg" inputMode="numeric" value={passport.age ?? ''} placeholder="18+" onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 2)); patch({ age: e.target.value === '' ? null : n }); }} />
                <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Більше" onClick={() => patch({ age: Math.min(MAX_AGE, (passport.age ?? MIN_AGE - 1) + 1) })}>+</button>
              </span>
            </label>
            <PlaceField passport={passport} onChange={onPassport} search={searchPlaces} onShown={setPickedAt} />
            <CityMap load={loadMap} at={pickedAt} />
          </div>
          {passport.age !== null && (passport.age < MIN_AGE || passport.age > MAX_AGE) && <p className="-mt-1 text-xs font-bold text-cherry" role="alert">У бар пускають з {MIN_AGE} років (до {MAX_AGE}).</p>}
          {guessed !== null && passport.place === guessed && <p className="-mt-1 text-xs font-bold text-wood/65" role="status">Місто визначено автоматично. Обери інше, якщо це не так.</p>}
          <label className="grid gap-1 text-sm font-bold"><span>Про себе <span className="font-semibold text-wood/60">Можна пропустити</span></span>
            <textarea className="field min-h-20 resize-none text-base" value={details.bio} maxLength={MAX_BIO_LENGTH} placeholder="Що любиш у барі та поза ним?" onChange={(e) => onDetails({ ...details, bio: e.target.value })} />
            <span className="text-right text-xs font-semibold text-wood/60">{details.bio.length}/{MAX_BIO_LENGTH}</span>
          </label>
          <Sub>Збережи героя</Sub>
          {telegram && <TelegramLink {...telegram} share={details.share_socials} lock={ownNick && telegram.linked && !email ? TG_LOCK : ''} onShare={(on) => onDetails({ ...details, share_socials: on })} />}
          {onEmail && <EmailLink email={email} onChange={onEmail} lock={ownNick && email && !telegram?.linked ? MAIL_LOCK : ''} />}
        </>}
        {step === LAST && <>
          <Title hint="Бармен перевірить його біля дверей.">Твоє посвідчення</Title>
          <Passport look={look} passport={passport} details={details} telegram={telegram?.username ?? null} />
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
