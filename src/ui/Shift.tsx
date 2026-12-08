import { useEffect, useRef, useState } from 'react';
import { BASES, GARNISHES, MENU, MIXERS, isCocktail, type Beverage } from '../game/content';
import type { Mix } from '../game/logic';
import { about, sectionOf } from './menuSections';
import { Modal } from './Modals';
import { clack } from './sound';

/** One order on the shift: a player in the line, or a computer guest. */
export interface ShiftOrder { key: string; name: string; drink: Beverage }

/** The pour reaches the mark between these two; a full second and a half of holding fills the glass. */
const LOW = 0.6, HIGH = 0.8, STEP = 0.025, EVERY = 40;
/** Taps to shake or stir a cocktail. */
const SHAKES = 4;

type Move = { kind: 'pick' | 'pour'; key: keyof Mix; title: string; options: string[] };
/** What has to be done for a drink: a cocktail is two pours and a garnish, anything else one pour from the right tap or bottle. */
export const movesFor = (d: Beverage): Move[] => (isCocktail(d)
  ? [{ kind: 'pour', key: 'base', title: 'Основа', options: BASES }, { kind: 'pour', key: 'mixer', title: 'Наповнювач', options: MIXERS }, { kind: 'pick', key: 'garnish', title: 'Прикраса', options: GARNISHES }]
  : [{ kind: 'pour', key: 'base', title: sectionOf(d)[2], options: MENU.filter((x) => sectionOf(d)[1].includes(x.kind)).map((x) => x.name) }]);

/** Behind the counter, one order from glass to guest. Only the choices are judged (by the server); the pouring is for the hands. */
function Mixing({ drink, busy, onShake, onServe }: { drink: Beverage; busy: boolean; onShake: () => void; onServe: (mix: Mix) => void }) {
  const [mix, setMix] = useState<Mix>({ base: null, mixer: null, garnish: null });
  const [at, setAt] = useState(0), [level, setLevel] = useState(0), [shaken, setShaken] = useState(0);
  const flow = useRef<number | undefined>(undefined);
  const moves = movesFor(drink), move = moves[at], cocktail = isCocktail(drink), stir = drink.glass === 'highball';
  const stop = () => { if (flow.current === undefined) return; clearInterval(flow.current); flow.current = undefined; clack(0.4, 700); };
  const pour = () => { if (flow.current === undefined) flow.current = window.setInterval(() => setLevel((l) => Math.min(1, l + STEP)), EVERY); };
  useEffect(() => () => clearInterval(flow.current), []);
  const next = () => { stop(); setLevel(0); setAt((n) => n + 1); };
  const poured = level >= LOW, fills = at / moves.length + (move?.kind === 'pour' ? level / moves.length : 0);
  return (
    <>
      <div className="mb-3 flex items-end gap-3">
        <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-b-xl border-2 border-t-0 border-wood/50" role="img" aria-label={`Склянка наповнена на ${Math.round(Math.min(1, fills) * 100)}%`}>
          <div className="absolute inset-x-0 bottom-0" style={{ height: `${Math.min(1, fills) * 100}%`, background: drink.color }} />
        </div>
        {move?.kind === 'pour' && (
          <div className="min-w-0 flex-1">
            <div className="relative h-3 overflow-hidden rounded-full bg-cream-2" role="meter" aria-label="Налито" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
              <div className="absolute inset-y-0 border-x-2 border-wood" style={{ left: `${LOW * 100}%`, width: `${(HIGH - LOW) * 100}%` }} />
              <div className="absolute inset-y-0 left-0 bg-cherry/80" style={{ width: `${level * 100}%` }} />
            </div>
            <p className="mt-1 text-sm font-bold" aria-live="polite">{level === 0 ? 'Тримайте кнопку до позначки' : level < LOW ? 'Замало' : level <= HIGH ? 'Рівно по мітці' : 'Понад мітку'}</p>
          </div>
        )}
        {!move && <p className="flex-1 text-sm font-bold" aria-live="polite">{shaken < (cocktail ? SHAKES : 0) ? `${stir ? 'Розмішано' : 'Струшено'} ${shaken} з ${SHAKES}` : 'Напій готовий'}</p>}
      </div>
      {move && (
        <div className="mb-3">
          <h3 className="mb-1 text-sm font-extrabold">{moves.length > 1 && `Крок ${at + 1} з ${moves.length + 1} · `}{move.title}</h3>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={move.title}>
            {move.options.map((o) => <button key={o} className="chip" aria-pressed={mix[move.key] === o} onClick={() => { if (mix[move.key] !== o) setLevel(0); setMix((m) => ({ ...m, [move.key]: o })); }}>{o}</button>)}
          </div>
        </div>
      )}
      {/* Pinned, so the action stays under the thumb when a small screen has to scroll the choices. */}
      <div className="sticky bottom-0 bg-cream pt-1">
        {move?.kind === 'pour' && (
          <div className="flex gap-2">
            <button className={`btn min-h-11 flex-1 touch-none select-none ${poured ? 'btn-ghost' : 'btn-primary'}`} disabled={!mix[move.key] || level >= 1}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pour(); }} onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pour(); } }} onKeyUp={stop} onBlur={stop}>Лити</button>
            {level > HIGH && <button className="btn btn-ghost min-h-11" onClick={() => setLevel(0)}>Вилити</button>}
            {poured && <button className="btn btn-primary min-h-11 flex-1" onClick={next}>Далі</button>}
          </div>
        )}
        {move?.kind === 'pick' && <button className="btn btn-primary min-h-11 w-full" disabled={!mix[move.key]} onClick={next}>Додати</button>}
        {!move && cocktail && shaken < SHAKES && <button className="btn btn-primary min-h-11 w-full" onClick={() => { setShaken((n) => n + 1); onShake(); clack(0.7, 1200); }}>{stir ? 'Розмішати' : 'Струсити'}</button>}
        {!move && (!cocktail || shaken >= SHAKES) && <button className="btn btn-primary min-h-11 w-full" disabled={busy} onClick={() => onServe(mix)}>{busy ? 'Подаємо…' : 'Подати'}</button>}
      </div>
    </>
  );
}

/** The shift behind the first counter: the line of orders, and the one being made. */
export function Shift({ orders, busy = false, attempt = 0, note = '', onShake, onServe, onClose }: { orders: ShiftOrder[]; /** The server is still judging. */ busy?: boolean; /** Goes up when a drink has to be made again. */ attempt?: number; note?: string; onShake: () => void; onServe: (o: ShiftOrder, mix: Mix) => void; onClose: () => void }) {
  const [key, setKey] = useState<string | null>(null), [recipe, setRecipe] = useState('');
  const order = orders.find((o) => o.key === key) ?? orders[0];
  return (
    <Modal title="Ваша зміна" onClose={onClose} side>
      {note && <p className="mb-2 rounded-xl border-2 border-cherry p-2 text-sm font-bold" role="alert">{note}</p>}
      {!order ? <div className="py-6 text-center"><p className="font-bold">Замовлень поки немає</p><p className="text-sm text-wood/75">Замовлення гостей з’являться тут</p></div> : <>
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Черга замовлень">{orders.map((o, i) => <button key={o.key} className="chip" aria-pressed={o.key === order.key} onClick={() => setKey(o.key)}>{i + 1}. {o.name}</button>)}</div>
        <div className="mb-3 rounded-xl bg-cream-2 p-3"><b>«{order.drink.name}»</b>
          {isCocktail(order.drink) && (recipe === order.key ? <div className="text-sm">{about(order.drink)}</div> : <button className="ml-3 min-h-11 font-bold text-cherry underline" onClick={() => setRecipe(order.key)}>Рецепт</button>)}
        </div>
        <Mixing key={`${order.key}:${attempt}`} drink={order.drink} busy={busy} onShake={onShake} onServe={(mix) => onServe(order, mix)} />
      </>}
    </Modal>
  );
}
