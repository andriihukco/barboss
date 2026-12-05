import { useEffect, useState } from 'react';
import { COLS, drop, emptyFour, fourMove, fourWinner, type Disc } from '../game/boards';
import { MATCHES, SOLO, type SoloGame } from '../game/games';
import { npcMove, winner, type Cell } from '../game/logic';
import { pcShot, rack, shoot, type PoolState, type Shot } from '../game/pool';
import { Four, TicTacToe } from './Boards';
import { GameScreen, Leaders } from './GameScreen';
import { Hockey } from './Hockey';
import { Modal } from './Modals';
import { Pool } from './Pool';

export type TableKind = 'ttt' | 'four' | 'pool' | 'hockey';
type Level = 0 | 1 | 2;
const LEVELS: [Level, string, string][] = [[0, 'Легко', 'Для розминки'], [1, 'Звичайно', 'Чесна гра'], [2, 'Важко', 'Комп’ютер майже не схибить']];

/** What to do at a table game: play the computer, call guests from the hall, or send a link to a friend. */
export function TableGame({ game, busy, note, onComputer, onGuests, onLink, onClose }: { game: TableKind; busy?: boolean; note?: string; onComputer: () => void; onGuests: () => void; onLink: () => void; onClose: () => void }) {
  const info = MATCHES[game];
  return (
    <Modal title={info.title} onClose={onClose}>
      <p className="text-sm text-wood/80">{info.help}. Як будемо грати?</p>
      {note && <p className="mt-3 text-sm text-cherry" role="alert">{note}</p>}
      <div className="mt-3 grid gap-2">
        <button className="btn btn-ghost !justify-start !py-2 text-left" disabled={busy} onClick={onComputer}><span>З комп’ютером<br /><span className="text-sm font-semibold">Без призу: можна потренуватися</span></span></button>
        <button className="btn btn-ghost !justify-start !py-2 text-left" disabled={busy} onClick={onGuests}><span>Покликати гостей<br /><span className="text-sm font-semibold">Хто в барі, той і відгукнеться. Перемога приносить гривні</span></span></button>
        <button className="btn btn-ghost !justify-start !py-2 text-left" disabled={busy} onClick={onLink}><span>Посилання для друга<br /><span className="text-sm font-semibold">Друг відкриє його й сяде проти вас</span></span></button>
      </div>
      <div className="mt-4"><Leaders game={game} wins /></div>
    </Modal>
  );
}

/** The menu of a games machine: every game in the bar, alone for records or against somebody. */
export function GamePicker({ onSolo, onTable, onClose }: { onSolo: (g: SoloGame) => void; onTable: (g: TableKind) => void; onClose: () => void }) {
  const solo = Object.keys(SOLO) as SoloGame[], table = Object.keys(MATCHES) as TableKind[];
  return (
    <Modal title="Яку гру обрати?" onClose={onClose}>
      <h3 className="mb-2 font-black">Самому, за рекорд</h3>
      <div className="grid gap-2">{solo.map((g) => <button key={g} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => onSolo(g)}><span>{SOLO[g].title}<br /><span className="text-sm font-semibold">Таблиця рекордів і приз за {SOLO[g].goal.toLocaleString('uk-UA')}</span></span></button>)}</div>
      <h3 className="mb-2 mt-4 font-black">З суперником: комп’ютер, гість чи друг</h3>
      <div className="grid gap-2">{table.map((g) => <button key={g} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => onTable(g)}><span>{MATCHES[g].title}<br /><span className="text-sm font-semibold">{MATCHES[g].help}</span></span></button>)}</div>
    </Modal>
  );
}

/** The result of a game against the computer; null while it goes on. */
export const verdict = (game: 'ttt' | 'four', cells: readonly Cell[], discs: readonly Disc[]): 'won' | 'lost' | 'draw' | null => {
  if (game === 'ttt') { const w = winner(cells); return w === 'X' ? 'won' : w === 'O' ? 'lost' : w; }
  const w = fourWinner(discs);
  return w === 1 ? 'won' : w === 2 ? 'lost' : w === 3 ? 'draw' : null;
};

/** A game at the table against the computer. It is played in the browser and pays nothing: prizes are only for games between people. */
export function VsComputer({ game, onClose }: { game: TableKind; onClose: () => void }) {
  const [level, setLevel] = useState<Level | null>(null);
  if (game === 'ttt' || game === 'four') return <BoardVs game={game} onClose={onClose} />;
  if (level === null) return (
    <GameScreen title={`${MATCHES[game].title}: з комп’ютером`} onClose={onClose}>
      <div className="game-over"><div className="panel">
        <h3 className="text-xl font-black">Який суперник?</h3>
        <p className="my-2 text-sm font-semibold">{MATCHES[game].help}. Гра з комп’ютером без призу.</p>
        <div className="grid gap-2">{LEVELS.map(([l, name, note]) => <button key={l} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => setLevel(l)}><span>{name}<br /><span className="text-sm font-semibold">{note}</span></span></button>)}</div>
      </div></div>
    </GameScreen>
  );
  return game === 'pool' ? <PoolVs level={level} onClose={onClose} /> : <HockeyVs level={level} onClose={onClose} />;
}

const Result = ({ won, onAgain, onClose, lost = 'Цього разу виграв комп’ютер' }: { won: boolean | null; onAgain: () => void; onClose: () => void; lost?: string }) => (
  <div className="game-over late"><div className="panel">
    <h3 className="text-2xl font-black" role="status">{won === null ? 'Нічия' : won ? 'Перемога!' : lost}</h3>
    <p className="my-2 font-bold">Гра з комп’ютером без призу</p>
    <button className="btn btn-primary mb-2 w-full" autoFocus onClick={onAgain}>Ще раз</button>
    <button className="btn btn-ghost w-full" onClick={onClose}>Вийти</button>
  </div></div>
);

/** Eight-ball against the computer: you are the first player. The computer thinks a moment, then plays on the same table with the same rules. */
function PoolVs({ level, onClose }: { level: Level; onClose: () => void }) {
  const [t, setT] = useState<{ state: PoolState; film: { n: number; shot: Shot; before: PoolState } | null }>(() => ({ state: rack(), film: null })), [rolling, setRolling] = useState(false);
  const play = (shot: Shot, from: PoolState) => { const r = shoot(from, shot); if (!r) return; setRolling(true); setT((o) => ({ state: r.state, film: { n: (o.film?.n ?? 0) + 1, shot, before: from } })); };
  const my = t.state.turn === 0 && t.state.winner === null && !rolling;
  useEffect(() => {
    if (rolling || t.state.turn !== 1 || t.state.winner !== null) return;
    const id = setTimeout(() => play(pcShot(t.state, level), t.state), 800);
    return () => clearTimeout(id);
  }, [rolling, t.state, level]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = t.state.winner !== null && !rolling;
  return (
    <GameScreen title="Більярд: з комп’ютером" onClose={onClose}>
      <Pool key="pc" state={t.state} mine={my} film={t.film} onShot={(sh) => play(sh, t.state)} onRest={() => setRolling(false)} />
      {!over && <p className="game-note" role="status">{rolling ? '' : `${t.state.note ? `${t.state.note}. ` : ''}${my ? (t.state.hand ? 'Ваш хід: биток можна пересунути' : 'Ваш хід') : 'Комп’ютер цілиться…'}`}</p>}
      {over && <Result won={t.state.winner === 0} onAgain={() => { setT({ state: rack(), film: null }); setRolling(false); }} onClose={onClose} />}
    </GameScreen>
  );
}

/** Air hockey against the computer: first to seven. */
function HockeyVs({ level, onClose }: { level: Level; onClose: () => void }) {
  const [score, setScore] = useState<[number, number]>([0, 0]), [end, setEnd] = useState<0 | 1 | null>(null), [round, setRound] = useState(0);
  return (
    <GameScreen title="Аерохокей: з комп’ютером" top={<div className="versus"><span><b>Ви</b><i>{score[0]}</i></span><span><b>Комп’ютер</b><i>{score[1]}</i></span></div>} onClose={onClose}>
      <div className="game-table"><Hockey key={round} level={level} onScore={setScore} onEnd={setEnd} /></div>
      {end !== null && <Result won={end === 0} onAgain={() => { setScore([0, 0]); setEnd(null); setRound((r) => r + 1); }} onClose={onClose} />}
    </GameScreen>
  );
}

function BoardVs({ game, onClose }: { game: 'ttt' | 'four'; onClose: () => void }) {
  const [cells, setCells] = useState<Cell[]>(() => Array(9).fill(null)), [discs, setDiscs] = useState<Disc[]>(emptyFour), [mine, setMine] = useState(true);
  const end = verdict(game, cells, discs);
  useEffect(() => {
    if (mine || end) return;
    const t = setTimeout(() => {
      if (game === 'ttt') { const i = npcMove(cells); if (i >= 0) setCells((c) => c.map((v, k) => (k === i ? 'O' : v))); } else { const col = fourMove(discs), n = col >= 0 ? drop(discs, col, 2) : null; if (n) setDiscs(n); }
      setMine(true);
    }, 550);
    return () => clearTimeout(t);
  }, [mine, end, game, cells, discs]);
  const move = (at: number) => {
    if (!mine || end) return;
    if (game === 'ttt') { if (cells[at]) return; setCells(cells.map((v, k) => (k === at ? 'X' : v))); } else { const n = at >= 0 && at < COLS ? drop(discs, at, 1) : null; if (!n) return; setDiscs(n); }
    setMine(false);
  };
  const again = () => { setCells(Array(9).fill(null)); setDiscs(emptyFour()); setMine(true); };
  return (
    <GameScreen title={`${MATCHES[game].title}: з комп’ютером`} onClose={onClose}>
      <div className="game-table">{game === 'ttt' ? <TicTacToe cells={cells} mine={mine && !end} onMove={move} /> : <Four discs={discs} mine={mine && !end} onMove={move} />}</div>
      {!end && <p className="game-note" role="status">{mine ? 'Ваш хід' : 'Комп’ютер думає…'}</p>}
      {end && <div className="game-over late"><div className="panel">
        <h3 className="text-2xl font-black" role="status">{end === 'won' ? 'Перемога!' : end === 'lost' ? 'Цього разу виграв комп’ютер' : 'Нічия'}</h3>
        <p className="my-2 font-bold">Гра з комп’ютером без призу</p>
        <button className="btn btn-primary mb-2 w-full" autoFocus onClick={again}>Ще раз</button>
        <button className="btn btn-ghost w-full" onClick={onClose}>Вийти</button>
      </div></div>}
    </GameScreen>
  );
}
