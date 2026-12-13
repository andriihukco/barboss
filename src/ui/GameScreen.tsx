import { lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { MatchGame, SoloGame } from '../game/games';
import type { PuzzleGame } from '../game/puzzles';
import { rpc } from '../net/api';
import { outcome } from './sound';
import { GameContext, type VoicePerson } from './gameLink';
import { GameVoice } from './GameVoice';
import { LeaveConfirm } from './GameHelp';
import { useFocusScope } from './useDialog';
import './games.css';

const HowToLoader = lazy(() => import('./HowToLoader'));

/**
 * The whole screen for one game: the way out always top left, the title or score, the players, and the table.
 * `voice` makes it a game screen with the voice keys (the real people in it, or none); the bank, the sink and the room leave it out.
 */
export function GameScreen({ title, top, right, voice, seats, game, leaveNote, onPause, onClose, children }: { title: string; top?: ReactNode; right?: ReactNode; voice?: VoicePerson[]; seats?: ReactNode; /** The game's id: the screen then has a «Як грати» key. */ game?: string; /** Set while leaving costs the game (a match in play): the way out asks first, and this says what it costs. */ leaveNote?: string; /** A game that can stand still (not one played against people) hears when the help opens and closes. */ onPause?: (on: boolean) => void; onClose: () => void; children: ReactNode }) {
  const covered = useContext(GameContext)?.covered, root = useRef<HTMLElement>(null), [panel, setPanel] = useState<'help' | 'leave' | null>(null);
  useFocusScope(root);
  const show = (p: 'help' | 'leave') => { setPanel(p); if (p === 'help') onPause?.(true); };
  const hide = () => { if (panel === 'help') onPause?.(false); setPanel(null); };
  const out = () => (leaveNote ? show('leave') : onClose());
  // Escape closes what lies on top first, and only then asks to leave.
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || covered) return; if (panel) hide(); else out(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  return (
    <section ref={root} className="game" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
      <header className="game-top">
        <button className="hud-key" aria-label="Вийти" onClick={out}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
        {top ?? <h2 className="game-title">{title}</h2>}
        <div className="game-tools">{right}{game && <button className="hud-key" aria-label="Як грати" aria-haspopup="dialog" onClick={() => show('help')}><b aria-hidden>?</b></button>}{voice && <GameVoice people={voice} />}</div>
      </header>
      <div className="game-main">
        {seats}
        <div className="game-body">{children}</div>
      </div>
      {panel === 'help' && game && <Suspense fallback={null}><HowToLoader game={game} title={title} paused={!!onPause} onClose={hide} /></Suspense>}
      {panel === 'leave' && leaveNote && <LeaveConfirm note={leaveNote} onStay={hide} onLeave={onClose} />}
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
