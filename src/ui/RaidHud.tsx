import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RAID, WEAPONS, type WeaponId } from '../game/raid/rules';
import type { Mate } from './RaidMap';
import { Bar, Chip, IconButton, Slot } from './RaidKit';
import { RaidIcon, type RaidIconName } from './RaidIcons';
import './raid.css';

export type RaidAct = 'reload' | 'medkit' | 'bomb' | 'switch';
/** What the panel shows: the body as the server last said it. */
export interface RaidView {
  /** The body is still in play (a round match keeps a fallen one watching). */ alive?: boolean;
  hp: number; left: number; scrap: number; kills: number; /** Where the body stands, and its living teammates. */ x: number; z: number; /** Workbench armour level, 0 to 3. */ armor: number; mates: Mate[]; weapon: WeaponId; mag: number; size: number; reserve: number; medkits: number; bombs: number;
  /** The player owns the shotgun, so there is something to switch to. */ shotgun: boolean; reloading: boolean; healing: boolean;
  /** Seen through the hero's own eyes: a sight in the middle and a fire button. */ eyes?: boolean;
  /** Standing in the storm. */ out: boolean; /** Progress of the exit plate, 0 to 1. */ exit: number;
}
const LOW = 25;
/** Which way and how far the exit is, as on the minimap: north is up, the exit room is the middle of the arena. */
export function ExitChip({ x, z, turns }: { x: number; z: number; /** The view turns with the hero (first person): a map-north arrow would lie, so only the distance shows. */ turns?: boolean }) {
  const d = Math.round(Math.hypot(x, z)), angle = (Math.atan2(-x, z) * 180) / Math.PI;
  const way = ['на північ', 'на північний схід', 'на схід', 'на південний схід', 'на південь', 'на південний захід', 'на захід', 'на північний захід'][Math.round(((angle + 360) % 360) / 45) % 8];
  return (
    <span className="rk-chip rk-exit" role="group" aria-label={d < 2 ? 'Ви біля виходу' : turns ? `Вихід: ${d} метрів` : `Вихід: ${d} метрів ${way}`}>
      {d < 2 || turns ? <RaidIcon name="exit" size={20} /> : <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" style={{ transform: `rotate(${angle}deg)` }}><polygon points="10,2 16,17 10,13 4,17" fill="currentColor" /></svg>}
      <b>{d < 2 ? 'Вихід' : `${d} м`}</b>
    </span>
  );
}
const clock = (ms: number): string => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Where the storm is, from the time gone: not started (with the wait), closing in, or shut to the exit room. */
export function stormOf(gone: number): { text: string; label: string } {
  if (gone < RAID.stormFrom) return { text: clock(RAID.stormFrom - gone), label: `До початку шторму ${clock(RAID.stormFrom - gone)}` };
  if (gone < RAID.stormTo) return { text: 'іде', label: 'Шторм звужується' };
  return { text: 'центр', label: 'Шторм закрив усе, крім виходу' };
}

/** Over the scene in a raid. Status on top, ammo and actions by the thumbs; the middle stays free. Keys: R, Q, G, 1 and 2; a tap in the scene fires. */
export function RaidHud({ v, onAct, onView, onFire }: { v: RaidView; onAct: (a: RaidAct) => void; onView?: () => void; onFire?: () => void }) {
  const [hurt, setHurt] = useState(false), prev = useRef(v.hp);
  // The red edge is the visual twin of the hurt sound.
  useEffect(() => {
    if (v.hp < prev.current) { setHurt(true); const t = setTimeout(() => setHurt(false), 250); prev.current = v.hp; return () => clearTimeout(t); }
    prev.current = v.hp;
  }, [v.hp]);
  const storm = stormOf(RAID.time - v.left), w = WEAPONS[v.weapon], busy = v.reloading || v.healing, low = v.hp <= LOW;
  const canReload = !busy && v.reserve > 0 && v.mag < v.size, canKit = !busy && v.medkits > 0 && v.hp < 100, canBomb = v.bombs > 0;
  return (
    <>
      <div className="raid-edge" data-on={hurt} aria-hidden="true" />
      {v.eyes && <div className="raid-sight" data-empty={v.mag === 0} aria-hidden="true"><i /></div>}
      <section className="raid-top" aria-label="Рейд">
        <div className="raid-row">
          <Chip icon="clock" label="Лишилось часу">{clock(v.left)}</Chip>
          <Chip icon="storm" label={storm.label}>{storm.text}</Chip>
          <Chip icon="scrap" label="Уламки">{v.scrap}</Chip>
          <Chip icon="target" label="Вбито">{v.kills}</Chip>
          <ExitChip x={v.x} z={v.z} turns={!!v.eyes} />
        </div>
        {v.out && <div className="raid-warn" role="alert"><RaidIcon name="storm" size={24} />Шторм: ідіть до центру</div>}
        {low && !v.out && <div className="raid-warn" role="alert"><RaidIcon name="heart" size={24} />Мало здоров’я</div>}
        {v.exit > 0 && <Bar value={v.exit * 100} max={100} unit="%" icon="exit" label="Вихід" tone="exit" />}
      </section>
      <div className="raid-vitals"><Bar value={v.hp} max={100} icon="heart" label="Здоров’я" low={low} />{v.armor > 0 && <Chip icon="shield" label={`Броня, рівень ${v.armor}: шкоди на ${v.armor * 10} відсотків менше`}>−{v.armor * 10} %</Chip>}</div>
      <div className="raid-slots" role="group" aria-label="Спорядження">
        <Slot icon={v.weapon} keyHint="R" onClick={() => { if (canReload) onAct('reload'); }} busy={v.reloading} needed={v.mag === 0 && canReload}
          value={<>{v.mag}<small>/{v.size}</small></>} note={v.reloading ? 'Заряджаю' : v.reserve === 0 && v.mag === 0 ? 'Порожньо' : `+${v.reserve}`}
          label={`${w.name}: ${v.mag} з ${v.size}, запас ${v.reserve}. ${v.reloading ? 'Перезарядка' : canReload ? 'Перезарядити' : v.reserve === 0 ? 'Немає набоїв' : 'Обойма повна'}`} />
        {v.shotgun && <Slot icon={v.weapon === 'pistol' ? 'shotgun' : 'pistol'} keyHint={v.weapon === 'pistol' ? '2' : '1'} onClick={() => onAct('switch')} disabled={busy} note={WEAPONS[v.weapon === 'pistol' ? 'shotgun' : 'pistol'].name} label={`Перемкнути на: ${WEAPONS[v.weapon === 'pistol' ? 'shotgun' : 'pistol'].name}`} />}
        <Slot icon="medkit" keyHint="Q" onClick={() => onAct('medkit')} busy={v.healing} disabled={!canKit && !v.healing} value={`×${v.medkits}`}
          note={v.healing ? 'Лікування' : v.medkits === 0 ? 'Немає' : v.hp >= 100 ? 'Повне HP' : undefined}
          label={`Аптечка, лишилось ${v.medkits}${v.healing ? '. Лікування' : v.medkits === 0 ? '. Немає' : v.hp >= 100 ? '. Здоров’я повне' : ''}`} />
        <Slot icon="bomb" keyHint="G" onClick={() => onAct('bomb')} disabled={!canBomb} value={`×${v.bombs}`} note={v.bombs === 0 ? 'Немає' : undefined} label={`Бомба, лишилось ${v.bombs}`} />
        {onView && <Slot icon="eye" keyHint="V" onClick={onView} note={v.eyes ? 'Очима' : 'Зверху'} label={v.eyes ? 'Вид від першої особи. Повернутись до виду зверху' : 'Вид зверху. Перейти до виду від першої особи'} />}
      </div>
      {v.eyes && onFire && <button className="btn btn-primary raid-fire" onClick={onFire} disabled={v.reloading || v.healing} aria-keyshortcuts="Space"><RaidIcon name="target" size={24} />Вогонь</button>}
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
