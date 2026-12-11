import { useEffect, useState } from 'react';
import type { RaidLobbyMsg, RaidMate } from '../game/raid/net';
import { BENCH_COST, BENCH_ITEMS, BENCH_MAX, BENCH_NAME, BENCH_TEXT, BENCH_TIER, type BenchItem, type RaidGear } from '../game/raid/bench';
import type { Appearance } from '../models/look';
import type { RoleId } from '../game/raid/roles';
import type { PlayerStats } from '../game/ranks';
import { RolePicker } from './RaidRound';
import { Screen } from './Modals';
import { EmptyCard, PlayerCard } from './RaidCards';
import { IconButton } from './RaidKit';
import { RaidIcon } from './RaidIcons';
import { Shot } from './Shot';
import './raid.css';

export type LobbyAct = 'team' | 'who' | 'invite' | 'yes' | 'no' | 'queue' | 'unqueue' | 'leave' | 'kick' | 'ready' | 'unready';
/** What the lobby shows: the last `rt` from the server, with the moment the queue will start by this device's clock. */
export interface LobbyView {
  /** A round match's lobby (roles, three to a team). */ round?: boolean;
  you: string; team: RaidLobbyMsg['team']; invite: RaidLobbyMsg['invite'];
  /** People in the bar who can be asked; null while the list is on its way. */ near: RaidMate[] | null;
  note: RaidLobbyMsg['note'] | null; until: number;
}
export const NOTES: Record<NonNullable<RaidLobbyMsg['note']>, string> = {
  full: 'Команда повна або вже шукає рейд', gone: 'Гравець уже пішов з бару', busy: 'Гравець уже в команді або має запрошення',
  late: 'Запрошення вже не діє', unready: 'Не всі в команді готові', lead: 'Запрошує лише ведучий', declined: 'Гравець відмовився', left: 'Вас прибрали з команди',
};
const clock = (ms: number): string => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** The wait to the start, counted down here from the moment the server said it. */
function useWait(until: number, on: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { if (!on) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [on, until]);
  return Math.max(0, until - now);
}

/** An invitation to a team: always on top, whatever else is open. */
export function RaidInvite({ from, onYes, onNo }: { from: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="panel raid-invite" role="alertdialog" aria-label={`${from} кличе в рейд`}>
      <p><RaidIcon name="door" size={28} /><span><b>{from}</b> кличе в рейд</span></p>
      <div><IconButton icon="check" label="Прийняти" tone="primary" onClick={onYes} /><IconButton icon="close" label="Відхилити" onClick={onNo} /></div>
    </div>
  );
}

/**
 * The raid lobby, a full screen like the menus: four places for the team with faces and a ready check, the people in the bar to ask,
 * the workbench, and one main button at the bottom that changes with the state (search, ready, cancel).
 */
/** The round match's side of the lobby: the player's own counters (to open roles), the role they hold, and how to change it. */
export interface RoundLobby { stats: PlayerStats; role: RoleId | null; onRole: (r: RoleId | null) => void; busy?: boolean }
export function RaidLobby({ v, onAct, onClose, bench, round, asking: askingFirst = false }: { v: LobbyView; /** Set in the mirror bar: round rules, roles and no workbench. */ round?: RoundLobby; onAct: (a: LobbyAct, to?: string) => void; onClose: () => void; bench?: BenchProps; /** Starts with the list of people open (for the stories). */ asking?: boolean }) {
  const t = v.team, free = (v.near ?? []).filter((m) => !t?.members.some((x) => x.id === m.id)), lead = t?.lead === v.you, queued = !!t?.queued, wait = useWait(v.until, queued);
  const [asking, setAsking] = useState(askingFirst), [busy, setBusy] = useState<LobbyAct | null>(null), [sent, setSent] = useState<Set<string>>(new Set());
  const size = t?.members.length ?? 0, may = lead && !queued, me = t?.members.find((m) => m.id === v.you), waiting = t ? t.members.filter((m) => !m.ready).length : 0;
  // Every word from the server ends the wait for the press that caused it; a lost one ends it after three seconds.
  useEffect(() => { setBusy(null); }, [v]);
  useEffect(() => { if (!busy) return; const k = setTimeout(() => setBusy(null), 3000); return () => clearTimeout(k); }, [busy]);
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  // The list of people to ask is fetched when it is opened and again whenever the team changes; with no team it closes.
  useEffect(() => { if (!t) setAsking(false); else if (asking && may) onAct('who'); }, [asking, may, size, !t]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (a: LobbyAct, to?: string) => { setBusy(a); onAct(a, to); };
  const footer = (
    <div className="raid-bar">
      {queued && <p role="status" className="raid-wait"><RaidIcon name="search" size={22} />{round ? 'Шукаємо матч' : 'Шукаємо рейд'}: старт через <b>{clock(wait)}</b> · команд у черзі {t?.teams}</p>}
      {!t && <><IconButton icon="search" label={round ? 'Шукати матч' : 'Шукати рейд'} tone="primary" busy={busy === 'queue'} onClick={() => act('queue')} /><IconButton icon="plus" label="Зібрати команду" busy={busy === 'team'} onClick={() => act('team')} /></>}
      {t && lead && !queued && <>
        <IconButton icon="door" label={round ? 'У матч' : 'У рейд'} tone="primary" busy={busy === 'queue'} disabled={waiting > 0} onClick={() => act('queue')} />
        {waiting > 0 && <p role="status" className="raid-hint">Чекаємо готовності: {waiting}</p>}
      </>}
      {t && lead && queued && <IconButton icon="close" label="Скасувати пошук" busy={busy === 'unqueue'} onClick={() => act('unqueue')} />}
      {t && !lead && !queued && (me?.ready
        ? <IconButton icon="close" label="Не готовий" busy={busy === 'unready'} onClick={() => act('unready')} />
        : <IconButton icon="check" label="Готовий" tone="primary" busy={busy === 'ready'} onClick={() => act('ready')} />)}
      {t && !lead && queued && <p role="status" className="raid-hint">{round ? 'Ведучий шукає матч' : 'Ведучий шукає рейд'}: чекайте старту</p>}
      {t && <IconButton icon="exit" label="Вийти з команди" tone="danger" busy={busy === 'leave'} onClick={() => act('leave')} />}
    </div>
  );
  return (
    <Screen title={round ? 'Дзеркальний бар' : 'Рейд у Задзеркаллі'} onClose={onClose} max={560} footer={footer}>
      {v.note && <p className="raid-note" role="alert"><RaidIcon name="skull" size={20} />{NOTES[v.note]}</p>}
      {!t && <>
        <div className="raid-tiles" aria-label="Правила рейду">
          <div className="rk-tile"><RaidIcon name="crown" size={24} /><b>{round ? 3 : 4}</b><small>людей у команді</small></div>
          <div className="rk-tile"><RaidIcon name={round ? 'target' : 'clock'} size={24} /><b>{round ? '7' : '10'}</b><small>{round ? 'перемог у матчі' : 'хвилин'}</small></div>
          <div className="rk-tile"><RaidIcon name="coin" size={24} /><b>{round ? '60 ₴' : '80 ₴'}</b><small>{round ? 'за перемогу' : 'за вихід живим'}</small></div>
        </div>
        <p className="raid-rule">{round ? 'Атака закладає пристрій, захист його знешкоджує. Після 6-го раунду сторони міняються.' : 'Загинули: повертаєтесь у бар без уламків.'}</p>
      </>}
      {t && <ul className="raid-cards" aria-label="Команда">
        {t.members.map((m) => <PlayerCard key={m.id} nick={m.nick} look={m.look} lead={m.id === t.lead} you={m.id === v.you} ready={!!m.ready} onKick={may && m.id !== v.you ? () => act('kick', m.id) : undefined} />)}
        {Array.from({ length: Math.max(0, t.size - t.members.length) }, (_, i) => <EmptyCard key={`e${i}`} onAsk={may && !asking ? () => setAsking(true) : undefined} />)}
      </ul>}
      {asking && may && (v.near === null
        ? <p role="status" className="raid-hint"><span className="rk-spin" aria-hidden="true" />Шукаємо людей у барі…</p>
        : free.length === 0 ? <p className="raid-hint">У барі нікого вільного</p>
        : <ul className="raid-near" aria-label="Люди в барі">{free.map((m) => (
          <li key={m.id}>
            <span className="rk-face is-small">{m.look ? <Shot of={{ look: m.look as Appearance, frame: 'face' }} className="face" /> : null}</span><b>{m.nick}</b>
            {sent.has(m.id) ? <span className="raid-hint"><RaidIcon name="clock" size={18} />Запрошено</span>
              : <IconButton icon="plus" label="Запросити" aria={`Запросити: ${m.nick}`} onClick={() => { setSent(new Set(sent).add(m.id)); onAct('invite', m.id); }} />}
          </li>))}</ul>)}
      {round && !queued && <RolePicker stats={round.stats} role={round.role} busy={round.busy} onPick={round.onRole} />}
      {!round && bench && !queued && <RaidBench {...bench} />}
    </Screen>
  );
}

export interface BenchProps {
  /** null while the numbers are on their way. */ bank: { scrap: number; gear: RaidGear } | null;
  /** The item being bought now. */ busy: BenchItem | null; error: string | null; onBuy: (item: BenchItem, level: number) => void;
}
const GEAR_ICON = { pistol: 'pistol', armor: 'shield', reload: 'ammo' } as const;
/** The workbench: scrap kept from raids you left alive buys levels of the pistol, the armour and the reload. Each item is a card whose frame and name show how far it is (common, rare, epic). */
export function RaidBench({ bank, busy, error, onBuy }: BenchProps) {
  if (!bank) return <p role="status" className="raid-hint"><span className="rk-spin" aria-hidden="true" />Верстат: завантажуємо…</p>;
  return (
    <div className="raid-bench" role="group" aria-label="Верстат">
      <h3>Верстат <small><RaidIcon name="scrap" size={18} />Уламки: {bank.scrap}</small></h3>
      {error && <p className="raid-note" role="alert"><RaidIcon name="skull" size={20} />{error}</p>}
      <ul className="rk-gear">
        {BENCH_ITEMS.map((it) => {
          const have = bank.gear[it], cost = have < BENCH_MAX ? BENCH_COST[it][have] : 0, short = have < BENCH_MAX && bank.scrap < cost, max = have >= BENCH_MAX, working = busy === it;
          return (
            <li key={it} className={`rk-item${max ? ' is-max' : ''}`} data-tier={have}>
              <RaidIcon name={GEAR_ICON[it]} size={36} />
              <b>{BENCH_NAME[it]}</b>
              <span className="rk-tier">{BENCH_TIER[have]}</span>
              <span className="rk-pips" role="img" aria-label={`Рівень ${have} з ${BENCH_MAX}`}>{Array.from({ length: BENCH_MAX }, (_, i) => <i key={i} className={i < have ? 'on' : ''} />)}</span>
              <small>{BENCH_TEXT[it]}</small>
              {max ? <span className="rk-full"><RaidIcon name="check" size={20} />Повний</span>
                : <button type="button" className="btn btn-primary" disabled={short || busy !== null} aria-busy={working || undefined} onClick={() => onBuy(it, have + 1)} aria-label={`Покращити: ${BENCH_NAME[it]}, ${cost} уламків${short ? ', не вистачає' : ''}`}><RaidIcon name="scrap" size={20} />{working ? 'Куємо…' : cost}</button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The button that opens the lobby, a door and a word; while a queue is on it shows the wait to the start and how many teams are in it. */
export function RaidDoor({ queued, onOpen, until = 0, teams = 0, round = false }: { /** The board of the mirror bar: a big button in the middle instead of the small door chip. */ round?: boolean; queued: boolean; onOpen: () => void; /** The start of the queue by this device's clock. */ until?: number; teams?: number }) {
  const wait = useWait(until, queued);
  if (round) return (
    <button className="btn btn-primary raid-board" data-queued={queued} onClick={onOpen} aria-label={queued ? 'Дошка матчів: йде пошук' : 'Дошка матчів: відкрити команду й пошук матчу'}>
      <RaidIcon name={queued ? 'search' : 'target'} size={26} />
      <span><b>{queued ? 'Пошук матчу' : 'Дошка матчів'}</b><small>{queued ? `${clock(wait)}${teams > 0 ? ` · команд ${teams}` : ''}` : 'Шукати матч або зібрати команду'}</small></span>
    </button>
  );
  return (
    <button className={`hud-key raid-door${queued ? ' main' : ''}`} data-queued={queued} onClick={onOpen} aria-label={queued ? 'Рейд: йде пошук' : 'Рейд у Задзеркаллі'}>
      <RaidIcon name={queued ? 'search' : 'door'} size={30} />
      <span><b>{queued ? 'Пошук' : 'Рейд'}</b><small>{queued ? `${clock(wait)}${teams > 0 ? ` · команд ${teams}` : ''}` : 'Задзеркалля'}</small></span>
    </button>
  );
}
