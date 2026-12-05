import { useEffect, useState } from 'react';
import { COLS, drop, emptyFour, fourMove, fourWinner, type Disc } from '../game/boards';
import { MATCHES } from '../game/games';
import { npcMove, winner, type Cell } from '../game/logic';
import { Four, TicTacToe } from './Boards';
import { GameScreen } from './GameScreen';
import { Modal } from './Modals';

export type TableKind = 'ttt' | 'four';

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
    </Modal>
  );
}

/** The result of a game against the computer; null while it goes on. */
export const verdict = (game: TableKind, cells: readonly Cell[], discs: readonly Disc[]): 'won' | 'lost' | 'draw' | null => {
  if (game === 'ttt') { const w = winner(cells); return w === 'X' ? 'won' : w === 'O' ? 'lost' : w; }
  const w = fourWinner(discs);
  return w === 1 ? 'won' : w === 2 ? 'lost' : w === 3 ? 'draw' : null;
};

/** A game at the table against the computer. It is played in the browser and pays nothing: prizes are only for games between people. */
export function VsComputer({ game, onClose }: { game: TableKind; onClose: () => void }) {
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
