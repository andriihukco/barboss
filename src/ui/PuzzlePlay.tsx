import { useEffect, useState, useSyncExternalStore } from 'react';
import { REWARDS } from '../game/content';
import { PUZZLES, puzzleOpts, type PuzzleGame } from '../game/puzzles';
import { puzzle, type PuzzleState } from '../net/puzzle';
import Company from './Company';
import { GameScreen, Leaders } from './GameScreen';
import { outcome } from './sound';
import './games.css';
import './party.css';

interface Actions { onStart: (opts: Record<string, string>) => void; onMove: (m: object) => void; onClose: () => void; onMenu?: () => void }

/** A puzzle solved alone: settings and records first, then the board, then the result over it. */
export function PuzzlePlay({ game, state: s, onStart, onMove, onClose, onMenu }: { game: PuzzleGame; state: PuzzleState } & Actions) {
  const info = PUZZLES[game], [opts, setOpts] = useState(() => puzzleOpts(game, null)), [look, setLook] = useState(false);
  const running = s.game === game && !!s.view, end = running ? s.end : null;
  // A finished board can be looked at before the result covers it again.
  useEffect(() => { setLook(false); }, [end]);
  const panel = !running || (!!end && !look);
  return (
    <GameScreen title={info.title} voice={[]} onClose={onClose}>
      <div className="party" data-phase="play">
        {running && <Company v={s.view!} seat={0} names={[]} sending={s.sending} onMove={onMove} />}
        {running && end && look && <button className="btn btn-primary w-full" onClick={() => setLook(false)}>До результату</button>}
      </div>
      <aside className="game-side panel"><Leaders game={game} fresh={end ? end.score + 1 : 0} /></aside>
      {panel && <div className="game-over"><div className="panel">
        <h2 className="text-2xl font-black">{end ? (end.win ? 'Є перемога' : end.score ? 'Гру завершено' : 'Цього разу ні') : info.title}</h2>
        <p className="my-3 font-semibold" role="status">{s.lost ? 'Немає зв’язку. Спробуйте ще раз'
          : end ? [s.view?.say, end.score > 1 ? `Очки: ${end.score.toLocaleString('uk-UA')}` : '', end.prize ? `Приз +${end.prize} ₴` : '', end.saved ? '' : 'Результат не збережено'].filter(Boolean).join('. ')
            : `${info.help}. Приз ${REWARDS.puzzle} ₴ за: ${info.goal}.`}</p>
        <div className="party-settings mb-3 text-left" style={{ color: 'var(--color-wood)' }}>{info.settings.map((o) => (
          <fieldset key={o.id} className="setting"><legend>{o.title}</legend><div role="radiogroup" aria-label={o.title}>{o.values.map(([v, label]) => <button key={v} type="button" role="radio" aria-checked={v === opts[o.id]} onClick={() => setOpts({ ...opts, [o.id]: v })}>{label}</button>)}</div></fieldset>))}</div>
        <button className="btn btn-primary mb-2 w-full" autoFocus disabled={s.sending} onClick={() => onStart(opts)}>{s.sending ? 'Готуємо' : end ? 'Ще раз' : 'Грати'}</button>
        {end && <button className="btn btn-ghost mb-2 w-full" onClick={() => setLook(true)}>Подивитися поле</button>}
        {onMenu && <button className="btn btn-ghost mb-4 w-full" onClick={onMenu}>Обрати іншу гру</button>}
        <div className="min-[1000px]:hidden"><Leaders game={game} fresh={end ? end.score + 1 : 0} /></div>
      </div></div>}
    </GameScreen>
  );
}

/** The puzzle on this player's screen, as the server keeps it. */
export default function PuzzleScreen({ game, onPrize, onClose, onMenu }: { game: PuzzleGame; onPrize: (sum: number) => void; onClose: () => void; onMenu?: () => void }) {
  const state = useSyncExternalStore(puzzle.subscribe, puzzle.get);
  useEffect(() => () => puzzle.stop(), [game]);
  const end = state.end;
  useEffect(() => {
    if (!end) return;
    outcome(end.win ? 'won' : end.score ? 'draw' : 'lost');
    if (end.prize) onPrize(end.prize);
  }, [end]); // eslint-disable-line react-hooks/exhaustive-deps
  return <PuzzlePlay game={game} state={state} onStart={(o) => puzzle.start(game, o)} onMove={(m) => puzzle.move(m)} onClose={onClose} onMenu={onMenu} />;
}
