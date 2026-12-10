import { useEffect, useState } from 'react';
import type { RaidLobbyMsg, RaidMate } from '../game/raid/net';
import { BENCH_COST, BENCH_ITEMS, BENCH_MAX, BENCH_NAME, BENCH_TEXT, type BenchItem, type RaidGear } from '../game/raid/bench';
import { RaidIcon } from './RaidIcons';
import './raid.css';

export type LobbyAct = 'team' | 'who' | 'invite' | 'yes' | 'no' | 'queue' | 'unqueue' | 'leave' | 'kick';
/** What the lobby shows: the last `rt` from the server, with the moment the queue will start by this device's clock. */
export interface LobbyView {
  you: string; team: RaidLobbyMsg['team']; invite: RaidLobbyMsg['invite'];
  /** People in the bar who can be asked; null while the list is on its way. */ near: RaidMate[] | null;
  note: RaidLobbyMsg['note'] | null; until: number;
}
export const NOTES: Record<NonNullable<RaidLobbyMsg['note']>, string> = {
  full: 'Команда повна або вже шукає рейд', gone: 'Гравець уже пішов з бару', busy: 'Гравець уже в команді або має запрошення',
  late: 'Запрошення вже не діє', lead: 'Запрошує лише ведучий', declined: 'Гравець відмовився', left: 'Вас прибрали з команди',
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
    <div className="raid-invite" role="alertdialog" aria-label={`${from} кличе в рейд`}>
      <p><b>{from}</b> кличе в рейд</p>
      <div><button className="btn btn-primary" onClick={onYes}>Прийняти</button><button className="btn" onClick={onNo}>Відхилити</button></div>
    </div>
  );
}

/** The raid lobby, a sheet over the bar: make or join a team, ask people, wait for the start. One primary action in each state. */
export function RaidLobby({ v, onAct, onClose, bench }: { v: LobbyView; onAct: (a: LobbyAct, to?: string) => void; onClose: () => void; bench?: BenchProps }) {
  const t = v.team, free = (v.near ?? []).filter((m) => !v.team?.members.some((x) => x.id === m.id)), lead = t?.lead === v.you, queued = !!t?.queued, wait = useWait(v.until, queued), [asking, setAsking] = useState(false);
  // The list of people to ask is fetched when it is opened and again whenever the team changes; with no team it closes.
  const size = t?.members.length ?? 0, may = lead && !queued;
  useEffect(() => { if (!t) setAsking(false); else if (asking && may) onAct('who'); }, [asking, may, size, !t]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="raid-lobby" role="dialog" aria-label="Рейд у Задзеркаллі">
      <header><h2>Рейд у Задзеркаллі</h2><button className="raid-x" onClick={onClose} aria-label="Закрити">×</button></header>
      {v.note && <p className="raid-note" role="alert">{NOTES[v.note]}</p>}
      {!t && <>
        <p>До 4 людей у команді, 10 хвилин, вихід живим дає 80 ₴. Загинули — повертаєтесь у бар без уламків.</p>
        <button className="btn btn-primary" onClick={() => onAct('queue')}>Шукати рейд</button>
        <button className="btn" onClick={() => onAct('team')}>Зібрати команду</button>
      </>}
      {t && <>
        <ul className="raid-team" aria-label="Команда">
          {t.members.map((m) => (
            <li key={m.id}><span>{m.nick}<small>{[m.id === t.lead && 'веде', m.id === v.you && 'ви'].filter(Boolean).map((x, i) => `${i ? ', ' : ' · '}${x}`).join('')}</small></span>
              {lead && !queued && m.id !== v.you && <button className="raid-link" onClick={() => onAct('kick', m.id)} aria-label={`Прибрати: ${m.nick}`}>Прибрати</button>}</li>
          ))}
          {Array.from({ length: Math.max(0, t.size - t.members.length) }, (_, i) => <li key={`e${i}`} className="is-empty">Вільне місце</li>)}
        </ul>
        {queued ? <p role="status" className="raid-wait">Шукаємо рейд: старт через <b>{clock(wait)}</b>. Команд у черзі: {t.teams}</p> : null}
        {!queued && lead && <button className="btn btn-primary" onClick={() => onAct('queue')}>У рейд</button>}
        {queued && lead && <button className="btn" onClick={() => onAct('unqueue')}>Скасувати пошук</button>}
        {!lead && <p role="status">{queued ? '' : `Чекаємо, поки ${t.members.find((m) => m.id === t.lead)?.nick ?? 'ведучий'} почне пошук`}</p>}
        {lead && !queued && t.members.length < t.size && !asking && <button className="btn" onClick={() => setAsking(true)}>Запросити з бару</button>}
        {asking && lead && !queued && (v.near === null
          ? <p role="status">Шукаємо людей у барі…</p>
          : free.length === 0 ? <p>У барі нікого вільного</p>
          : <ul className="raid-near" aria-label="Люди в барі">{free.map((m) => <li key={m.id}>{m.nick}<button className="btn" onClick={() => onAct('invite', m.id)} aria-label={`Запросити: ${m.nick}`}>Запросити</button></li>)}</ul>)}
        <button className="raid-link" onClick={() => onAct('leave')}>Вийти з команди</button>
      </>}
      {bench && !queued && <RaidBench {...bench} />}
    </section>
  );
}

export interface BenchProps {
  /** null while the numbers are on their way. */ bank: { scrap: number; gear: RaidGear } | null;
  /** The item being bought now. */ busy: BenchItem | null; error: string | null; onBuy: (item: BenchItem, level: number) => void;
}
/** The workbench: scrap kept from raids you left alive buys levels of the pistol, the armour and the reload. */
export function RaidBench({ bank, busy, error, onBuy }: BenchProps) {
  if (!bank) return <p role="status" className="raid-note">Верстат: завантажуємо…</p>;
  return (
    <div className="raid-bench" role="group" aria-label="Верстат">
      <h3>Верстат <small>Уламки: {bank.scrap}</small></h3>
      {error && <p className="raid-note" role="alert">{error}</p>}
      <ul>
        {BENCH_ITEMS.map((it) => {
          const have = bank.gear[it], next = have + 1, cost = have < BENCH_MAX ? BENCH_COST[it][have] : 0, short = have < BENCH_MAX && bank.scrap < cost;
          return (
            <li key={it}>
              <span>{BENCH_NAME[it]} <small>рівень {have} з {BENCH_MAX}: {BENCH_TEXT[it]}</small></span>
              {have >= BENCH_MAX ? <b>Повний</b>
                : <button className="btn" disabled={short || busy !== null} onClick={() => onBuy(it, next)} aria-label={`Покращити: ${BENCH_NAME[it]}, ${cost} уламків${short ? ', не вистачає' : ''}`}>{busy === it ? '…' : `${cost} ум.`}</button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The button that opens the lobby, a door and a word; while a queue is on it shows the wait to the start and how many teams are in it. */
export function RaidDoor({ queued, onOpen, until = 0, teams = 0 }: { queued: boolean; onOpen: () => void; /** The start of the queue by this device's clock. */ until?: number; teams?: number }) {
  const wait = useWait(until, queued);
  return (
    <button className={`hud-key raid-door${queued ? ' main' : ''}`} data-queued={queued} onClick={onOpen} aria-label={queued ? 'Рейд: йде пошук' : 'Рейд у Задзеркаллі'}>
      <RaidIcon name={queued ? 'search' : 'door'} size={30} />
      <span><b>{queued ? 'Пошук' : 'Рейд'}</b><small>{queued ? `${clock(wait)}${teams > 0 ? ` · команд ${teams}` : ''}` : 'Задзеркалля'}</small></span>
    </button>
  );
}
