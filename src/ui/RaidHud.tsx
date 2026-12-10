import { useEffect, useRef, useState } from 'react';
import { WEAPONS, type WeaponId } from '../game/raid/rules';
import './raid.css';

export type RaidAct = 'reload' | 'medkit' | 'bomb' | 'switch';
/** What the panel shows: the body as the server last said it. */
export interface RaidView {
  hp: number; left: number; scrap: number; weapon: WeaponId; mag: number; size: number; reserve: number; medkits: number; bombs: number;
  /** The player owns the shotgun, so there is something to switch to. */ shotgun: boolean; reloading: boolean; healing: boolean;
  /** Seen through the hero's own eyes: a sight in the middle and a fire button. */ eyes?: boolean;
  /** Standing in the storm. */ out: boolean; /** Progress of the exit plate, 0 to 1. */ exit: number;
}
const LOW = 25;
const clock = (ms: number): string => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Over the scene in a raid. Status on top, ammo and actions by the thumbs; the middle stays free. Keys: R, Q, G, 1 and 2; a tap in the scene fires. */
export function RaidHud({ v, onAct, onView, onFire }: { v: RaidView; onAct: (a: RaidAct) => void; onView?: () => void; onFire?: () => void }) {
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
      {v.eyes && <div className="raid-sight" data-empty={v.mag === 0} aria-hidden="true"><i /></div>}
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
        {onView && <button onClick={onView} aria-keyshortcuts="V" aria-pressed={!!v.eyes}>{v.eyes ? 'Вид зверху' : 'Від першої особи'}<kbd>V</kbd></button>}
        {v.shotgun && <button disabled={busy} onClick={() => onAct('switch')} aria-keyshortcuts="1 2">Зброя<kbd>{v.weapon === 'pistol' ? '2' : '1'}</kbd></button>}
      </div>
      {v.eyes && onFire && <button className="raid-fire" onClick={onFire} disabled={v.reloading || v.healing} aria-keyshortcuts="Space">Вогонь</button>}
    </>
  );
}

export interface RaidResultView { why: 'exit' | 'dead' | 'time' | 'moves'; pay?: number; scrap?: number; kills?: number; early?: boolean; by?: string }
const TITLE: Record<RaidResultView['why'], string> = { exit: 'Вихід із Задзеркалля', dead: 'Вас вбили', time: 'Час рейду вийшов', moves: 'Рух не підтверджено' };

/** How a raid ended: what it paid, what was kept, how many fell. The one button closes it. */
export function RaidResult({ r, onClose }: { r: RaidResultView; onClose: () => void }) {
  const kept = r.why === 'exit';
  const pay = r.pay ?? 0;
  return (
    <div className="raid-result" role="dialog" aria-modal="true" aria-label={TITLE[r.why]}>
      <h2>{TITLE[r.why]}</h2>
      <ul>
        {kept && <li>{pay > 0 ? <>Нагорода <b>+{pay} ₴</b></> : r.early ? 'Вийшли надто швидко: нагороди немає' : 'Нагороду на сьогодні вже отримано'}</li>}
        <li>{kept ? `Уламки ${r.scrap ?? 0}` : 'Уламки втрачено'}</li>
        {r.why === 'dead' && r.by && <li>Вас вбив: <b>{r.by}</b></li>}
        <li>Вбито: {r.kills ?? 0}</li>
        {r.why === 'moves' && <li>Зв’язок збився, рейд закрито</li>}
      </ul>
      <button className="btn btn-primary" onClick={onClose} autoFocus>Закрити</button>
    </div>
  );
}
