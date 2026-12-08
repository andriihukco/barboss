import { useEffect, useState, type ReactNode } from 'react';
import { BASES, EFFECTS, GARNISHES, isCocktail, MENU, MIXERS, SECRETS, type Beverage, type Kind, type Reward, type Secret } from '../game/content';
import { FIND } from '../game/maze';
import { starsText } from '../game/wear';
import { judgeMix, type Mix } from '../game/logic';
import type { Profile } from '../net/store';
import type { Order } from '../scene/crowd';
import { Shot } from './Shot';
import { Grabber, useSheet } from './Sheet';

/** The full-screen frame: dark wood facets, a way back, and a body that scrolls. `max` is the widest the content may grow; `bare` drops the cream panel so the content draws its own. */
export function Screen({ title, onClose, children, max = 560, bare, z = 30 }: { title: string; onClose: () => void; children: ReactNode; max?: number; bare?: boolean; z?: 30 | 40 }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className={`screen absolute inset-0 ${z === 40 ? 'z-40' : 'z-30'} flex flex-col text-cream`}>
      <header className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button className="hud-key !text-wood" aria-label="Назад" onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        <h2 className="screen-title text-xl font-black">{title}</h2>
      </header>
      <div className="scroll-y grid min-h-0 flex-1 content-start px-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:content-center">
        {bare ? <div className="mx-auto w-full" style={{ maxWidth: max }}>{children}</div> : <div className="panel mx-auto w-full p-4 text-wood" style={{ maxWidth: max }}>{children}</div>}
      </div>
    </div>
  );
}

/**
 * A phone gets a bottom sheet you can drag (up for more room, down to close); a computer gets a dialog.
 * `screen` is for games: the whole screen, with a way back.
 */
export function Modal({ title, onClose, children, side, screen, max, bare }: { title: string; onClose: () => void; children: ReactNode; side?: boolean; screen?: boolean; max?: number; bare?: boolean }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  const sheet = useSheet([62, 94], 0, onClose, 'maxHeight');
  if (screen) return <Screen title={title} onClose={onClose} max={max} bare={bare}>{children}</Screen>;
  return (
    <div className={`absolute inset-0 z-30 flex ${side ? 'pointer-events-none items-end justify-center md:items-center md:justify-end md:p-5' : 'items-end justify-center bg-black/45 md:items-center md:p-2'}`} onPointerDown={(e) => { if (!side && e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-label={title} style={innerWidth < 768 ? sheet.style : undefined} className="panel pointer-events-auto flex w-full max-w-[430px] flex-col !rounded-b-none !rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 md:max-h-[84dvh] md:!rounded-3xl md:pt-4">
        <Grabber handle={sheet.handle} />
        <header className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">{title}</h2><button className="chip" onClick={onClose}>Закрити</button></header>
        <div className="scroll-y min-h-0 flex-1">{children}</div>
      </section>
    </div>
  );
}

const Row = ({ id, name, note, price, disabled, have = 0, onBuy }: { id: string; name: string; note: string; price: number; disabled: boolean; have?: number; onBuy: () => void }) => (
  <div className="flex items-center gap-3 border-b border-wood/10 py-2 last:border-0">
    <Shot of={{ goods: id }} className="size-18 shrink-0" />
    <div className="min-w-0 flex-1"><b>{name}</b><div className="text-[13px] text-wood/75">{note}</div>{have > 0 && <div className="text-[13px] font-bold">В інвентарі {have}</div>}</div>
    <button className="btn btn-primary shrink-0" disabled={disabled} onClick={onBuy}>{price} ₴</button>
  </div>
);

/** The menu's sections: name, the kinds in it, and what a working player picks from to serve one of them. */
const SECTIONS: [string, Kind[], string][] = [['Коктейлі', ['cocktail'], ''], ['Кава й чай', ['coffee', 'tea'], 'Кавомашина'], ['Соки', ['soft'], 'Сік'], ['Пиво', ['beer'], 'Кран'], ['Вино', ['wine'], 'Пляшка'], ['Міцне', ['spirit'], 'Пляшка']];
const sectionOf = (d: Beverage) => SECTIONS.find((s) => s[1].includes(d.kind))!;
const NEED: Record<string, string> = { thirst: 'спрага', energy: 'енергія', fun: 'настрій' };
/** What a row says under the name: a cocktail's recipe, otherwise what the glass does. */
const about = (d: Beverage): string => {
  if (isCocktail(d)) return `${d.base}, ${d.mixer.toLowerCase()}, ${d.garnish.toLowerCase()}`;
  const { gives, liver } = EFFECTS[d.kind], text = [...Object.entries(gives).map(([k, v]) => `${NEED[k]} +${v}`), ...(liver ? ['печінка ' + `−${-liver}`] : [])].join(', ');
  return text[0].toUpperCase() + text.slice(1);
};

/** The bar's menu, one section at a time. With `guests`, a switch pays one for everybody sitting nearby: a round, the way friends do it. */
export function DrinkMenu({ profile, busy, title, guests = 0, onBuy, onRound, onBrew, onClose }: { profile: Profile; busy: boolean; title: string; guests?: number; onBuy: (c: Beverage) => void; onRound?: (c: Beverage, n: number) => void; onBrew?: (s: Secret) => void; onClose: () => void }) {
  const [round, setRound] = useState(false), n = round ? guests + 1 : 1;
  const [tab, setTab] = useState(SECTIONS[0][0]), shown = SECTIONS.find((s) => s[0] === tab)!;
  const stars = profile.stars ?? 0, finds = profile.finds ?? {};
  const known = onBrew && SECRETS.filter((s) => (finds[s.need] ?? 0) > 0 || (profile.bag?.[s.id] ?? 0) > 0);
  return (
    <Modal title={title} onClose={onClose}>
      {guests > 0 && onRound && <button className="chip mb-2" aria-pressed={round} onClick={() => setRound((r) => !r)}>Раунд для всіх поруч ({guests + 1} {guests + 1 < 5 ? 'напої' : 'напоїв'})</button>}
      <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Розділ меню">{SECTIONS.map(([name]) => <button key={name} className="chip" aria-pressed={name === tab} onClick={() => setTab(name)}>{name}</button>)}</div>
      {MENU.filter((c) => shown[1].includes(c.kind)).map((c) => <Row key={c.id} id={c.id} name={c.name} note={about(c)} price={c.price * n} disabled={busy || profile.wallet < c.price * n} onBuy={() => (round && onRound ? onRound(c, n) : onBuy(c))} />)}
      {tab === SECTIONS[0][0] && known && known.length > 0 && <>
        <h3 className="mt-3 text-sm font-extrabold">Таємні коктейлі · {starsText(stars)}</h3>
        {known.map((s) => {
          const has = (finds[s.need] ?? 0) > 0, short = stars < s.stars;
          return (
            <div key={s.id} className="flex items-center gap-3 border-b border-wood/10 py-2 last:border-0">
              <Shot of={{ goods: s.id }} className="size-18 shrink-0" />
              <div className="min-w-0 flex-1"><b>{s.name}</b><div className="text-[13px] text-wood/75">{FIND[s.need].name} · {s.note}</div>
                {(profile.bag?.[s.id] ?? 0) > 0 && <div className="text-[13px] font-bold">В інвентарі {profile.bag?.[s.id]}</div>}
                {!has && <div className="text-[13px] font-bold">Потрібна {FIND[s.need].name.toLowerCase()} із Задзеркалля</div>}
                {has && short && <div className="text-[13px] font-bold">Не вистачає: {starsText(s.stars - stars)}</div>}</div>
              <button className="btn btn-primary shrink-0" disabled={busy || !has || short} onClick={() => onBrew(s)}>{starsText(s.stars)}</button>
            </div>
          );
        })}
      </>}
    </Modal>
  );
}

const EMPTY: Mix = { base: null, mixer: null, garnish: null };
export function Shift({ orders, onShake, onServe, onClose }: { orders: Order[]; onShake: () => void; onServe: (o: Order, mix: Mix, r: Reward | null) => void; onClose: () => void }) {
  const [id, setId] = useState<string | null>(null);
  const [mix, setMix] = useState<Mix>(EMPTY);
  const [recipe, setRecipe] = useState(false);
  const order = orders.find((o) => o.simId === id) ?? orders[0];
  useEffect(() => { setMix(EMPTY); setRecipe(false); }, [order?.simId]);
  const group = (title: string, key: keyof Mix, opts: string[]) => (
    <div className="mb-3"><h3 className="mb-1 text-sm font-extrabold">{title}</h3><div className="flex flex-wrap gap-1.5">{opts.map((o) => <button key={o} className="chip" aria-pressed={mix[key] === o} onClick={() => setMix((m) => ({ ...m, [key]: o }))}>{o}</button>)}</div></div>
  );
  return (
    <Modal title="Ваша зміна" onClose={onClose} side>
      {!order ? <p className="py-6 text-center font-bold">Замовлень поки немає</p> : <>
        <div className="mb-3 flex flex-wrap gap-1.5">{orders.map((o) => <button key={o.simId} className="chip" aria-pressed={o === order} onClick={() => setId(o.simId)}>{o.name}</button>)}</div>
        <div className="mb-3 rounded-xl bg-cream-2 p-3"><b>«{order.drink.name}»</b>
          {isCocktail(order.drink) && (recipe ? <div className="text-sm">{about(order.drink)}</div> : <button className="ml-3 font-bold text-cherry underline" onClick={() => setRecipe(true)}>Рецепт</button>)}
        </div>
        {isCocktail(order.drink)
          ? <>{group('Основа', 'base', BASES)}{group('Наповнювач', 'mixer', MIXERS)}{group('Прикраса', 'garnish', GARNISHES)}</>
          : group(sectionOf(order.drink)[2], 'base', MENU.filter((d) => sectionOf(order.drink)[1].includes(d.kind)).map((d) => d.name))}
        <button className="btn btn-primary w-full" disabled={isCocktail(order.drink) ? !mix.base || !mix.mixer || !mix.garnish : !mix.base} onClick={() => { if (isCocktail(order.drink)) onShake(); onServe(order, mix, judgeMix(order.drink, mix)); setMix(EMPTY); }}>{isCocktail(order.drink) ? 'Змішати й подати' : 'Налити й подати'}</button>
      </>}
    </Modal>
  );
}
