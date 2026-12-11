import { useEffect, useState, type CSSProperties } from 'react';
import { ROLES, roleLock, roleUnlocked, type AbilityId, type RoleId } from '../game/raid/roles';
import { ROUND, type Phase, type RoundWhy, type Side } from '../game/raid/round';
import type { PlayerStats } from '../game/ranks';
import { WEAPONS } from '../game/raid/rules';
import { siteAt } from '../game/raid/mirrorbar';
import { Bar, IconButton, Slot } from './RaidKit';
import { RaidIcon, type RaidIconName } from './RaidIcons';
import './raid.css';

/** What the round panel shows: the match as the server last said it, with times as moments on this device's clock. */
export interface RoundView {
  round: number; phase: Phase; you: Side; mine: number; theirs: number; alive: [number, number];
  /** When the phase ends, by this device's clock (ms). */
  until: number;
  /** The result of the round just played, and who won the match once it is over. */
  win?: { you: boolean; why: RoundWhy }; over?: { won: boolean };
  /** The device on the site: what is happening to it and when it goes off. */
  device?: { state: 'planting' | 'planted' | 'defusing'; until?: number } | null;
  hp: number; mag: number; size: number; reloading: boolean; weapon: 'pistol' | 'shotgun'; dead: boolean; shotgun: boolean;
  role: RoleId | null;
  /** When each ability may be used again, by this device's clock; 0 when it is ready. */
  ready: [number, number];
  /** What the button in reach does: the attackers on a site plant, the defenders on a planted site defuse. Worked out from where the body stands (`at`) unless set. */
  hold?: 'plant' | 'defuse' | null; at?: { x: number; z: number };
  /** The sides just changed. */
  swap?: boolean;
}

export const ABILITY_ICON: Record<AbilityId, RaidIconName> = { shout: 'storm', echo: 'eye', cocktail: 'heart', bottle: 'shield', bluff: 'skull', trump: 'crown', break: 'target', chalk: 'check' };
const WHY: Record<RoundWhy, string> = { boom: 'Закладка вибухнула', defused: 'Знешкоджено', time_out: 'Час вийшов', eliminated: 'Команду знищено' };
const SIDE: Record<Side, string> = { atk: 'Атака', def: 'Захист' };
const clock = (ms: number): string => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A clock that ticks four times a second, for the countdowns. */
function useNow(on: boolean): number {
  const [now, set] = useState(() => Date.now());
  useEffect(() => { if (!on) return; const t = setInterval(() => set(Date.now()), 250); return () => clearInterval(t); }, [on]);
  return now;
}

/** The round panel: score, side and clock on top, the device's state, the two abilities, the hold button, and the hero's own weapon. */
export function RoundHud({ v, onAbility, onHold, onReload, onSwitch, now: fixed }: {
  v: RoundView; onAbility: (slot: 0 | 1) => void; onHold: (what: 'plant' | 'defuse' | null) => void; onReload: () => void; onSwitch: () => void; /** A fixed moment, for stories. */ now?: number;
}) {
  const live = useNow(fixed === undefined), now = fixed ?? live, role = v.role ? ROLES[v.role] : null, w = WEAPONS[v.weapon];
  const left = v.until - now, prep = v.phase === 'prep', post = v.phase === 'post' || v.phase === 'done';
  const busy = v.reloading, canReload = !busy && v.mag < v.size && !v.dead, low = v.hp <= 25;
  const device = v.device, deviceLeft = device?.until ? device.until - now : 0;
  const onSite = v.at ? siteAt(v.at) >= 0 : false;
  const hold = v.hold !== undefined ? v.hold : v.phase !== 'action' ? null : v.you === 'atk' ? (onSite && !device ? 'plant' : null) : (device?.state === 'planted' || device?.state === 'defusing') && onSite ? 'defuse' : null;
  const line = v.dead ? 'Вас вибито: дивіться команду' : device?.state === 'planting' ? 'Закладаємо…' : device?.state === 'defusing' ? 'Знешкоджуємо…' : device?.state === 'planted' ? (v.you === 'def' ? 'Закладку поставлено: знешкодьте' : 'Закладку поставлено: тримайте точку') : prep ? (v.you === 'atk' ? 'Підготовка: ви атакуєте' : 'Підготовка: ви захищаєтесь') : null;
  return (
    <>
      <section className="raid-top round-top" aria-label="Дзеркальний бар">
        <div className="raid-row">
          <span className="rk-chip round-score" role="status" aria-label={`Раунд ${v.round} з ${ROUND.maxRounds}. Рахунок ${v.mine} до ${v.theirs}. ${SIDE[v.you]}`}><b>{v.mine}–{v.theirs}</b><small>Раунд {v.round} з {ROUND.maxRounds}</small></span>
          <span className="rk-chip round-side" data-side={v.you}><RaidIcon name={v.you === 'atk' ? 'target' : 'shield'} size={20} />{SIDE[v.you]}</span>
          <span className="rk-chip" aria-label={`Лишилось часу ${clock(left)}`}><RaidIcon name="clock" size={20} />{clock(device?.state === 'planted' && deviceLeft > 0 ? deviceLeft : left)}</span>
          <span className="rk-chip" aria-label={`Живі: ви ${v.alive[0]}, вороги ${v.alive[1]}`}><RaidIcon name="heart" size={20} />{v.alive[0]}:{v.alive[1]}</span>
        </div>
        {v.swap && <div className="raid-warn" role="status"><RaidIcon name="retry" size={24} />Зміна сторін</div>}
        {line && !post && <div className="raid-warn" role="status" data-tone={device?.state === 'planted' ? 'alert' : undefined}><RaidIcon name={device ? 'bomb' : 'clock'} size={24} />{line}</div>}
        {post && v.win && <div className="raid-warn round-won" role="status" data-tone={v.win.you ? 'win' : 'loss'}><RaidIcon name={v.win.you ? 'crown' : 'skull'} size={24} />{v.win.you ? 'Раунд виграно' : 'Раунд програно'}. {v.mine}–{v.theirs}<small>{WHY[v.win.why]}</small></div>}
      </section>
      <div className="raid-vitals"><Bar value={v.hp} max={100} icon="heart" label="Здоров’я" low={low} /></div>
      <div className="raid-slots" role="group" aria-label="Спорядження і здібності">
        {role && ([0, 1] as const).map((i) => {
          const ab = role.abilities[i], wait = Math.max(0, v.ready[i] - now), off = wait > 0 || v.dead || v.phase !== 'action';
          return <Slot key={ab.id} icon={ABILITY_ICON[ab.id]} keyHint={String(i + 3)} onClick={() => onAbility(i)} disabled={off} note={wait > 0 ? `${Math.ceil(wait / 1000)} с` : ab.name}
            label={`${ab.name}: ${ab.text}. ${wait > 0 ? `Буде готово за ${Math.ceil(wait / 1000)} с` : v.phase !== 'action' ? 'Тільки в раунді' : v.dead ? 'Вас вибито' : 'Готово'}`} />;
        })}
        <Slot icon={v.weapon} keyHint="R" onClick={() => { if (canReload) onReload(); }} busy={v.reloading} needed={v.mag === 0 && canReload} value={<>{v.mag}<small>/{v.size}</small></>} note={v.reloading ? 'Заряджаю' : undefined}
          label={`${w.name}: ${v.mag} з ${v.size}. ${v.reloading ? 'Перезарядка' : canReload ? 'Перезарядити' : 'Обойма повна'}`} />
        {v.shotgun && <Slot icon={v.weapon === 'pistol' ? 'shotgun' : 'pistol'} keyHint={v.weapon === 'pistol' ? '2' : '1'} onClick={onSwitch} disabled={busy || v.dead} note={WEAPONS[v.weapon === 'pistol' ? 'shotgun' : 'pistol'].name} label={`Перемкнути на ${WEAPONS[v.weapon === 'pistol' ? 'shotgun' : 'pistol'].name}`} />}
      </div>
      {hold && !v.dead && v.phase === 'action' && (
        <button type="button" className="btn btn-primary raid-fire round-hold" aria-pressed={device?.state === 'planting' || device?.state === 'defusing'} aria-label={hold === 'plant' ? 'Закласти: тримайте кнопку' : 'Знешкодити: тримайте кнопку'}
          onPointerDown={() => onHold(hold)} onPointerUp={() => onHold(null)} onPointerLeave={() => onHold(null)} onPointerCancel={() => onHold(null)}>
          <RaidIcon name="bomb" size={24} />{hold === 'plant' ? 'Закласти' : 'Знешкодити'}
        </button>)}
    </>
  );
}

export interface RoundResultView { won: boolean; pay: number; score: [number, number]; mine?: 'a' | 'b'; rounds: number; kills: number }
/** The end of a match: the score, what was paid, and «Ще раз» (back to the lobby) or «У бар». */
export function RoundResult({ r, onClose, onAgain }: { r: RoundResultView; onClose: () => void; onAgain: () => void }) {
  const mine = r.mine === 'b' ? r.score[1] : r.score[0], theirs = r.mine === 'b' ? r.score[0] : r.score[1];
  const tiles: { icon: RaidIconName; value: string; label: string }[] = [];
  if (r.won && r.pay > 0) tiles.push({ icon: 'coin', value: `+${r.pay} ₴`, label: 'Нагорода' });
  tiles.push({ icon: 'crown', value: `${mine}–${theirs}`, label: 'Рахунок' }, { icon: 'target', value: String(r.kills), label: 'Вбито' });
  return (
    <div className="panel raid-result" data-tone={r.won ? 'win' : 'loss'} role="dialog" aria-modal="true" aria-label={r.won ? 'Перемога' : 'Поразка'}>
      <header><span className="rk-badge"><RaidIcon name={r.won ? 'crown' : 'skull'} size={36} /></span><h2>{r.won ? (r.pay > 0 ? `Перемога. +${r.pay} ₴` : 'Перемога') : 'Поразка'}</h2></header>
      <div className="raid-tiles">{tiles.map((x, i) => <div key={x.label} className="rk-tile" style={{ '--i': i } as CSSProperties}><RaidIcon name={x.icon} size={24} /><b>{x.value}</b><small>{x.label}</small></div>)}</div>
      {r.won && r.pay === 0 && <ul className="raid-notes"><li><RaidIcon name="coin" size={20} />Нагороду на сьогодні вже отримано</li></ul>}
      <footer><IconButton icon="retry" label="Ще раз" tone="primary" onClick={onAgain} /><IconButton icon="door" label="У бар" onClick={onClose} /></footer>
    </div>
  );
}

/** The four roles in the lobby: the open ones can be taken, the shut ones say what opens them. Choosing the chosen role again clears it. */
export function RolePicker({ stats, role, onPick, busy = false, taken = null }: { stats: PlayerStats; role: RoleId | null; onPick: (r: RoleId | null) => void; busy?: boolean; /** A role a teammate has, with a note. */ taken?: RoleId | null }) {
  const [shake, setShake] = useState<RoleId | null>(null);
  useEffect(() => { if (!shake) return; const t = setTimeout(() => setShake(null), 400); return () => clearTimeout(t); }, [shake]);
  return (
    <section className="round-roles" aria-label="Роль у матчі">
      <h3>Роль</h3>
      <ul role="radiogroup" aria-label="Оберіть роль">
        {(Object.keys(ROLES) as RoleId[]).map((id) => {
          const r = ROLES[id], open = roleUnlocked(id, stats), lock = roleLock(id, stats), on = role === id, other = taken === id;
          return (
            <li key={id}>
              <button type="button" role="radio" aria-checked={on} className="round-role" data-on={on} data-shut={!open} data-shake={shake === id} disabled={busy}
                aria-label={open ? `${r.name}: ${r.abilities[0].name} і ${r.abilities[1].name}${on ? '. Обрано' : other ? '. Цю роль уже обрав хтось із команди' : ''}` : `${r.name}. ${lock ?? 'Заблоковано'}`}
                onClick={() => { if (!open) return setShake(id); onPick(on ? null : id); }}>
                <b>{r.name}</b>
                <small>{open ? r.abilities.map((a) => a.name).join(' · ') : lock}</small>
              </button>
            </li>);
        })}
      </ul>
      {taken && <p role="status">Цю роль уже обрав хтось із команди</p>}
    </section>
  );
}
