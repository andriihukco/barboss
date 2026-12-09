import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BAR_NAME, isCocktail, MENU, SECRETS, type Beverage, type Secret } from '../game/content';
import { FIND } from '../game/maze';
import { starsText } from '../game/wear';
import type { Profile } from '../net/store';
import { about, effects, SECTIONS } from './menuSections';
import { Modal } from './Modals';
import { Shot } from './Shot';
import './drinkmenu.css';

const SECRET_TAB = 'Таємні';
const uah = (n: number) => `${n} ₴`;
const glasses = (n: number) => `${n} ${n < 5 ? 'напої' : 'напоїв'}`;

/** One line of the printed card: picture, name, dotted leader, price, then what is in it. A tap only chooses; the bar below orders. */
const Item = ({ id, name, price, on, disabled, onPick, children }: { id: string; name: string; price: string; on: boolean; disabled: boolean; onPick: () => void; children: ReactNode }) => (
  <li>
    <button type="button" className="dm-item" aria-pressed={on} disabled={disabled} onClick={onPick}>
      <Shot of={{ goods: id }} className="dm-shot" />
      <span className="dm-text">
        <span className="dm-line"><b>{name}</b><i aria-hidden /><b className="dm-price">{price}</b></span>
        {children}
      </span>
    </button>
  </li>
);

/**
 * The bar's menu as a full-screen printed card. A drink is chosen in the list and ordered from the bar fixed at the bottom, so one thumb does both.
 * With `guests`, a switch pays one for everybody sitting nearby: a round, the way friends do it.
 */
export function DrinkMenu({ profile, busy, title, guests = 0, dry = false, onBuy, onRound, onBrew, onClose }: { profile: Profile; busy: boolean; title: string; guests?: number; /** The beer pump is broken: beer cannot be ordered. */ dry?: boolean; onBuy: (c: Beverage) => void; onRound?: (c: Beverage, n: number) => void; onBrew?: (s: Secret) => void; onClose: () => void }) {
  const [round, setRound] = useState(false), [pick, setPick] = useState<string | null>(null);
  const canRound = guests > 0 && !!onRound, n = canRound && round ? guests + 1 : 1;
  const stars = profile.stars ?? 0, finds = profile.finds ?? {}, bag = profile.bag ?? {};
  const known = onBrew ? SECRETS.filter((s) => (finds[s.need] ?? 0) > 0 || (bag[s.id] ?? 0) > 0) : [];
  const tabs = [...SECTIONS.map((s) => s[0]), ...(known.length ? [SECRET_TAB] : [])];

  const drink = MENU.find((d) => d.id === pick), secret = known.find((s) => s.id === pick);
  const lacks = (s: Secret) => ((finds[s.need] ?? 0) <= 0 ? `Потрібна ${FIND[s.need].name.toLowerCase()} із Задзеркалля` : stars < s.stars ? `Не вистачає: ${starsText(s.stars - stars)}` : '');
  const cost = drink ? drink.price * n : 0, short = cost - profile.wallet;
  const blocked = secret ? lacks(secret) !== '' : !drink || short > 0;
  const action = busy ? (secret ? 'Готуємо…' : 'Замовляємо…') : secret ? 'Приготувати' : drink && short > 0 ? `Бракує ${uah(short)}` : n > 1 ? 'Замовити раунд' : 'Замовити';
  const order = () => { if (secret) onBrew?.(secret); else if (drink) { if (n > 1) onRound?.(drink, n); else onBuy(drink); } };

  // The section chips follow the page; after a tap on a chip they stay put until the reader scrolls by hand.
  const nav = useRef<HTMLElement>(null), [tab, setTab] = useState(tabs[0]), jumped = useRef(false);
  const parts = () => [...(nav.current?.parentElement?.querySelectorAll<HTMLElement>('[data-part]') ?? [])];
  const jump = (name: string) => {
    const scroller = nav.current?.closest<HTMLElement>('.scroll-y'), part = parts().find((p) => p.dataset.part === name);
    if (!scroller || !part) return;
    jumped.current = true; setTab(name);
    const top = scroller.scrollTop + part.getBoundingClientRect().top - scroller.getBoundingClientRect().top - nav.current!.offsetHeight;
    scroller.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    const scroller = nav.current?.closest<HTMLElement>('.scroll-y');
    if (!scroller) return;
    const spy = () => {
      if (jumped.current) return;
      const line = nav.current!.getBoundingClientRect().bottom + 24, all = parts();
      const here = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2 ? all.at(-1) : all.filter((p) => p.getBoundingClientRect().top <= line).at(-1) ?? all[0];
      if (here) setTab(here.dataset.part!);
    };
    const hand = () => { jumped.current = false; };
    const events = ['wheel', 'touchstart', 'pointerdown'] as const;
    scroller.addEventListener('scroll', spy, { passive: true });
    events.forEach((e) => scroller.addEventListener(e, hand, { passive: true }));
    return () => { scroller.removeEventListener('scroll', spy); events.forEach((e) => scroller.removeEventListener(e, hand)); };
  }, []);
  useEffect(() => {
    const chip = nav.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (chip) nav.current!.scrollLeft = chip.offsetLeft - (nav.current!.clientWidth - chip.offsetWidth) / 2;
  }, [tab]);

  const footer = (
    <div className="dm-bar" role="region" aria-label="Замовлення">
      <div className="dm-bar-card">
        <div className="dm-chosen" role="status">
          <span className="dm-line"><b className="dm-chosen-name">{secret?.name ?? drink?.name ?? 'Оберіть напій'}</b>{(drink || secret) && <b className="dm-price">{secret ? starsText(secret.stars) : n > 1 ? `${n} × ${uah(drink!.price)} = ${uah(cost)}` : uah(cost)}</b>}</span>
          <small>{secret ? lacks(secret) || `У вас ${starsText(stars)}` : `У гаманці ${uah(profile.wallet)}`}</small>
        </div>
        <div className="dm-actions">
          {canRound && <button type="button" className="chip dm-round" aria-pressed={round} aria-label={`Раунд на ${guests + 1}: ${glasses(guests + 1)} для всіх поруч`} disabled={busy || !!secret} onClick={() => setRound((r) => !r)}><i aria-hidden />Раунд на {guests + 1}</button>}
          <button type="button" className="btn btn-primary dm-cta" disabled={busy || blocked} aria-busy={busy} onClick={order}>{action}</button>
        </div>
      </div>
    </div>
  );

  return (
    <Modal screen bare max={1040} title={title} onClose={onClose} footer={footer}>
      <div className="dm">
        <div className="dm-head"><b>{BAR_NAME}</b><span>Барна карта</span></div>
        <nav ref={nav} className="dm-nav strip" aria-label="Розділи меню">
          {tabs.map((name) => <button key={name} type="button" className="chip" aria-pressed={name === tab} onClick={() => jump(name)}>{name}</button>)}
        </nav>
        {SECTIONS.map(([name, kinds]) => (
          <section key={name} className="dm-part" data-part={name} aria-label={name}>
            <h3>{name}</h3>
            <ul>
              {MENU.filter((d) => kinds.includes(d.kind)).map((d) => (
                <Item key={d.id} id={d.id} name={d.name} price={uah(d.price * n)} on={pick === d.id} disabled={busy || (dry && d.kind === 'beer')} onPick={() => setPick(d.id)}>
                  {isCocktail(d) && <span className="dm-recipe">{about(d)}</span>}
                  <span className="dm-note">{effects(d)}</span>
                  {dry && d.kind === 'beer' && <span className="dm-lack">Пиво скінчилось: зламався насос</span>}
                  {d.price * n > profile.wallet && <span className="dm-lack">Бракує {uah(d.price * n - profile.wallet)}</span>}
                </Item>
              ))}
            </ul>
          </section>
        ))}
        {known.length > 0 && (
          <section className="dm-part" data-part={SECRET_TAB} aria-label="Таємні коктейлі">
            <h3>Таємні коктейлі · {starsText(stars)}</h3>
            <ul>
              {known.map((s) => (
                <Item key={s.id} id={s.id} name={s.name} price={starsText(s.stars)} on={pick === s.id} disabled={busy} onPick={() => setPick(s.id)}>
                  <span className="dm-recipe">{about(s)}</span>
                  <span className="dm-note">{FIND[s.need].name} · {s.note}</span>
                  {(bag[s.id] ?? 0) > 0 && <span className="dm-have">В інвентарі {bag[s.id]}</span>}
                  {lacks(s) && <span className="dm-lack">{lacks(s)}</span>}
                </Item>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
}
