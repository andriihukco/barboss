import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BAR_NAME, NPC_NAMES, REWARDS, RULES, type Reward } from '../game/content';
import { CONTACTS, SOCIALS, type Contact } from '../game/contacts';
import { MAX_STAGE, OPEN_AT, SEATS } from '../game/layout';
import { MARKS, drawPlan, edgeOf, hallSize, planSize, type Mark, type PlanState } from './plan';
import './book.css';

const EARN: [Reward, string][] = [['serve_perfect', 'Коктейль точно за рецептом'], ['karaoke', 'Пісня в караоке'], ['dishes', 'Помитий посуд'], ['duel_win', 'Перемога в дуелі'], ['arcade', 'Ігрові автомати']];
const KEYS: [string, string][] = [['WASD', 'ходити'], ['Клік', 'підійти або обрати дію'], ['E', 'використати те, що поруч'], ['C', 'вид від першої чи третьої особи'], ['Q', 'жести й емоції'], ['V', 'мікрофон'], ['I', 'інвентар'], ['H', 'сховати інтерфейс']];
/** How often the live pages are drawn again, in milliseconds. */
const EVERY = 200;
const TITLES = ['Про гру', 'Правила', 'План зали', 'Гості', 'Як грати', 'Контакти'];

const Unavailable = () => <p role="alert" className="text-sm text-cherry">Дані зараз недоступні. Спробуйте трохи згодом.</p>;

function About({ go }: { go: (i: number) => void }) {
  return <>
    <h2>{BAR_NAME}</h2>
    <p className="mt-2">Український онлайн-бар. Заходьте до зали, замовляйте коктейлі, співайте в караоке, грайте в більярд, хокей і настільні ігри, знайомтеся з людьми. Чим більше гравців, тим більшою стає зала.</p>
    <p className="mt-2 text-[13px] text-wood/75">Гра для повнолітніх, 18+. Гроші в грі несправжні, алкоголь теж.</p>
    <h3 className="mt-5 font-black">Зміст</h3>
    <nav className="book-toc mt-1" aria-label="Зміст">
      {TITLES.slice(1).map((t, i) => <button key={t} onClick={() => go(i + 1)}><span>{t}</span><span>{i + 2}</span></button>)}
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
      {/* A grown hall is wider than a phone: the plan scrolls sideways instead of shrinking. */}
      <div className="mt-2 overflow-x-auto rounded-xl border border-wood/15 bg-cream-2" tabIndex={0} aria-label="План зали, можна гортати вбік">
        <canvas ref={canvas} role="img" aria-label={`План зали згори: ${hall.w.toFixed(0)} на ${hall.d} метрів, людей: ${plan.people.length}`} className="mx-auto block" style={{ width: `max(min(100%, calc(44dvh * ${size[0] / size[1]})), ${Math.round(size[0] * 14)}px)`, aspectRatio: `${size[0]} / ${size[1]}` }} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold">
        {(Object.keys(MARKS) as Mark['kind'][]).map((k) => <li key={k} className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: MARKS[k][0] }} />{MARKS[k][1]}{k !== 'me' && `: ${count(k)}`}</li>)}
      </ul>
      <p className="mt-2 text-sm">Зараз зала має {hall.area} м² і {SEATS.filter((s) => s.stage <= plan.stage).length} місць, відкрито секцій: {plan.stage + 1} з {MAX_STAGE + 1}. {next ? `Коли гравців стане ${next}, стіна відсунеться і зала виросте.` : 'Більшою вона вже не буває.'}</p>
    </> : <Unavailable />}
  </>;
}

function Guests({ plan }: { plan: PlanState | null }) {
  // The reader is a player too: «Ви» comes first in that list.
  const names = (k: Mark['kind']) => plan?.people.filter((m) => (k === 'player' ? m.kind === 'me' || m.kind === 'player' : m.kind === k)).sort((a, b) => +(b.kind === 'me') - +(a.kind === 'me')).map((m) => (m.kind === 'me' ? `${m.name} (ви)` : m.name)) ?? [];
  const groups: [string, Mark['kind']][] = [['Гравці', 'player'], ['Бармени', 'staff'], ['Гості', 'guest']];
  return <>
    <h2>Гості</h2>
    {plan ? <div className="mt-2 grid gap-3 md:grid-cols-3">
      {groups.map(([title, k]) => <section key={k}>
        <h3 className="flex items-center gap-1.5 font-black"><span className="size-3 rounded-full" style={{ background: MARKS[k][0] }} />{title}: {names(k).length}</h3>
        <ul className="mt-1 text-sm">{names(k).length ? names(k).map((n, i) => <li key={`${n}${i}`} className="border-b border-wood/10 py-1 last:border-0">{n}</li>) : <li className="text-wood/60">Нікого</li>}</ul>
      </section>)}
    </div> : <Unavailable />}
    <h3 className="mt-5 font-black">Постійні відвідувачі</h3>
    <p className="mt-1 text-sm">{[...NPC_NAMES.female, ...NPC_NAMES.male].join(', ')}.</p>
  </>;
}

function HowTo() {
  return <>
    <h2>Як грати</h2>
    <h3 className="mt-3 font-black">Як заробити</h3>
    <ul className="mt-1 text-sm">{EARN.map(([k, label]) => <li key={k} className="flex justify-between border-b border-wood/10 py-1 last:border-0"><span>{label}</span><b>{REWARDS[k]} ₴</b></li>)}</ul>
    <h3 className="mt-4 font-black">Керування</h3>
    <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{KEYS.map(([k, label]) => <li key={k}><b>{k}</b>: {label}</li>)}</ul>
  </>;
}

const Row = ({ c }: { c: Contact }) => (
  <li className="flex items-center justify-between gap-3 border-b border-wood/10 py-2 last:border-0">
    <div><b>{c.label}</b><div className="text-[13px] text-wood/75">{c.note}</div></div>
    {c.href ? <a className="btn btn-primary shrink-0" href={c.href} target="_blank" rel="noopener noreferrer">Відкрити</a> : <span className="text-[13px] text-wood/60">скоро</span>}
  </li>
);
function Contacts() {
  return <>
    <h2>Контакти</h2>
    <ul className="mt-2">{CONTACTS.map((c) => <Row key={c.label} c={c} />)}</ul>
    <h3 className="mt-4 font-black">Ми в соцмережах</h3>
    <ul className="mt-1">{SOCIALS.map((c) => <Row key={c.label} c={c} />)}</ul>
  </>;
}

/** «Куточок споживача»: a book about the bar. Pages: about, rules, hall map, guests, how to play, contacts. The map and guests are live. */
export function InfoBoard({ read, onClose }: { read: () => PlanState | null; onClose: () => void }) {
  const [plan, setPlan] = useState(read), reader = useRef(read), [page, setPage] = useState(0), [dir, setDir] = useState<'fwd' | 'back'>('fwd'), leaf = useRef<HTMLDivElement>(null);
  reader.current = read;
  useEffect(() => { const t = setInterval(() => setPlan(reader.current()), EVERY); return () => clearInterval(t); }, []);
  const go = (i: number) => { const n = Math.max(0, Math.min(TITLES.length - 1, i)); if (n === page) return; setDir(n > page ? 'fwd' : 'back'); setPage(n); leaf.current?.scrollTo(0, 0); };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(page + 1); else if (e.key === 'ArrowLeft') go(page - 1); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  const body: ReactNode = [<About key="a" go={go} />, <Rules key="r" />, <MapPage key="m" plan={plan} />, <Guests key="g" plan={plan} />, <HowTo key="h" />, <Contacts key="c" />][page];
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-label="Куточок споживача" className="book">
        <div className="book-paper">
          <div ref={leaf} key={page} className="book-leaf" data-dir={dir}>{body}</div>
        </div>
        <footer className="book-foot">
          <button className="chip" disabled={page === 0} onClick={() => go(page - 1)}>← Назад</button>
          <div className="flex flex-col items-center gap-1 text-[13px] font-semibold"><span className="label"><b className="font-semibold">{TITLES[page]} · </b>{page + 1} з {TITLES.length}</span><div className="book-dots" aria-hidden>{TITLES.map((t, i) => <i key={t} data-on={i === page ? '' : undefined} />)}</div></div>
          <span className="flex gap-2"><button className="chip" disabled={page === TITLES.length - 1} onClick={() => go(page + 1)}>Далі →</button><button className="chip" onClick={onClose}>Закрити</button></span>
        </footer>
      </section>
    </div>
  );
}
