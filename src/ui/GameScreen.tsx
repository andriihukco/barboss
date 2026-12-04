import { useEffect, useState, type ReactNode } from 'react';
import type { MatchGame, SoloGame } from '../game/games';
import { rpc } from '../net/api';
import './games.css';

/** The whole screen for one game: a way back, the score, and the table. */
export function GameScreen({ title, top, right, onClose, children }: { title: string; top?: ReactNode; right?: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  return (
    <section className="game" role="dialog" aria-label={title}>
      <header className="game-top">
        <button className="hud-key" aria-label="Вийти з гри" onClick={onClose}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        {top ?? <h2 className="truncate text-center text-xl font-black">{title}</h2>}
        <div className="flex min-w-[46px] justify-end">{right}</div>
      </header>
      <div className="game-body">{children}</div>
    </section>
  );
}

interface Row { nick: string; best: number; me: boolean; place: number }
/** The best players of one game. `fresh` changes when there is a new result to show. */
export function Leaders({ game, fresh = 0, wins }: { game: MatchGame | SoloGame; fresh?: number; wins?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; void rpc<Row[]>('leaderboard', { game }).then((r) => { if (on) { setRows(r); setFailed(false); } }, () => on && setFailed(true)); return () => { on = false; }; }, [game, fresh]);
  return (
    <div>
      <h3 className="mb-2 text-left font-black">{wins ? 'Найбільше перемог' : 'Рекорди'}</h3>
      {failed ? <p className="text-left text-sm">Таблиця не завантажилася</p> : !rows ? <p className="text-left text-sm">Завантажуємо…</p> : !rows.length ? <p className="text-left text-sm">Ще нікого. Будьте першими!</p>
        : <ol className="leaders">{rows.map((r) => <li key={r.place} data-me={r.me}><span>{r.place}</span><b>{r.nick}</b><span>{r.best.toLocaleString('uk-UA')}</span></li>)}</ol>}
    </div>
  );
}
