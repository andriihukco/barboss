import { useEffect, useState } from 'react';
import { COLS, drop, emptyFour, fourMove, fourWinner, type Disc } from '../game/boards';
import { MATCHES, type MatchGame, type SoloGame } from '../game/games';
import type { PartyGame } from '../game/party';
import { npcMove, winner, type Cell } from '../game/logic';
import { pcShot, rack, shoot, type PoolState, type Shot } from '../game/pool';
import { Four, TicTacToe } from './Boards';
import { GameEnd, GameScreen, Leaders } from './GameScreen';
import { Hockey } from './Hockey';
import { Launcher } from './Launcher';
import { Modal } from './Modals';
import { Pool } from './Pool';
import type { Player } from '../net/match';

export type TableKind = MatchGame;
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
        <button className="btn btn-ghost !justify-start !py-2 text-left" disabled={busy} onClick={onComputer}>{game === 'dice' ? <span>Проти бару<br /><span className="text-sm font-semibold">Ставка 10, 25 або 50 ₴. Більша сума забирає ставку</span></span> : <span>З комп’ютером<br /><span className="text-sm font-semibold">Без призу: можна потренуватися</span></span>}</button>
        <button className="btn btn-ghost !justify-start !py-2 text-left" disabled={busy} onClick={onGuests}><span>Покликати гравців<br /><span className="text-sm font-semibold">Оберіть, кого запросити, або покличте всіх. Перемога приносить гривні</span></span></button>
        <button className="btn btn-ghost !justify-start !py-2 text-left" disabled={busy} onClick={onLink}><span>Посилання для друга<br /><span className="text-sm font-semibold">Друг відкриє його й сяде проти вас</span></span></button>
      </div>
      <div className="mt-4"><Leaders game={game} wins /></div>
    </Modal>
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
    <Modal title="Покликати гравців" onClose={onBack}>
      <p className="text-sm text-wood/80">{MATCHES[game].title}. Можна обрати до {MAX_INVITES} людей: грає той, хто першим погодиться.</p>
      <button className="btn btn-ghost mt-3 w-full" disabled={!people || !free.length} onClick={onAll}>Покликати всіх у барі</button>
      <div className="mt-3 max-h-[42dvh] overflow-y-auto" aria-busy={!people}>
        {!people ? (late
          ? <div role="alert" className="py-4 text-center"><p className="mb-2 font-bold">Список не завантажився</p><button className="btn btn-ghost" onClick={onRetry}>Спробувати ще раз</button></div>
          : <p className="py-4 text-center font-bold">Дивимося, хто в барі…</p>)
          : !people.length ? <div className="py-4 text-center"><p className="mb-2 font-bold">Зараз у барі більше нікого</p><button className="btn btn-ghost" onClick={onLink}>Надіслати посилання другові</button></div>
          : <ul className="grid gap-1.5" aria-label="Хто в барі">{people.map((p) => {
            const on = picked.includes(p.id);
            return <li key={p.id}><button className="btn btn-ghost min-h-11 w-full !justify-between !py-2 text-left" aria-pressed={on} disabled={p.busy} onClick={() => flip(p.id)}>
              <span className="min-w-0 truncate">{p.name}<span className="ml-2 text-sm font-semibold opacity-75">{p.busy ? 'у грі' : p.here ? 'поруч' : 'в іншому залі'}</span></span>
              <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-md border-2 border-wood/40 ${on ? 'bg-cherry text-white' : ''}`}>{on && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}</span>
            </button></li>;
          })}</ul>}
      </div>
      <button className="btn btn-primary mt-3 w-full" disabled={!chosen.length} onClick={() => onInvite(chosen)}>{chosen.length ? `Запросити (${chosen.length})` : 'Оберіть, кого запросити'}</button>
    </Modal>
  );
}

/** The start screen of the games: every game in the bar at a games machine, the table games at a bar table. */
export function GamePicker(props: { onSolo: (g: SoloGame) => void; onTable: (g: TableKind) => void; onParty?: (g: PartyGame) => void; onClose: () => void; at?: 'machine' | 'table' }) { return <Launcher {...props} />; }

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

const Result = ({ won, onAgain, onClose }: { won: boolean | null; onAgain: () => void; onClose: () => void }) => (
  <GameEnd outcome={won === null ? 'draw' : won ? 'won' : 'lost'} note="Гра з комп’ютером без призу">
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
      {end && <Result won={end === 'draw' ? null : end === 'won'} onAgain={again} onClose={onClose} />}
    </GameScreen>
  );
}
