import { lazy, Suspense, useContext, useEffect, useState } from 'react';
import { COLS, drop, emptyFour, fourMove, fourWinner, type Disc } from '../game/boards';
import { isBoard, MATCHES, settingsOf, type MatchGame, type SoloGame } from '../game/games';
import type { PartyGame } from '../game/party';
import type { PuzzleGame } from '../game/puzzles';
import { npcMove, winner, type Cell } from '../game/logic';
import { pcShot, rack, shoot, type PoolState, type Shot } from '../game/pool';
import { Four, TicTacToe } from './Boards';
import { GameEnd, GameScreen, Leaders } from './GameScreen';
import { GameSettings } from './GameSettings';
import { Hockey } from './Hockey';
import { LaunchFrame, Launcher } from './Launcher';
import { Pool } from './Pool';
import { GameContext } from './gameLink';
import { ballGroup } from './Match';
import { Seat, Seats, type SeatInfo } from './Seat';
import { LocalEnd, LocalSeats } from './Local';
import { canHotseat } from '../game/hotseat';
import { match, type Player } from '../net/match';

const BoardVsComputer = lazy(() => import('./BoardPlay').then((m) => ({ default: m.BoardVsComputer })));
const BoardLocal = lazy(() => import('./BoardPlay').then((m) => ({ default: m.BoardLocal })));

export type TableKind = MatchGame;
type Level = 0 | 1 | 2;
const LEVELS: [Level, string, string][] = [[0, 'Легко', 'Для розминки'], [1, 'Звичайно', 'Чесна гра'], [2, 'Важко', 'Комп’ютер майже не схибить']];

const TONES = { pc: ['#6b5a4a', '#4a3d31'], guests: ['#b3123d', '#7d0b2a'], link: ['#2f5f86', '#1f4262'] } as const;
function Mode({ tone, title, note, disabled, onGo, focus }: { tone: keyof typeof TONES; title: string; note: string; disabled?: boolean; onGo: () => void; focus?: boolean }) {
  return <button className="mode" autoFocus={focus} disabled={disabled} style={{ '--a': TONES[tone][0], '--b': TONES[tone][1] } as React.CSSProperties} onClick={onGo}><b>{title}</b><span>{note}</span></button>;
}

/** The choices of a game, made before anybody is called. */
function Settings({ game }: { game: TableKind }) {
  const [opts, setOpts] = useState(() => settingsOf(game, match.wanted(game)));
  const pick = (id: string, v: string) => setOpts((o) => { const next = { ...o, [id]: v }; match.choose(game, next); return next; });
  return <GameSettings tone="dark" settings={MATCHES[game].settings ?? []} value={opts} onChange={pick} />;
}

/** What to do at a table game: call guests from the hall, send a link to a friend, or play the computer. */
export function TableGame({ game, busy, note, onComputer, onGuests, onLink, onClose }: { game: TableKind; busy?: boolean; note?: string; onComputer: () => void; onGuests: () => void; onLink: () => void; onClose: () => void }) {
  const info = MATCHES[game];
  return (
    <LaunchFrame title={info.title} kicker="2 ГРАВЦІ" onClose={onClose} fit>
      <div className="modes">
        <div className="modes-list">
          <p className="launch-sub">{info.help}. Як будемо грати?</p>
          {note && <p className="launch-note" role="alert">{note}</p>}
          <Settings key={game} game={game} />
          <Mode tone="guests" focus title="Покликати гравців" note={"Оберіть, кого запросити, або покличте всіх"} disabled={busy} onGo={onGuests} />
          <Mode tone="link" title="Посилання для друга" note="Друг відкриє його й сяде проти вас" disabled={busy} onGo={onLink} />
          {game === 'dice' ? <Mode tone="pc" title="Проти бару" note="Ставка 10, 25 або 50 ₴. Більша сума забирає ставку" disabled={busy} onGo={onComputer} />
            : canHotseat(game) ? <Mode tone="pc" title="На цьому пристрої" note="Удвох за одним екраном або проти комп’ютера. Без призу" disabled={busy} onGo={onComputer} />
              : <Mode tone="pc" title="З комп’ютером" note="Можна потренуватися" disabled={busy} onGo={onComputer} />}
        </div>
        <div className="modes-info"><div className="panel modes-board"><Leaders game={game} wins /></div></div>
      </div>
    </LaunchFrame>
  );
}

const MAX_INVITES = 10;
/** Who to call to a game for two: everyone online in the bar, this hall first. Tick one or several (the first to say yes plays), or call everyone. */
export function PlayerPicker({ game, people, onInvite, onAll, onRetry, onLink, onBack }: { game: TableKind; /** null while the list is on its way. */ people: Player[] | null; onInvite: (to: Player[]) => void; onAll: () => void; onRetry: () => void; onLink: () => void; onBack: () => void }) {
  const [picked, setPicked] = useState<string[]>([]), [late, setLate] = useState(false), free = people?.filter((p) => !p.busy) ?? [];
  // No answer in five seconds: the connection is probably gone.
  useEffect(() => { setLate(false); if (people) return; const t = setTimeout(() => setLate(true), 5000); return () => clearTimeout(t); }, [people]);
  const flip = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < MAX_INVITES ? [...l, id] : l));
  const chosen = people?.filter((p) => picked.includes(p.id)) ?? [];
  return (
    <LaunchFrame title="Покликати гравців" kicker={MATCHES[game].title.toUpperCase()} back="Назад" onClose={onBack} fit
      foot={<button className="btn btn-primary w-full" disabled={!chosen.length} onClick={() => onInvite(chosen)}>{chosen.length ? `Запросити (${chosen.length})` : 'Оберіть, кого запросити'}</button>}>
      <p className="launch-sub">Можна обрати до {MAX_INVITES} людей: грає той, хто першим погодиться.</p>
      <button className="btn btn-ghost w-full !text-wood" disabled={!people || !free.length} onClick={onAll}>Покликати всіх у барі</button>
      <div className="pick-people" aria-busy={!people}>
        {!people ? (late
          ? <div role="alert" className="pick-empty"><p className="mb-2">Список не завантажився</p><button className="btn btn-ghost !text-wood" onClick={onRetry}>Спробувати ще раз</button></div>
          : <p className="pick-empty">Дивимося, хто в барі…</p>)
          : !people.length ? <div className="pick-empty"><p className="mb-2">Зараз у барі більше нікого</p><button className="btn btn-ghost !text-wood" onClick={onLink}>Надіслати посилання другові</button></div>
          : <ul aria-label="Хто в барі">{people.map((p) => {
            const on = picked.includes(p.id);
            return <li key={p.id}><button className="btn btn-ghost min-h-12 w-full !justify-between !py-2 text-left !text-wood aria-pressed:!text-white" aria-pressed={on} disabled={p.busy} onClick={() => flip(p.id)}>
              <span className="min-w-0 truncate">{p.name}<span className="ml-2 text-sm font-semibold opacity-75">{p.busy ? 'у грі' : p.here ? 'поруч' : 'в іншому залі'}</span></span>
              <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-md border-2 border-wood/40 ${on ? 'bg-cherry text-white' : ''}`}>{on && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}</span>
            </button></li>;
          })}</ul>}
      </div>
    </LaunchFrame>
  );
}

/** The start screen of the games: every game in the bar at a games machine, the table games at a bar table. */
export function GamePicker(props: { onSolo: (g: SoloGame) => void; onTable: (g: TableKind) => void; onParty?: (g: PartyGame) => void; onPuzzle?: (g: PuzzleGame) => void; onClose: () => void; at?: 'machine' | 'table'; first?: SoloGame }) { return <Launcher {...props} />; }

/** The result of a game against the computer; null while it goes on. */
export const verdict = (game: 'ttt' | 'four', cells: readonly Cell[], discs: readonly Disc[]): 'won' | 'lost' | 'draw' | null => {
  if (game === 'ttt') { const w = winner(cells); return w === 'X' ? 'won' : w === 'O' ? 'lost' : w; }
  const w = fourWinner(discs);
  return w === 1 ? 'won' : w === 2 ? 'lost' : w === 3 ? 'draw' : null;
};

/** A game at the table against the computer. It is played in the browser and pays nothing: prizes are only for games between people. */
export function VsComputer({ game, onClose }: { game: TableKind; onClose: () => void }) {
  const [level, setLevel] = useState<Level | null>(null), [who, setWho] = useState<'pc' | 'friend' | null>(canHotseat(game) ? null : 'pc');
  if (who === null) return (
    <GameScreen title={MATCHES[game].title} game={game} voice={[]} onClose={onClose}>
      <div className="game-over"><div className="panel">
        <h3 className="text-xl font-black">З ким грати?</h3>
        <p className="my-2 text-sm font-semibold">{MATCHES[game].help}. Без призу й рекордів.</p>
        <div className="grid gap-2">
          <button className="btn btn-primary !justify-start !py-2 text-left" autoFocus onClick={() => setWho('friend')}><span>Удвох на одному пристрої<br /><span className="text-sm font-semibold">Ходите по черзі, передаючи екран</span></span></button>
          <button className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => setWho('pc')}><span>Проти комп’ютера<br /><span className="text-sm font-semibold">Три рівні складності</span></span></button>
        </div>
      </div></div>
    </GameScreen>
  );
  if (who === 'friend') return isBoard(game) ? <Suspense fallback={null}><BoardLocal game={game} opts={match.wanted(game)} onClose={onClose} /></Suspense> : <LocalTable game={game as 'ttt' | 'four'} onClose={onClose} />;
  if (isBoard(game)) return <Suspense fallback={null}><BoardVsComputer game={game} opts={match.wanted(game)} onClose={onClose} /></Suspense>;
  if (game === 'ttt' || game === 'four') return <BoardVs game={game} onClose={onClose} />;
  if (level === null) return (
    <GameScreen title={`${MATCHES[game].title}: з комп’ютером`} game={game} voice={[]} onClose={onClose}>
      <div className="game-over"><div className="panel">
        <h3 className="text-xl font-black">Який суперник?</h3>
        <p className="my-2 text-sm font-semibold">{MATCHES[game].help}. Гра з комп’ютером.</p>
        <div className="grid gap-2">{LEVELS.map(([l, name, note]) => <button key={l} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => setLevel(l)}><span>{name}<br /><span className="text-sm font-semibold">{note}</span></span></button>)}</div>
      </div></div>
    </GameScreen>
  );
  return game === 'pool' ? <PoolVs level={level} onClose={onClose} /> : <HockeyVs level={level} onClose={onClose} />;
}

/** The player against the computer: the same two cards as in a game between people. */
function Versus({ me, pc }: { me: Omit<SeatInfo, 'name' | 'role'>; pc: Omit<SeatInfo, 'name' | 'role'> }) {
  const own = useContext(GameContext)?.me;
  return <Seats><Seat {...me} role="me" name={own?.name || 'Ви'} look={own?.look} /><Seat {...pc} role="computer" name="Комп’ютер" /></Seats>;
}

const Result = ({ won, onAgain, onClose }: { won: boolean | null; onAgain: () => void; onClose: () => void }) => (
  <GameEnd outcome={won === null ? 'draw' : won ? 'won' : 'lost'} note="Гра з комп’ютером">
    <button className="btn btn-primary mb-2 w-full" autoFocus onClick={onAgain}>Ще раз</button>
    <button className="btn btn-ghost w-full" onClick={onClose}>Вийти</button>
  </GameEnd>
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
    <GameScreen title="Більярд: з комп’ютером" game="pool" voice={[]} onClose={onClose} seats={<Versus me={{ note: ballGroup(t.state, 0), turn: !over && t.state.turn === 0 }} pc={{ note: ballGroup(t.state, 1), turn: !over && t.state.turn === 1 }} />}>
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
    <GameScreen title="Аерохокей: з комп’ютером" game="hockey" voice={[]} onClose={onClose} seats={<Versus me={{ score: score[0] }} pc={{ score: score[1] }} />}>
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
    <GameScreen title={`${MATCHES[game].title}: з комп’ютером`} game={game} voice={[]} onClose={onClose} seats={<Versus me={{ turn: !end && mine }} pc={{ turn: !end && !mine }} />}>
      <div className="game-table">{game === 'ttt' ? <TicTacToe cells={cells} mine={mine && !end} onMove={move} /> : <Four discs={discs} mine={mine && !end} onMove={move} />}</div>
      {!end && <p className="sr-only" role="status">{mine ? 'Ваш хід' : 'Комп’ютер думає…'}</p>}
      {end && <Result won={end === 'draw' ? null : end === 'won'} onAgain={again} onClose={onClose} />}
    </GameScreen>
  );
}

/** Noughts and crosses or four in a row for two on one device: the first player has crosses (or the first colour), then they take turns. */
function LocalTable({ game, onClose }: { game: 'ttt' | 'four'; onClose: () => void }) {
  const [cells, setCells] = useState<Cell[]>(() => Array(9).fill(null)), [discs, setDiscs] = useState<Disc[]>(emptyFour), [turn, setTurn] = useState<0 | 1>(0);
  const end = verdict(game, cells, discs), winnerSeat: 0 | 1 | 'draw' | null = end === null ? null : end === 'draw' ? 'draw' : end === 'won' ? 0 : 1;
  const move = (at: number) => {
    if (end) return;
    if (game === 'ttt') { if (cells[at]) return; setCells(cells.map((v, k) => (k === at ? (turn === 0 ? 'X' : 'O') : v))); } else { const n = at >= 0 && at < COLS ? drop(discs, at, turn === 0 ? 1 : 2) : null; if (!n) return; setDiscs(n); }
    setTurn((turn === 0 ? 1 : 0));
  };
  const again = () => { setCells(Array(9).fill(null)); setDiscs(emptyFour()); setTurn(0); };
  return (
    <GameScreen title={`${MATCHES[game].title}: удвох`} game={game} voice={[]} onClose={onClose} seats={<LocalSeats turn={end ? null : turn} />}>
      <div className="game-table">{game === 'ttt' ? <TicTacToe cells={cells} mine={!end} onMove={move} /> : <Four discs={discs} mine={!end} onMove={move} />}</div>
      {!end && <p className="sr-only" role="status">Хід: {turn === 0 ? 'Гравець 1' : 'Гравець 2'}</p>}
      {winnerSeat !== null && <LocalEnd winner={winnerSeat} onAgain={again} onClose={onClose} />}
    </GameScreen>
  );
}
