import { useEffect, useRef, useState } from 'react';
import { REWARDS, RULES, type Reward } from '../game/content';
import { MAX_STAGE, OPEN_AT, SEATS } from '../game/layout';
import { Modal } from './Modals';
import { MARKS, drawPlan, edgeOf, hallSize, planSize, type Mark, type PlanState } from './plan';

const EARN: [Reward, string][] = [['serve_perfect', 'Коктейль точно за рецептом'], ['karaoke', 'Пісня в караоке'], ['dishes', 'Помитий посуд'], ['duel_win', 'Перемога в дуелі'], ['arcade', 'Ігрові автомати']];
const KEYS: [string, string][] = [['WASD', 'ходити'], ['Клік', 'підійти або обрати дію'], ['E', 'використати те, що поруч'], ['C', 'вид від першої чи третьої особи'], ['Q', 'жести й емоції'], ['V', 'мікрофон'], ['I', 'інвентар'], ['H', 'сховати інтерфейс']];
/** How often the plan is drawn again, in milliseconds. */
const EVERY = 200;

/** «Куточок споживача»: the hall from above with everybody in it, live, then the rules and how things work here. */
export function InfoBoard({ read, onClose }: { read: () => PlanState | null; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), [plan, setPlan] = useState(read), reader = useRef(read);
  reader.current = read;
  useEffect(() => { const t = setInterval(() => setPlan(reader.current()), EVERY); return () => clearInterval(t); }, []);
  const size = plan && planSize(plan);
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
  return (
    <Modal title="Куточок споживача" onClose={onClose}>
      {plan && size && hall ? <>
        {/* A grown hall is wider than a phone: the plan scrolls sideways instead of shrinking. */}
        <div className="overflow-x-auto rounded-xl border border-wood/15 bg-cream-2" tabIndex={0} aria-label="План зали, можна гортати вбік">
          <canvas ref={canvas} role="img" aria-label={`План зали згори: ${hall.w.toFixed(0)} на ${hall.d} метрів, людей: ${plan.people.length}`} className="block" style={{ width: `max(100%, ${Math.round(size[0] * 22)}px)`, aspectRatio: `${size[0]} / ${size[1]}` }} />
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold">
          {(Object.keys(MARKS) as Mark['kind'][]).map((k) => <li key={k} className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: MARKS[k][0] }} />{MARKS[k][1]}{k !== 'me' && `: ${count(k)}`}</li>)}
        </ul>
        <p className="mt-2 text-sm">Зараз зала має {hall.area} м² і {SEATS.filter((s) => s.stage <= plan.stage).length} місць, відкрито секцій: {plan.stage + 1} з {MAX_STAGE + 1}. {next ? `Коли гравців стане ${next}, стіна відсунеться і зала виросте.` : 'Більшою вона вже не буває.'}</p>
      </> : <p role="alert" className="text-sm text-cherry">План зараз недоступний. Спробуйте трохи згодом.</p>}
      <h3 className="mt-4 font-black">Правила</h3>
      <ul className="mt-1 grid gap-1 text-sm">{RULES.map(([title, text]) => <li key={title}><b>{title}.</b> {text}</li>)}</ul>
      <h3 className="mt-4 font-black">Як заробити</h3>
      <ul className="mt-1 text-sm">{EARN.map(([k, label]) => <li key={k} className="flex justify-between border-b border-wood/10 py-1 last:border-0"><span>{label}</span><b>{REWARDS[k]} ₴</b></li>)}</ul>
      <h3 className="mt-4 font-black">Керування</h3>
      <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{KEYS.map(([k, label]) => <li key={k}><b>{k}</b>: {label}</li>)}</ul>
      <p className="mt-4 text-[13px] text-wood/75">BarBoss: гра для повнолітніх, 18+. Гроші в грі несправжні, алкоголь теж.</p>
    </Modal>
  );
}
