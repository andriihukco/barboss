import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointer, type ReactNode } from 'react';
import { BAR_NAME, NPC_NAMES, PET_FOOD, REWARDS, RULES } from '../game/content';
import { CONTACTS, SOCIALS, type Contact } from '../game/contacts';
import { NOTE_MAX, STEPS, reviewProblem, type Book, type Scale } from '../game/guestbook';
import { MAX_STAGE, OPEN_AT, SEATS } from '../game/layout';
import { CAT_COOLDOWN, FEED_NEEDS, PET_COOLDOWN } from '../game/feeding';
import { SONG_PRICE } from '../game/queue';
import { store, type PastGuest } from '../net/store';
import type { Appearance } from '../models/look';
import { AURA, AURA_FIXED, BADGES, EMPTY_STATS, LEVEL_TITLES, achievements, auraLine, type PlayerStats } from '../game/ranks';
import { AchievementGrid } from './Achievements';
import { Shot } from './Shot';
import { usePlayerMap } from './usePlayerMap';
import { EarnList } from './Earn';
import { Install } from './Install';
import { pwa } from '../net/pwa';
import { ArtAura, ArtEarn, ArtFeed, ArtHall, ScaleIcon } from './BookArt';
import { MARKS, drawPlan, edgeOf, hallSize, planSize, type Mark, type PlanState } from './plan';
import './book.css';

const KEYS: [string, string][] = [['WASD', 'ходити'], ['Клік', 'підійти або обрати дію'], ['E', 'використати те, що поруч'], ['C', 'вид від першої чи третьої особи'], ['Q', 'жести й емоції'], ['V', 'мікрофон'], ['I', 'інвентар'], ['H', 'сховати інтерфейс']];
/** How often the live pages are drawn again, in milliseconds. */
const EVERY = 200;
/** The leaf turns this far, in degrees; past 90 it is edge-on and hidden. */
const FLAT = 100;
const TURN_MS = 620;
/** A drag this long (fraction of the page width) or this fast (px per ms) finishes the turn. */
const FAR = 0.28, FAST = 0.45;

/** Icons on a 24 grid, drawn as strokes. */
const ICON = {
  about: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5h.01',
  rules: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4',
  how: 'M8 5l11 7-11 7z',
  mech: 'M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3z',
  pin: 'M12 21s-6-5.6-6-10.5a6 6 0 0 1 12 0C18 15.4 12 21 12 21zM12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  guests: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M17 5a3 3 0 0 1 0 6M18 14c2.4.6 3.5 2.5 3.5 6',
  book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  contacts: 'M4 5h16v11H9l-5 4z',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4',
  food: 'M3 12h18a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8zM8 9c0-2 1.5-3 4-3s4 1 4 3',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  give: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M18 8v6M15 11h6',
  crown: 'M4 18h16l1-10-5 4-4-7-4 7-5-4z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  up: 'M12 19V5M6 11l6-6 6 6',
  cat: 'M5 4l4 3h6l4-3v9a7 7 0 0 1-14 0zM9.5 12h.01M14.5 12h.01M11 15.5l1 .8 1-.8',
  app: 'M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4zM12 8v8M8 12h8',
} as const;
type IconName = keyof typeof ICON;
const Icon = ({ name, className = 'size-5' }: { name: IconName; className?: string }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false"><path d={ICON[name]} /></svg>;

const PAGES: { id: string; title: string; icon: IconName }[] = [
  { id: 'about', title: 'Про гру', icon: 'about' }, { id: 'rules', title: 'Правила', icon: 'rules' }, { id: 'how', title: 'Як грати', icon: 'how' }, { id: 'mech', title: 'Механіка', icon: 'mech' },
  { id: 'guide', title: 'Довідник', icon: 'crown' }, { id: 'map', title: 'План зали', icon: 'map' }, { id: 'guests', title: 'Гості', icon: 'guests' }, { id: 'where', title: 'Звідки', icon: 'pin' }, { id: 'book', title: 'Відгуки', icon: 'book' }, { id: 'app', title: 'На екран', icon: 'app' }, { id: 'contacts', title: 'Контакти', icon: 'contacts' },
];
const LAST = PAGES.length - 1;
const GUESTBOOK = PAGES.findIndex((p) => p.id === 'book');

const Unavailable = () => <p role="alert" className="text-sm text-cherry">Дані зараз недоступні. Спробуйте трохи згодом.</p>;

function About({ go }: { go: (i: number) => void }) {
  return <>
    <h2>{BAR_NAME}</h2>
    <p className="mt-2">Український онлайн-бар. Заходьте до зали, замовляйте коктейлі, співайте в караоке, грайте в більярд, хокей і настільні ігри, знайомтеся з людьми. Чим більше гравців, тим більшою стає зала.</p>
    <p className="mt-2 text-[13px] text-wood/75">Гра для повнолітніх, 18+. Гроші в грі несправжні, алкоголь теж.</p>
    <h3 className="mt-5 font-black">Зміст</h3>
    <nav className="book-toc mt-1" aria-label="Зміст">
      {PAGES.slice(1).map((p, i) => <button key={p.id} onClick={() => go(i + 1)}><span className="flex items-center gap-2"><Icon name={p.icon} className="size-5 text-cherry" />{p.id === 'book' ? 'Книга відгуків' : p.title}</span><span>{i + 2}</span></button>)}
    </nav>
  </>;
}

function Rules() {
  return <>
    <h2>Правила</h2>
    <ul className="mt-3 grid gap-3">
      {RULES.map(([title, text, icon]) => <li key={title} className="flex gap-3">
        <svg viewBox="0 0 24 24" className="size-8 shrink-0 text-cherry" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon} /></svg>
        <div><b>{title}.</b> {text}</div>
      </li>)}
    </ul>
    <p className="mt-4 text-sm">Порушників можна поскаржитися через телефон у грі. Грубі порушення закінчуються блокуванням.</p>
  </>;
}

function HowTo() {
  return <>
    <h2>Як грати</h2>
    <h3 className="mt-3 font-black">Як заробити</h3>
    <EarnList className="mt-1" />
    <h3 className="mt-4 font-black">Керування</h3>
    <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{KEYS.map(([k, label]) => <li key={k}><b>{k}</b>: {label}</li>)}</ul>
  </>;
}

/** A row of steps: what the player does, and what comes of it. */
const Flow = ({ steps }: { steps: [IconName, string][] }) => (
  <ol className="book-flow" aria-label="Послідовність">
    {steps.map(([icon, label], i) => <li key={label}>{i > 0 && <span className="book-arrow" aria-hidden>→</span>}<span className="book-step"><Icon name={icon} className="size-5" /><span>{label}</span></span></li>)}
  </ol>
);
const Card = ({ art, title, children, flow }: { art: ReactNode; title: string; children: ReactNode; flow: [IconName, string][] }) => (
  <article className="book-card">
    <div className="book-card-art">{art}</div>
    <div className="min-w-0"><h3 className="font-black">{title}</h3><div className="mt-1 text-sm">{children}</div><Flow steps={flow} /></div>
  </article>
);

/** Every rule of the game that is not a prohibition: money, needs, friends, aura and the hall. All numbers come from the same code the game runs on. */
function Mechanics({ go }: { go: (i: number) => void }) {
  const food = PET_FOOD.map((f) => `${f.price} ₴ за ${f.qty}`).join(' або ');
  return <>
    <h2>Механіка гри</h2>
    <p className="mt-1 text-sm">Усе, що можна робити в барі, і що з цього виходить.</p>
    <div className="mt-3 grid gap-4">
      <Card art={<ArtEarn />} title="Гроші" flow={[['how', 'Робота чи гра'], ['coin', 'Гривні'], ['food', 'Покупки']]}>
        Гривні дають за коктейлі за рецептом, миття посуду, ігри, караоке й піаніно: до {REWARDS.serve_perfect} ₴ за один раз. Їх витрачають на пісні в автоматі ({SONG_PRICE} ₴), їжу, одяг і корм. Суми дивіться на сторінці «Як грати».
      </Card>
      <Card art={<ArtFeed />} title="Погодуй кота" flow={[['food', 'Корм'], ['cat', 'Кіт їсть'], ['heart', `Веселощі +${FEED_NEEDS.fun}`]]}>
        Корм продають у зоомагазині біля парку: {food}. Натисніть на вуличного кота або свого друга і оберіть «Погодувати»: порція піде, тварина поїсть, а ви отримаєте веселощі +{FEED_NEEDS.fun} і спілкування +{FEED_NEEDS.social}. Кіт знову голодний через {CAT_COOLDOWN} с, ваш улюбленець через {PET_COOLDOWN} с. Без корму нічого не станеться.
      </Card>
      <Card art={<ArtAura />} title="Отримай ауру" flow={[['give', 'Гравець дає +1'], ['mech', 'Аура росте'], ['crown', 'Корона, німб']]}>
        Аура — це оцінка від інших гравців. Біля людини в залі оберіть «+1 аура». Давати можна після 10 хвилин гри і з нікнеймом, не більше трьох разів на добу й не частіше разу на добу одній людині. Аура відкриває одяг: корона від 10, німб від 25.
      </Card>
      <Card art={<ArtHall />} title="Зала росте" flow={[['guests', 'Більше гравців'], ['up', 'Стіна відсувається'], ['map', 'Більше місць']]}>
        Коли в барі {OPEN_AT.join(', ')} гравців, відкривається нова секція. Загалом їх {MAX_STAGE + 1}. План із місцями дивіться на сторінці «План зали».
      </Card>
    </div>
    <section className="mt-4">
      <h3 className="font-black">Шкали самопочуття</h3>
      <p className="mt-1 text-sm">На телефоні в грі є п’ять шкал: спрага, енергія, веселощі, спілкування й здоров’я. Вони з часом спадають, а випити, присісти, потанцювати чи побалакати піднімає їх. Коли будь-яка впаде до 30, гра покаже тривогу.</p>
      <button className="btn btn-primary mt-3" onClick={() => go(GUESTBOOK)}>Залишити відгук про бар</button>
    </section>
  </>;
}

function MapPage({ plan }: { plan: PlanState | null }) {
  const canvas = useRef<HTMLCanvasElement>(null), size = plan && planSize(plan);
  useEffect(() => {
    const el = canvas.current, c = el?.getContext('2d');
    if (!el || !c || !plan) return;
    const k = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
    if (el.width !== Math.round(w * k) || el.height !== Math.round(h * k)) { el.width = Math.round(w * k); el.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); drawPlan(c, plan, 0, 0, w, h, true);
  }, [plan]);
  // Opened, or grown: show the part where the player is.
  const wide = size?.[0];
  useEffect(() => {
    const el = canvas.current, me = plan?.people.find((m) => m.kind === 'me');
    if (el?.parentElement && plan && wide) el.parentElement.scrollLeft = (((me?.x ?? 0) - edgeOf(plan)) / wide) * el.clientWidth - el.parentElement.clientWidth / 2;
  }, [wide]);
  const hall = plan && hallSize(plan), next = plan ? OPEN_AT[plan.stage] : undefined;
  const count = (k: Mark['kind']) => plan?.people.filter((m) => m.kind === k).length ?? 0;
  return <>
    <h2>План зали</h2>
    {plan && size && hall ? <>
      {/* A grown hall is wider than a phone: the plan scrolls sideways instead of shrinking. Dragging here scrolls the plan, it does not turn the page. */}
      <div data-noswipe className="overflow-x-auto rounded-xl border border-wood/15 bg-cream-2" tabIndex={0} aria-label="План зали, можна гортати вбік">
        <canvas ref={canvas} role="img" aria-label={`План зали згори: ${hall.w.toFixed(0)} на ${hall.d} метрів, людей: ${plan.people.length}`} className="mx-auto block" style={{ width: `max(min(100%, calc(44dvh * ${size[0] / size[1]})), ${Math.round(size[0] * 14)}px)`, aspectRatio: `${size[0]} / ${size[1]}` }} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold">
        {(Object.keys(MARKS) as Mark['kind'][]).map((k) => <li key={k} className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: MARKS[k][0] }} />{MARKS[k][1]}{k !== 'me' && `: ${count(k)}`}</li>)}
      </ul>
      <p className="mt-2 text-sm">Зараз зала має {hall.area} м² і {SEATS.filter((s) => s.stage <= plan.stage).length} місць, відкрито секцій: {plan.stage + 1} з {MAX_STAGE + 1}. {next ? `Коли гравців стане ${next}, стіна відсунеться і зала виросте.` : 'Більшою вона вже не буває.'}</p>
    </> : <Unavailable />}
  </>;
}

/** One guest as a tile: face, name, aura. Players open their profile; computer guests and barmen do not. */
function GuestTile({ nick, aura, vip, look, note, onOpen }: { nick: string; aura?: number; vip?: boolean; look?: Appearance; note?: string; onOpen?: () => void }) {
  const body = <>
    {look ? <Shot of={{ look, frame: 'face' }} className="size-14 rounded-full bg-gradient-to-br from-[#f3d9b8] to-[#b3123d]/20" /> : <span className="grid size-14 place-content-center rounded-full bg-wood/10 text-xl font-black text-wood/70" aria-hidden>{nick.slice(0, 1).toUpperCase()}</span>}
    <span className="w-full truncate text-sm font-black">{nick}{vip && ' ◆'}</span>
    {(aura !== undefined || note) && <span className="text-xs font-semibold text-wood/65">{aura !== undefined ? `✦ ${aura}` : ''}{note ? `${aura !== undefined ? ' · ' : ''}${note}` : ''}</span>}
  </>;
  const cls = 'grid min-h-11 w-full justify-items-center gap-1 rounded-xl border border-wood/10 bg-white/60 p-2 text-center';
  return onOpen ? <button className={`${cls} hover:border-cherry/40 focus-visible:border-cherry active:scale-[.98]`} onClick={onOpen} aria-label={`Профіль ${nick}`}>{body}</button> : <div className={cls}>{body}</div>;
}
const GRID = 'mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5';
/** "Сьогодні", "Вчора", or the date with the day of the week. Days come as Kyiv dates. */
function dayTitle(day: string): string {
  const kyiv = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' }), now = new Date();
  if (day === kyiv(now)) return 'Сьогодні';
  if (day === kyiv(new Date(now.getTime() - 86_400_000))) return 'Вчора';
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' });
}
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' });

const UkraineMap = lazy(() => import('./UkraineMap').then((m) => ({ default: m.UkraineMap })));
/** Where the players are from: the low-poly map, counted by place (groups under three people are never shown). */
function Where() {
  const [data, retry] = usePlayerMap(store.playerMap);
  return <>
    <h2>Звідки гравці</h2>
    <p className="mb-2 text-sm text-wood/70">Місто гравець вказує у своєму паспорті. Торкнись групи, щоб наблизити.</p>
    <Suspense fallback={<p className="text-sm font-bold" role="status">Завантажую карту</p>}><UkraineMap data={data} onRetry={retry} /></Suspense>
  </>;
}
function Guests({ plan, past, onProfile }: { plan: PlanState | null; past: PastGuest[] | null | 'failed'; onProfile?: (nick: string) => void }) {
  const known = new Map((Array.isArray(past) ? past : []).map((g) => [g.nick, g] as const));
  const here = plan?.people.filter((m) => m.kind === 'me' || m.kind === 'player').sort((a, b) => +(b.kind === 'me') - +(a.kind === 'me')) ?? [];
  const others = plan?.people.filter((m) => m.kind === 'staff' || m.kind === 'guest') ?? [];
  const days = Array.isArray(past) ? [...past.reduce((map, g) => map.set(g.day, [...(map.get(g.day) ?? []), g]), new Map<string, PastGuest[]>())] : [];
  return <>
    <h2>Гості</h2>
    <h3 className="mt-2 font-black">Зараз у барі: {here.length}</h3>
    {plan ? here.length ? <div className={GRID}>{here.map((m, i) => {
      const g = known.get(m.name);
      return <GuestTile key={`${m.name}${i}`} nick={m.name} aura={g?.aura} vip={g?.vip} look={g?.look} note={m.kind === 'me' ? 'ви' : undefined} onOpen={onProfile && m.name !== 'Гість' ? () => onProfile(m.name) : undefined} />;
    })}</div> : <p className="mt-1 text-sm text-wood/60">Нікого з гравців.</p> : <Unavailable />}
    {!!others.length && <p className="mt-2 text-sm text-wood/70">Ще в залі: {others.map((m) => m.name).join(', ')}.</p>}
    <h3 className="mt-5 font-black">Хто заходив</h3>
    {past === null ? <div className={GRID} role="status" aria-label="Завантаження гостей">{[0, 1, 2].map((i) => <span key={i} className="h-24 animate-pulse rounded-xl bg-wood/10" />)}</div>
      : past === 'failed' ? <Unavailable />
      : !days.length ? <p className="mt-1 text-sm text-wood/60">За 30 днів ще нікого.</p>
      : days.map(([day, list]) => <section key={day} className="mt-3" aria-label={dayTitle(day)}>
        <h4 className="sticky top-0 z-[1] -mx-1 bg-[#faf8f5]/95 px-1 py-1 text-sm font-black text-cherry first-letter:uppercase">{dayTitle(day)} <span className="font-semibold text-wood/60">· {list.length}</span></h4>
        <div className={GRID}>{list.map((g) => <GuestTile key={g.nick} nick={g.nick} aura={g.aura} vip={g.vip} look={g.look} note={hhmm(g.at)} onOpen={onProfile ? () => onProfile(g.nick) : undefined} />)}</div>
      </section>)}
    <h3 className="mt-5 font-black">Постійні відвідувачі</h3>
    <p className="mt-1 text-sm">{[...NPC_NAMES.female, ...NPC_NAMES.male].join(', ')}.</p>
  </>;
}

/** Everything in one place: controls, money, aura, levels, roles and every achievement, with the reader's own progress. */
function Guide({ mine }: { mine: PlayerStats | null }) {
  const plus = [...Object.values(AURA).filter((r) => r.delta > 0).map((r) => [r.label, r.delta, r.cap] as const), ...AURA_FIXED.filter(([, d]) => d > 0).map(([l, d]) => [l, d, 0] as const)];
  const minus = [...Object.values(AURA).filter((r) => r.delta < 0).map((r) => [r.label, r.delta, r.cap] as const), ...AURA_FIXED.filter(([, d]) => d < 0).map(([l, d]) => [l, d, 0] as const)];
  const Row = ({ label, d, cap }: { label: string; d: number; cap: number }) => <li className="flex justify-between gap-3 border-b border-wood/10 py-1.5 last:border-0"><span>{label}{cap ? <span className="text-wood/55"> · до {cap} на добу</span> : null}</span><b className={`shrink-0 ${d < 0 ? 'text-cherry' : ''}`}>{auraLine(d)}</b></li>;
  return <>
    <h2>Довідник</h2>
    <p className="mt-1 text-sm">Усі правила бару в одному місці. Числа беруться з того самого коду, за яким працює гра.</p>
    <h3 className="mt-4 font-black">Керування</h3>
    <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{KEYS.map(([k, label]) => <li key={k}><b>{k}</b>: {label}</li>)}</ul>
    <p className="mt-2 text-sm">На телефоні: торкніться підлоги, щоб піти; торкніться людини чи речі, щоб обрати дію. Інвентар, мікрофон і чат — кнопки внизу екрана.</p>
    <h3 className="mt-4 font-black">Економіка</h3>
    <p className="mt-1 text-sm">Гроші в грі — гривні, несправжні. Їх заробляють роботою та іграми і витрачають на коктейлі, їжу, пісні в автоматі ({SONG_PRICE} ₴), одяг, корм для тварин і рекламу на вулиці. Баланс видно в телефоні.</p>
    <EarnList className="mt-1" />
    <p className="mt-2 text-sm">Деякий одяг відкривається аурою: корона від 10, німб від 25.</p>
    <h3 className="mt-4 font-black">Аура: плюс</h3>
    <ul className="mt-1 text-sm">{plus.map(([l, d, c]) => <Row key={l} label={l} d={d} cap={c} />)}</ul>
    <p className="mt-1 text-xs text-wood/65">Дарувати ауру іншому гравцю можна після 10 хвилин гри, до 3 разів на добу і одній людині раз на добу.</p>
    <h3 className="mt-4 font-black">Аура: мінус</h3>
    <ul className="mt-1 text-sm">{minus.map(([l, d, c]) => <Row key={l} label={l} d={d} cap={c} />)}</ul>
    <p className="mt-1 text-xs text-wood/65">Аура не опускається нижче нуля. Гра показує лише зміну аури, без пояснень: правила тут.</p>
    <h3 className="mt-4 font-black">Рівні</h3>
    <p className="mt-1 text-sm">Досвід: 20 за кожне досягнення, 10 за кожен день у барі, 2 за кожну одиницю аури. Рівень 2 — від 50 досвіду, 3 — від 150, 4 — від 300, і далі ширшими кроками.</p>
    <ul className="mt-1 grid grid-cols-2 gap-x-3 text-sm">{LEVEL_TITLES.map(([n, t]) => <li key={n}><b>{n}+</b>: {t}</li>)}</ul>
    <h3 className="mt-4 font-black">Ролі на профілі</h3>
    <ul className="mt-1 text-sm">{Object.values(BADGES).map((b) => <li key={b.label} className="border-b border-wood/10 py-1.5 last:border-0"><b>{b.label}</b>: {b.text}</li>)}</ul>
    <h3 className="mt-4 font-black">Досягнення</h3>
    <p className="mt-1 mb-2 text-sm">{mine ? 'Під кожним — ваш поступ.' : 'Відкрийте книгу в барі під своїм ім’ям, щоб бачити свій поступ.'}</p>
    <AchievementGrid list={achievements(mine ?? EMPTY_STATS)} />
  </>;
}

/** How the guest book talks to the server. Stories pass a stand-in. */
export interface BookApi { load: () => Promise<Book>; save: (scale: Scale, rating: number, note: string) => Promise<Book>; remove: () => Promise<Book> }
const LIVE: BookApi = { load: store.book, save: store.review, remove: store.withdrawReview };

type Say = { ok: boolean; text: string } | null;
interface Shelf { book: Book | null; failed: boolean; load: () => void; save: (s: Scale, r: number, n: string) => Promise<boolean>; remove: () => Promise<void>; busy: boolean; say: Say }
/** The book is fetched once when the corner opens, so turning pages back and forth does not reload it. */
function useShelf(api: BookApi): Shelf {
  const [book, setBook] = useState<Book | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [say, setSay] = useState<Say>(null);
  const alive = useRef(true);
  const load = useCallback(() => { setFailed(false); api.load().then((b) => alive.current && setBook(b), () => alive.current && setFailed(true)); }, [api]);
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [load]);
  const run = async (job: () => Promise<Book>, done: string): Promise<boolean> => {
    setBusy(true); setSay(null);
    try { const b = await job(); if (alive.current) { setBook(b); setSay({ ok: true, text: done }); } return true; }
    catch (e) { if (alive.current) setSay({ ok: false, text: (e as Error).message }); return false; }
    finally { if (alive.current) setBusy(false); }
  };
  return { book, failed, load, busy, say, save: (s, r, n) => run(() => api.save(s, r, n), 'Відгук збережено'), remove: async () => void (await run(() => api.remove(), 'Відгук прибрано')) };
}

/** Ukrainian plural: 1 відгук, 2 відгуки, 5 відгуків. */
const reviews = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'відгук' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'відгуки' : 'відгуків'}`;
const mean = (n: number) => n.toFixed(1).replace('.', ',');
const day = (iso: string) => new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });

/** A row of marks on one scale: `n` filled, the rest pale. */
const Marks = ({ n, size = 18 }: { n: number; size?: number }) => <span className="inline-flex" role="img" aria-label={`${n} з 5 зірок`}>{[1, 2, 3, 4, 5].map((i) => <ScaleIcon key={i} scale="star" on={i <= n} size={size} />)}</span>;

function Guestbook({ shelf }: { shelf: Shelf }) {
  const { book, failed, busy, say } = shelf, mine = book?.mine ?? null;
  const scale: Scale = 'star', [rating, setRating] = useState(0), [hover, setHover] = useState(0), [note, setNote] = useState(''), [touched, setTouched] = useState(false);
  // My earlier entry fills the form once, so it can be changed.
  useEffect(() => { if (mine && !touched) { setRating(mine.rating); setNote(mine.note); } }, [mine, touched]);
  const problem = reviewProblem(note), shown = hover || rating;
  const edit = <T,>(f: (v: T) => void) => (v: T) => { setTouched(true); f(v); };
  const submit = () => { if (rating && !problem && !busy) void shelf.save(scale, rating, note.trim()).then((ok) => ok && setTouched(false)); };
  return <>
    <h2>Книга відгуків</h2>
    <p className="mt-1 text-sm">Оцініть бар від 1 до 5 зірок. Одна думка від людини: новий відгук замінює попередній.</p>
    {failed ? <div role="alert" className="mt-3 rounded-xl border border-cherry/30 bg-cherry/5 p-3 text-sm"><p>Книга відгуків зараз недоступна.</p><button className="btn btn-primary mt-2" onClick={shelf.load}>Спробувати ще раз</button></div>
      : !book ? <p className="mt-3 text-sm text-wood/70" role="status">Відкриваємо книгу…</p>
      : <div className="mt-3 flex items-center gap-3 rounded-xl bg-cream-2 p-3">
        <b className="text-3xl font-black text-cherry" aria-label={book.count ? `Середня оцінка ${mean(book.avg)} з 5` : 'Оцінок ще немає'}>{book.count ? mean(book.avg) : '–'}</b>
        <div className="text-sm"><b>Середня оцінка</b><div className="text-wood/75">{book.count ? `${reviews(book.count)}, шкала від 1 до 5` : 'Відгуків ще немає. Залиште перший.'}</div></div>
      </div>}

    <form className="book-form mt-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <fieldset>
        <legend className="font-black">1. Скільки зірок</legend>
        <div className="book-rate" onPointerLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => <label key={i} data-hot={i <= shown ? '' : undefined} onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}>
            <input type="radio" name="rating" className="sr-only" checked={rating === i} onChange={() => edit(setRating)(i)} aria-label={`${i} з 5: ${STEPS[i - 1]}`} />
            <ScaleIcon scale={scale} on={i <= shown} size={40} />
          </label>)}
        </div>
        <p className="book-step-name" aria-live="polite">{shown ? `${shown} з 5: ${STEPS[shown - 1]}` : 'Оберіть оцінку'}</p>
      </fieldset>
      <label className="mt-3 block"><span className="font-black">2. Кілька слів <span className="font-normal text-wood/60">(можна пропустити)</span></span>
        <textarea className="book-note" rows={2} maxLength={NOTE_MAX} value={note} onChange={(e) => edit(setNote)(e.target.value)} placeholder="Що сподобалось у барі?" aria-invalid={!!problem} aria-describedby="book-note-help" />
      </label>
      <p id="book-note-help" className={`mt-1 text-[13px] ${problem ? 'font-semibold text-cherry' : 'text-wood/70'}`}>{problem === 'review_rude' ? 'Приберіть грубі слова.' : problem === 'review_link' ? 'Посилання й контакти не можна.' : problem ? 'Занадто довго.' : `${note.length} з ${NOTE_MAX}`}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-primary" disabled={!rating || !!problem || busy} aria-disabled={!rating || !!problem || busy}>{busy ? 'Зберігаємо…' : mine ? 'Оновити відгук' : 'Залишити відгук'}</button>
        {mine && <button type="button" className="chip" disabled={busy} onClick={() => { void shelf.remove().then(() => { setTouched(true); setRating(0); setNote(''); }); }}>Прибрати мій відгук</button>}
        {!rating && <span className="text-[13px] text-wood/70">Спершу оберіть оцінку</span>}
      </div>
      <p role={say && !say.ok ? 'alert' : 'status'} className={`mt-2 min-h-5 text-sm font-semibold ${say?.ok ? 'text-[#3d7a12]' : 'text-cherry'}`}>{say?.text}</p>
    </form>

    {book && book.entries.length > 0 && <section className="mt-3">
      <h3 className="font-black">Останні відгуки</h3>
      <ul className="mt-1">
        {book.entries.map((r) => <li key={`${r.nick}${r.at}`} className="book-entry">
          <div className="flex flex-wrap items-center justify-between gap-x-3"><b>{r.nick}{r.me && <span className="book-me">ви</span>}</b><span className="text-[12px] text-wood/60">{day(r.at)}</span></div>
          <Marks n={r.rating} />
          {r.note && <p className="mt-0.5 text-sm">{r.note}</p>}
        </li>)}
      </ul>
    </section>}
  </>;
}

const Row = ({ c }: { c: Contact }) => (
  <li className="flex items-center justify-between gap-3 border-b border-wood/10 py-2 last:border-0">
    <div><b>{c.label}</b><div className="text-[13px] text-wood/75">{c.note}</div></div>
    {c.href ? <a className="btn btn-primary shrink-0" href={c.href} target="_blank" rel="noopener noreferrer">Відкрити</a> : <span className="text-[13px] text-wood/60">скоро</span>}
  </li>
);
/** Add the bar to the home screen, and what the microphone is for. */
function AppPage() {
  const way = pwa.way();
  return <>
    <h2>Додати на екран</h2>
    <p className="mt-2">Іконка на екрані, гра на весь екран без адресного рядка.</p>
    <div className="mt-3">
      {way === 'installed' ? <p role="status" className="font-bold">Бар уже є на вашому екрані.</p>
        : way === 'none' ? <p className="text-sm text-wood/75">Цей браузер не вміє додавати сайти на екран. Відкрийте бар у Safari чи Chrome.</p>
        : <Install />}
    </div>
    <h3 className="mt-5 font-black">Мікрофон</h3>
    <p className="mt-1 text-sm">Мікрофон не потрібен. Без нього ви слухаєте, а говорити можна будь-коли кнопкою вгорі.</p>
  </>;
}
function Contacts() {
  return <>
    <h2>Контакти</h2>
    <ul className="mt-2">{CONTACTS.map((c) => <Row key={c.label} c={c} />)}</ul>
    <h3 className="mt-4 font-black">Ми в соцмережах</h3>
    <ul className="mt-1">{SOCIALS.map((c) => <Row key={c.label} c={c} />)}</ul>
  </>;
}

/** One leaf being turned. Forward: `flap` (the page being left) swings away from over `base` (the next one). Back: `flap` (the earlier page) swings down over `base` (the current one). */
interface Turn { base: number; flap: number; angle: number; land: number; smooth: boolean }
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 0 when the flap lies flat on the page, 1 when it has been turned away. */
const progress = (t: Turn) => Math.min(1, Math.max(0, -t.angle / FLAT));

/** «Куточок споживача»: a book about the bar. Pages: about, rules, how to play, mechanics, hall map, guests, guest book, contacts. The map and guests are live; pages turn like paper and can be dragged. */
/** The guests of the last 30 days and the reader's own numbers, fetched once when the book opens. */
function usePeople(me: string | null, live: boolean, demo?: { past: PastGuest[]; mine: PlayerStats | null }) {
  const [past, setPast] = useState<PastGuest[] | null | 'failed'>(live ? null : demo?.past ?? []), [mine, setMine] = useState<PlayerStats | null>(demo?.mine ?? null);
  useEffect(() => {
    if (!live) return;
    let on = true;
    store.guests().then((g) => on && setPast(g), () => on && setPast('failed'));
    if (me) store.playerCard({ nick: me }).then((c) => on && setMine(c.stats), () => undefined);
    return () => { on = false; };
  }, [me, live]);
  return { past, mine };
}

export function InfoBoard({ read, onClose, api = LIVE, onProfile, me = null, demo }: { read: () => PlanState | null; onClose: () => void; api?: BookApi; /** Opens a player's card by name. */ onProfile?: (nick: string) => void; /** The reader's own name, for their progress. */ me?: string | null; /** Stories: guests and progress without a server. */ demo?: { past: PastGuest[]; mine: PlayerStats | null } }) {
  const people = usePeople(me, api === LIVE, demo);
  const [plan, setPlan] = useState(read), reader = useRef(read), [page, setPage] = useState(0), [turn, setTurn] = useState<Turn | null>(null), [turned, setTurned] = useState(false);
  const paper = useRef<HTMLDivElement>(null), tabs = useRef<HTMLElement>(null), drag = useRef<{ id: number; x: number; y: number; t: number; live: boolean; dir: 1 | -1 } | null>(null), timer = useRef<number>(0), shelf = useShelf(api);
  reader.current = read;
  useEffect(() => { const t = setInterval(() => setPlan(reader.current()), EVERY); return () => clearInterval(t); }, []);

  const land = useCallback((t: Turn) => { clearTimeout(timer.current); setPage(t.land); setTurn(null); setTurned(true); }, []);
  /** Lets the leaf travel to `angle`, then settles on `to`. */
  const settle = useCallback((t: Turn, angle: number, to: number) => {
    const next = { ...t, angle, land: to, smooth: true };
    setTurn(next); clearTimeout(timer.current); timer.current = window.setTimeout(() => land(next), TURN_MS + 80);
  }, [land]);
  const go = useCallback((i: number) => {
    const to = Math.max(0, Math.min(LAST, i));
    if (to === page || turn) return;
    if (reduced()) { setPage(to); setTurned(true); return; }
    const fwd = to > page, t: Turn = fwd ? { base: to, flap: page, angle: 0, land: to, smooth: false } : { base: page, flap: to, angle: -FLAT, land: to, smooth: false };
    setTurn(t);
    // The leaf must be drawn in its first position once, or the browser skips the movement. A timer, not a frame callback: it also runs when the tab is in the background, so the leaf can never stay stuck.
    clearTimeout(timer.current); timer.current = window.setTimeout(() => settle(t, fwd ? -FLAT : 0, to), 50);
  }, [page, turn, settle]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest('textarea, input, select');
      if (e.key === 'Escape') onClose();
      else if (typing) return;
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(LAST);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  // The tab of the open page stays in view in the strip.
  useEffect(() => { const strip = tabs.current, el = strip?.querySelector<HTMLElement>('[aria-current="page"]'); if (strip && el) strip.scrollTo({ left: el.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' }); }, [page]);

  // Dragging a page with a finger or the mouse: the leaf follows, and lets go to either side of halfway.
  const down = (e: ReactPointer) => {
    if (turn || (e.pointerType === 'mouse' && e.button !== 0) || (e.target as Element).closest('[data-noswipe], input, textarea, select, a, button')) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, live: false, dir: 1 };
  };
  const move = (e: ReactPointer) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, w = paper.current?.clientWidth || 1;
    if (!d.live) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const dir = dx < 0 ? 1 : -1;
      if (page + dir < 0 || page + dir > LAST) { drag.current = null; return; }
      d.live = true; d.dir = dir; try { paper.current?.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone: the drag simply ends */ }
      if (reduced()) return;
      setTurn(dir === 1 ? { base: page + 1, flap: page, angle: 0, land: page, smooth: false } : { base: page, flap: page - 1, angle: -FLAT, land: page, smooth: false });
      return;
    }
    const k = Math.min(1, Math.abs(dx) / (w * 0.75));
    setTurn((t) => (t ? { ...t, smooth: false, angle: d.dir === 1 ? -k * FLAT : -(1 - k) * FLAT } : t));
  };
  const up = (e: ReactPointer) => {
    const d = drag.current; drag.current = null;
    if (!d || d.id !== e.pointerId || !d.live) return;
    const dx = e.clientX - d.x, w = paper.current?.clientWidth || 1, fast = Math.abs(dx) / Math.max(1, e.timeStamp - d.t) > FAST, done = Math.abs(dx) > w * FAR || fast;
    if (!turn) { if (done) go(page + d.dir); return; }
    const to = done ? page + d.dir : page;
    // Turned away is -FLAT when going on, 0 when coming back; kept is the opposite.
    settle(turn, (d.dir === 1) === done ? -FLAT : 0, to);
  };

  const view = useMemo(() => (i: number): ReactNode => {
    const id = PAGES[i].id;
    return id === 'about' ? <About go={go} /> : id === 'rules' ? <Rules /> : id === 'how' ? <HowTo /> : id === 'mech' ? <Mechanics go={go} /> : id === 'map' ? <MapPage plan={plan} /> : id === 'where' ? <Where /> : id === 'guests' ? <Guests plan={plan} past={people.past} onProfile={onProfile} /> : id === 'guide' ? <Guide mine={people.mine} /> : id === 'book' ? <Guestbook shelf={shelf} /> : id === 'app' ? <AppPage /> : <Contacts />;
  }, [go, plan, shelf, people.past, people.mine, onProfile]);
  const p = turn ? progress(turn) : 0;
  const shown = turn ? turn.land : page;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-label="Куточок споживача" className="book">
        <header className="book-head">
          <h1>Куточок споживача</h1>
          <button className="book-x" onClick={onClose} aria-label="Закрити книгу"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </header>
        <nav ref={tabs} className="book-tabs" aria-label="Сторінки книги">
          {PAGES.map((t, i) => <button key={t.id} aria-label={t.title} aria-current={i === shown ? 'page' : undefined} onClick={() => go(i)}><Icon name={t.icon} className="size-[18px]" /><span>{t.title}</span></button>)}
        </nav>
        <div ref={paper} className="book-paper" data-turning={turn ? '' : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div key={`p${turn ? turn.base : page}`} className="book-leaf" tabIndex={-1}>
            {view(turn ? turn.base : page)}
            {turn && <i className="book-cast" style={{ opacity: (1 - p) * 0.4, transition: turn.smooth ? `opacity ${TURN_MS}ms ease` : 'none' }} />}
          </div>
          {turn && <div key={`f${turn.flap}`} className="book-leaf book-flap" style={{ transform: `rotateY(${turn.angle}deg)`, transition: turn.smooth ? `transform ${TURN_MS}ms cubic-bezier(.45,.05,.3,1)` : 'none', '--lift': `${Math.sin(p * Math.PI) * 30}px` } as CSSProperties} onTransitionEnd={(e) => { if (e.target === e.currentTarget && e.propertyName === 'transform' && turn.smooth) land(turn); }} aria-hidden>
            {view(turn.flap)}
            <i className="book-gloss" style={{ opacity: p * 0.55, transition: turn.smooth ? `opacity ${TURN_MS}ms ease` : 'none' }} />
          </div>}
        </div>
        <footer className="book-foot">
          <button className="book-nav" disabled={shown === 0 || !!turn} onClick={() => go(page - 1)} aria-label="Попередня сторінка"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg><span>Назад</span></button>
          <div className="book-where" aria-live="polite">
            <span><b>{PAGES[shown].title}</b> · {shown + 1} з {PAGES.length}</span>
            <div className="book-bar" aria-hidden><i style={{ width: `${((shown + 1) / PAGES.length) * 100}%` }} /></div>
            {!turned && <small>Гортайте пальцем або стрілками</small>}
          </div>
          <button className="book-nav book-next" disabled={shown === LAST || !!turn} onClick={() => go(page + 1)} aria-label="Наступна сторінка"><span>Далі</span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg></button>
        </footer>
      </section>
    </div>
  );
}
