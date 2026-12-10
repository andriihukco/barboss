import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { WEAPONS, type WeaponId } from '../game/raid/rules';
import { IconButton } from './RaidKit';
import { RaidIcon, type RaidIconName } from './RaidIcons';
import './raid.css';

export type RaidAct = 'reload' | 'medkit' | 'bomb' | 'switch';
/** What the panel shows: the body as the server last said it. */
export interface RaidView {
  hp: number; left: number; scrap: number; weapon: WeaponId; mag: number; size: number; reserve: number; medkits: number; bombs: number;
  /** The player owns the shotgun, so there is something to switch to. */ shotgun: boolean; reloading: boolean; healing: boolean;
  /** Standing in the storm. */ out: boolean; /** Progress of the exit plate, 0 to 1. */ exit: number;
}
const LOW = 25;
const clock = (ms: number): string => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Over the scene in a raid. Status on top, ammo and actions by the thumbs; the middle stays free. Keys: R, Q, G, 1 and 2; a tap in the scene fires. */
export function RaidHud({ v, onAct }: { v: RaidView; onAct: (a: RaidAct) => void }) {
  const [hurt, setHurt] = useState(false), prev = useRef(v.hp);
  // The red edge is the visual twin of the hurt sound.
  useEffect(() => {
    if (v.hp < prev.current) { setHurt(true); const t = setTimeout(() => setHurt(false), 250); prev.current = v.hp; return () => clearTimeout(t); }
    prev.current = v.hp;
  }, [v.hp]);
  const w = WEAPONS[v.weapon], busy = v.reloading || v.healing, low = v.hp <= LOW;
  const canReload = !busy && v.reserve > 0 && v.mag < v.size, canKit = !busy && v.medkits > 0 && v.hp < 100, canBomb = v.bombs > 0;
  return (
    <>
      <div className="raid-edge" data-on={hurt} aria-hidden="true" />
      <section className="raid-top" aria-label="Рейд">
        <div className={`raid-hp${low ? ' is-low' : ''}`} role="meter" aria-label="Здоров’я" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v.hp}>
          <span className="bar" style={{ transform: `scaleX(${Math.max(0, Math.min(1, v.hp / 100))})` }} /><b>{v.hp}</b>
        </div>
        <div className="raid-row"><span className="raid-time" aria-label="Лишилось часу">{clock(v.left)}</span><span>Уламки {v.scrap}</span></div>
        {v.out && <div className="raid-warn" role="alert">Шторм: ідіть до центру</div>}
        {low && !v.out && <div className="raid-warn" role="alert">Мало здоров’я</div>}
        {v.exit > 0 && <div className="raid-exit" role="progressbar" aria-label="Вихід" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v.exit * 100)}><span style={{ transform: `scaleX(${v.exit})` }} />Вихід {Math.round(v.exit * 100)}%</div>}
      </section>
      <div className="raid-ammo" aria-label={`${w.name}: ${v.mag} з ${v.size}, запас ${v.reserve}`}>
        {w.name} <b className={v.mag === 0 ? 'is-empty' : ''}>{v.mag}/{v.size}</b> +{v.reserve}{v.reloading && ' · перезарядка…'}{v.healing && ' · лікування…'}
      </div>
      <div className="raid-actions">
        <button disabled={!canBomb} onClick={() => onAct('bomb')} aria-keyshortcuts="G" aria-label={`Бомба, лишилось ${v.bombs}`}>Бомба <i>{v.bombs}</i><kbd>G</kbd></button>
        <button disabled={!canKit} onClick={() => onAct('medkit')} aria-keyshortcuts="Q" aria-label={`Аптечка, лишилось ${v.medkits}`}>Аптечка <i>{v.medkits}</i><kbd>Q</kbd></button>
        <button className={v.mag === 0 && canReload ? 'is-needed' : ''} disabled={!canReload} onClick={() => onAct('reload')} aria-keyshortcuts="R">Перезарядити<kbd>R</kbd></button>
        {v.shotgun && <button disabled={busy} onClick={() => onAct('switch')} aria-keyshortcuts="1 2">Зброя<kbd>{v.weapon === 'pistol' ? '2' : '1'}</kbd></button>}
      </div>
    </>
  );
}

export interface RaidResultView { why: 'exit' | 'dead' | 'time' | 'moves'; pay?: number; scrap?: number; kills?: number; early?: boolean; by?: string }
const TITLE: Record<RaidResultView['why'], string> = { exit: 'Вихід із Задзеркалля', dead: 'Вас вбили', time: 'Час рейду вийшов', moves: 'Рух не підтверджено' };
const ICON: Record<RaidResultView['why'], RaidIconName> = { exit: 'exit', dead: 'skull', time: 'clock', moves: 'close' };

/** How a raid ended: what it paid, what was kept, how many fell. «Ще раз» goes back to the lobby, «У бар» closes the card. */
export function RaidResult({ r, onClose, onAgain }: { r: RaidResultView; onClose: () => void; onAgain: () => void }) {
  const kept = r.why === 'exit', pay = r.pay ?? 0;
  const tiles: { icon: RaidIconName; value: string; label: string }[] = [];
  if (kept && pay > 0) tiles.push({ icon: 'coin', value: `+${pay} ₴`, label: 'Нагорода' });
  tiles.push({ icon: 'scrap', value: kept ? String(r.scrap ?? 0) : '—', label: 'Уламки' }, { icon: 'target', value: String(r.kills ?? 0), label: 'Вбито' });
  const notes: { icon: RaidIconName; text: ReactNode }[] = [];
  if (kept && pay === 0) notes.push({ icon: 'coin', text: r.early ? 'Вийшли надто швидко: нагороди немає' : 'Нагороду на сьогодні вже отримано' });
  if (!kept) notes.push({ icon: 'scrap', text: 'Уламки втрачено' });
  if (r.why === 'dead' && r.by) notes.push({ icon: 'skull', text: <>Вас вбив: <b>{r.by}</b></> });
  if (r.why === 'moves') notes.push({ icon: 'close', text: 'Зв’язок збився, рейд закрито' });
  return (
    <div className="panel raid-result" data-tone={kept ? 'win' : 'loss'} role="dialog" aria-modal="true" aria-label={TITLE[r.why]}>
      <header><span className="rk-badge"><RaidIcon name={ICON[r.why]} size={36} /></span><h2>{TITLE[r.why]}</h2></header>
      <div className="raid-tiles">{tiles.map((x, i) => <div key={x.label} className="rk-tile" style={{ '--i': i } as CSSProperties}><RaidIcon name={x.icon} size={24} /><b>{x.value}</b><small>{x.label}</small></div>)}</div>
      {notes.length > 0 && <ul className="raid-notes">{notes.map((x, i) => <li key={i}><RaidIcon name={x.icon} size={20} />{x.text}</li>)}</ul>}
      <footer>
        <IconButton icon="retry" label="Ще раз" tone="primary" onClick={onAgain} />
        <IconButton icon="door" label="У бар" onClick={onClose} />
      </footer>
    </div>
  );
}
