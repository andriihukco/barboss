import { useContext, useEffect, useState, type ReactNode } from 'react';
import type { MatchGame, SoloGame } from '../game/games';
import type { PuzzleGame } from '../game/puzzles';
import { rpc } from '../net/api';
import { outcome } from './sound';
import { GameContext, type VoicePerson } from './gameLink';
import { GameVoice } from './GameVoice';
import './games.css';

/**
 * The whole screen for one game: the way out always top left, the title or score, the players, and the table.
 * `voice` makes it a game screen with the voice keys (the real people in it, or none); the bank, the sink and the room leave it out.
 */
export function GameScreen({ title, top, right, voice, seats, onClose, children }: { title: string; top?: ReactNode; right?: ReactNode; voice?: VoicePerson[]; seats?: ReactNode; onClose: () => void; children: ReactNode }) {
  const covered = useContext(GameContext)?.covered;
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && !covered && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose, covered]);
  return (
    <section className="game" role="dialog" aria-label={title}>
      <header className="game-top">
        <button className="hud-key" aria-label="Вийти" onClick={onClose}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        {top ?? <h2 className="game-title">{title}</h2>}
        <div className="game-tools">{right}{voice && <GameVoice people={voice} />}</div>
      </header>
      <div className="game-main">
        {seats}
        <div className="game-body">{children}</div>
      </div>
    </section>
  );
}

export type Outcome = 'won' | 'lost' | 'draw' | 'stopped';
const HEAD: Record<Outcome, string> = { won: 'Перемога', lost: 'Програш', draw: 'Нічия', stopped: 'Гру перервано' };
/** The same end of every game: the result first, one line on why or what it paid, then the buttons. It sounds once when it appears. */
export function GameEnd({ outcome: o, note, children }: { outcome: Outcome; note?: string; children: ReactNode }) {
  useEffect(() => { if (o !== 'stopped') outcome(o); }, [o]);
  return (
    <div className="game-over late"><div className="panel">
      <h3 className="text-2xl font-black" role="status" data-outcome={o}>{HEAD[o]}</h3>
      {note && <p className="my-2 font-bold">{note}</p>}
      {children}
    </div></div>
  );
}

interface Row { nick: string; best: number; me: boolean; place: number }
/** The best players of one game. `fresh` changes when there is a new result to show. */
export function Leaders({ game, fresh = 0, wins }: { game: MatchGame | SoloGame | PuzzleGame; fresh?: number; wins?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; void rpc<Row[]>('leaderboard', { game }).then((r) => { if (on) { setRows(r); setFailed(false); } }, () => on && setFailed(true)); return () => { on = false; }; }, [game, fresh]);
  return (
    <div>
      <h3 className="mb-2 text-left font-black">{wins ? 'Найбільше перемог' : 'Рекорди'}</h3>
      {failed ? <p className="text-left text-sm">Таблиця не завантажилася</p> : !rows ? <p className="text-left text-sm">Завантажуємо…</p> : !rows.length ? <p className="text-left text-sm">Ще нікого. Станьте першим</p>
        : <ol className="leaders">{rows.map((r) => <li key={r.place} data-me={r.me}><span>{r.place}</span><b>{r.nick}</b><span>{r.best.toLocaleString('uk-UA')}</span></li>)}</ol>}
    </div>
  );
}
