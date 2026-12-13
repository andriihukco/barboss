/** The boards of the turn-based games: chess, draughts, reversi, five in a row, hex, kalah and the sea battle. Loaded when one is first shown. */
import { useContext, useEffect, useMemo, useState } from 'react';
import { botMove, RULES } from '../game/board';
import { checkerMoves, type CheckersState } from '../game/board/checkers';
import { chessTargets, type ChessState, type PieceKind } from '../game/board/chess';
import { discs, reversiMoves, type GridState } from '../game/board/grid';
import { store, type KalahState } from '../game/board/kalah';
import { SEA, sunk, type SeaState } from '../game/board/sea';
import type { Base, Move, Side } from '../game/board/types';
import { MATCHES, settingsOf, type BoardGame } from '../game/games';
import { GameEnd, GameScreen } from './GameScreen';
import { GameContext } from './gameLink';
import { Seat, Seats } from './Seat';
import { LocalEnd, LocalSeats } from './Local';
import { PLAYER } from '../game/hotseat';
import { clack } from './sound';
import './boardplay.css';

export interface BoardPlayProps {
  game: BoardGame;
  state: Base;
  /** The side of the player looking: their pieces are at the bottom. */
  side: Side;
  /** Two people share this screen: the text does not speak to «you». */
  local?: boolean;
  mine: boolean;
  onMove?: (m: Move) => void;
  /** A picture of the board with nothing to press, for the launcher. */
  still?: boolean;
}
type Props<S> = Omit<BoardPlayProps, 'state' | 'game' | 'onMove'> & { s: S; send: (m: Move, at?: number) => void; sent: number | null };

const FILES = 'abcdefgh';
const square = (i: number) => `${FILES[i % 8]}${8 - Math.floor(i / 8)}`;
const NAMES: Record<PieceKind, string> = { p: 'пішак', n: 'кінь', b: 'слон', r: 'тура', q: 'ферзь', k: 'король' };
/** One glyph for both colours; the variation selector keeps phones from drawing an emoji. */
const GLYPH: Record<PieceKind, string> = { k: '♚︎', q: '♛︎', r: '♜︎', b: '♝︎', n: '♞︎', p: '♟︎' };

export function BoardPlay({ game, state, side, mine, onMove, still, local }: BoardPlayProps) {
  const [sent, setSent] = useState<number | null>(null), can = mine && !still && state.winner === null && sent === null;
  useEffect(() => { setSent(null); }, [state]);
  const moved = state.last.join();
  useEffect(() => { if (!still && moved) clack(0.5, 700); }, [moved, still]);
  // The press shows at once; the board changes when the server answers.
  const send = (m: Move, at = -1) => { setSent(at); onMove?.(m); };
  const p = { side, mine: can, still, local, send, sent };
  return (
    <div className="bp" data-still={still} data-game={game}>
      {game === 'chess' ? <Chess {...p} s={state as ChessState} />
        : game === 'checkers' ? <Checkers {...p} s={state as CheckersState} />
        : game === 'kalah' ? <Kalah {...p} s={state as KalahState} />
        : game === 'sea' ? <Sea {...p} s={state as SeaState} mine={mine && !still && state.winner === null && sent === null} />
        : game === 'hex' ? <Hex {...p} s={state as GridState} />
        : <Grid {...p} s={state as GridState} reversi={game === 'reversi'} />}
    </div>
  );
}
export default BoardPlay;

/** On a board whose cells are smaller than a finger, a first press only aims and the second one plays, so a wrong cell is never one slip away. */
function useAim(across: number, state: unknown) {
  const [box, ref] = useState<HTMLDivElement | null>(null), [dense, setDense] = useState(false), [aim, setAim] = useState<number | null>(null);
  useEffect(() => {
    if (!box) return;
    const look = () => setDense(Math.min(box.clientWidth, box.clientHeight) / across < 38);
    const watch = new ResizeObserver(look); watch.observe(box); look();
    return () => watch.disconnect();
  }, [box, across]);
  useEffect(() => { setAim(null); }, [state]);
  /** What a press on `i` does: aim first when the cells are small, play when it is the aimed one. */
  const press = (i: number, play: () => void) => (dense && aim !== i ? () => setAim(i) : () => { setAim(null); play(); });
  return { ref, dense, aim, press };
}
const AIM = 'Торкніться, щоб прицілитися, ще раз — щоб піти. ';

const Note = ({ still, children }: { still?: boolean; children: React.ReactNode }) => (still ? null : <p className="bp-note" role="status">{children}</p>);

/** An 8×8 board seen from the player's own side. */
function Squares({ flip, still, cell }: { flip: boolean; still?: boolean; cell: (i: number) => { label: string; piece: React.ReactNode; on?: boolean; target?: boolean; last?: boolean; alert?: boolean; wait?: boolean; press?: () => void } }) {
  return (
    <div className="bp-fit"><div className="bp-eight">{Array.from({ length: 64 }, (_, k) => {
      const i = flip ? 63 - k : k, c = cell(i), dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
      const data = { 'data-dark': dark, 'data-on': c.on, 'data-target': c.target, 'data-last': c.last, 'data-alert': c.alert, 'data-wait': c.wait };
      return still ? <span key={i} className="bp-sq" {...data}>{c.piece}</span>
        : <button key={i} className="bp-sq" {...data} aria-label={c.label} aria-pressed={c.on} disabled={!c.press} onClick={c.press}>{c.piece}</button>;
    })}</div></div>
  );
}

function Chess({ s, side, mine, still, local, send, sent }: Props<ChessState>) {
  const [from, setFrom] = useState<number | null>(null), [promo, setPromo] = useState<number | null>(null);
  useEffect(() => { setFrom(null); setPromo(null); }, [s]);
  const moves = mine && from !== null ? chessTargets(s, from) : [];
  /** Which move a press on `i` means. Castling can be asked for by the rook or by the square the king goes to. */
  const meant = (i: number) => moves.find((m) => m.to === i) ?? moves.find((m) => s.board[m.from]?.[1] === 'k' && s.board[m.to]?.[0] === String(side) && i === Math.floor(m.from / 8) * 8 + (m.to % 8 > m.from % 8 ? 6 : 2));
  const king = s.check ? s.board.indexOf(`${s.turn}k`) : -1;
  return (
    <>
      <Squares flip={side !== s.white} still={still} cell={(i) => {
        const p = s.board[i], own = mine && p?.[0] === String(side), m = from === null ? undefined : meant(i);
        return {
          label: `${square(i)}${p ? `, ${p[0] === String(s.white) ? 'білий' : 'чорний'} ${NAMES[p[1] as PieceKind]}` : ''}`,
          piece: p && <i className="bp-chess" data-white={p[0] === String(s.white)} aria-hidden>{GLYPH[p[1] as PieceKind]}</i>,
          on: from === i, target: !!m, last: s.last.includes(i), alert: i === king, wait: sent === i,
          press: m ? () => (m.promo ? setPromo(i) : send({ from: m.from, to: m.to }, i)) : own ? () => setFrom(from === i ? null : i) : undefined,
        };
      }} />
      {promo !== null && from !== null && <div className="bp-choice" role="group" aria-label="Нова фігура">
        {(['q', 'r', 'b', 'n'] as const).map((k) => <button key={k} className="btn btn-ghost" onClick={() => { setPromo(null); send({ from, to: promo, promo: k }, promo); }}><i aria-hidden>{GLYPH[k]}</i>{NAMES[k]}</button>)}
      </div>}
      <Note still={still}>{s.check && s.winner === null ? 'Шах. ' : ''}{local ? 'Ходять' : 'Ви граєте'} {side === s.white ? 'білими' : 'чорними'}</Note>
    </>
  );
}

function Checkers({ s, side, mine, still, send, sent }: Props<CheckersState>) {
  const [path, setPath] = useState<number[]>([]);
  useEffect(() => { setPath([]); }, [s]);
  const all = mine ? checkerMoves(s) : [];
  const open = all.filter((m) => path.every((v, k) => m.path[k] === v));
  const must = all.some((m) => m.taken.length);
  const step = (i: number) => {
    const next = [...path, i], whole = open.find((m) => m.path.length === next.length && m.path[next.length - 1] === i);
    if (whole) { setPath([]); send({ path: next }, i); } else setPath(next);
  };
  return (
    <>
      <Squares flip={side !== s.first} still={still} cell={(i) => {
        const p = s.board[i], target = path.length > 0 && open.some((m) => m.path[path.length] === i), starts = all.some((m) => m.path[0] === i);
        return {
          label: `${square(i)}${p ? `, ${p[0] === String(s.first) ? 'біла' : 'чорна'} ${p[1] === 'k' ? 'дамка' : 'шашка'}` : ''}`,
          piece: p && <i className="bp-man" data-white={p[0] === String(s.first)} data-king={p[1] === 'k'} aria-hidden />,
          on: path.includes(i), target, last: s.last.includes(i), wait: sent === i,
          press: target ? () => step(i) : starts ? () => setPath([i]) : undefined,
        };
      }} />
      <Note still={still}>{mine && must ? 'Треба бити. ' : ''}Ваші шашки {side === s.first ? 'білі' : 'чорні'}{s.giveaway ? '. Піддавки: віддайте всі' : ''}</Note>
    </>
  );
}

function Grid({ s, side, mine, still, send, sent, reversi }: Props<GridState> & { reversi: boolean }) {
  const a = useAim(s.n, s), legal = reversi && mine ? reversiMoves(s, side) : [];
  return (
    <>
      <div className="bp-fit" ref={a.ref}><div className={reversi ? 'bp-grid bp-reversi' : 'bp-grid bp-gomoku'} style={{ gridTemplateColumns: `repeat(${s.n}, 1fr)` }}>{s.cells.map((v, i) => {
        const aimed = a.aim === i, piece = v ? <i className="bp-stone" data-white={v === 2} aria-hidden /> : aimed ? <i className="bp-stone" data-white={side === 1} data-ghost aria-hidden /> : null;
        const press = mine && !v && (!reversi || legal.includes(i)) ? a.press(i, () => send({ at: i }, i)) : undefined;
        const data = { 'data-last': s.last.includes(i), 'data-target': reversi && !!press, 'data-wait': sent === i, 'data-aim': aimed };
        return still ? <span key={i} className="bp-cell" {...data}>{piece}</span>
          : <button key={i} className="bp-cell" {...data} disabled={!press} onClick={press} aria-label={`Ряд ${Math.floor(i / s.n) + 1}, стовпець ${(i % s.n) + 1}${v ? `, ${v === 1 ? 'чорна' : 'біла'}` : ''}`}>{piece}</button>;
      })}</div></div>
      <Note still={still}>{mine && a.dense ? AIM : ''}Ваші фішки {side === 0 ? 'чорні' : 'білі'}{reversi ? `. Рахунок ${discs(s, side)}:${discs(s, side === 0 ? 1 : 0)}` : ''}</Note>
    </>
  );
}

/** A hexagon of radius 10 standing on a corner. */
const HEXAGON = '0,-10 8.66,-5 8.66,5 0,10 -8.66,5 -8.66,-5';
function Hex({ s, side, mine, still, send, sent }: Props<GridState>) {
  const n = s.n, a = useAim(n * 1.5, s), x = (r: number, c: number) => 17.32 * (c + r / 2), y = (r: number) => 15 * r;
  const edge = (pts: [number, number][]) => pts.map(([a, b]) => `${a},${b}`).join(' ');
  return (
    <>
      <div className="bp-fit" ref={a.ref}>
        <svg className="bp-hex" viewBox={`-16 -18 ${x(n - 1, n - 1) + 32} ${y(n - 1) + 36}`} role={still ? 'img' : 'group'} aria-label="Дошка гексу">
          <polyline className="bp-edge" data-side="0" points={edge([[x(0, 0) - 9, y(0) - 11], [x(0, n - 1) + 9, y(0) - 11]])} />
          <polyline className="bp-edge" data-side="0" points={edge([[x(n - 1, 0) - 9, y(n - 1) + 11], [x(n - 1, n - 1) + 9, y(n - 1) + 11]])} />
          <polyline className="bp-edge" data-side="1" points={edge([[x(0, 0) - 13, y(0)], [x(n - 1, 0) - 13, y(n - 1)]])} />
          <polyline className="bp-edge" data-side="1" points={edge([[x(0, n - 1) + 13, y(0)], [x(n - 1, n - 1) + 13, y(n - 1)]])} />
          {s.cells.map((v, i) => {
            const r = Math.floor(i / n), c = i % n, can = mine && !v, press = a.press(i, () => send({ at: i }, i));
            return (
              <g key={i} transform={`translate(${x(r, c)} ${y(r)})`} className="bp-hexcell" data-v={v} data-last={s.last.includes(i)} data-wait={sent === i} data-aim={a.aim === i}
                {...(can ? { role: 'button', tabIndex: 0, 'aria-label': `Ряд ${r + 1}, стовпець ${c + 1}`, onClick: press, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } } } : {})}>
                <polygon points={HEXAGON} />
                {/* The second player's hexes carry a ring, so colour is not the only sign. */}
                {(v === 2 || (a.aim === i && side === 1)) && <circle r="3.6" />}
              </g>
            );
          })}
        </svg>
      </div>
      <Note still={still}>{mine && a.dense ? AIM : ''}{side === 0 ? 'Ви з’єднуєте верх і низ (червоні)' : 'Ви з’єднуєте лівий і правий край (сині з кільцем)'}</Note>
    </>
  );
}

function Kalah({ s, side, mine, still, send, sent }: Props<KalahState>) {
  const foe = (1 - side) as Side;
  const pit = (i: number, row: number, col: number, at?: number) => {
    const n = s.pits[i], press = at !== undefined && mine && n ? () => send({ at }, i) : undefined;
    const body = <><span className="bp-seeds" aria-hidden>{Array.from({ length: Math.min(n, 12) }, (_, k) => <i key={k} />)}</span><b>{n}</b></>;
    const data = { className: 'bp-pit', 'data-last': s.last[s.last.length - 1] === i, 'data-wait': sent === i, 'data-store': i % 7 === 6, style: i % 7 === 6 ? { gridColumn: col, gridRow: '1 / 3' } : { gridColumn: col, gridRow: row } };
    return still || at === undefined ? <span key={i} {...data} role={still ? undefined : 'img'} aria-label={still ? undefined : `${i % 7 === 6 ? (i === store(side) ? 'Ваша комора' : 'Комора суперника') : 'Лунка суперника'}: ${n}`}>{body}</span>
      : <button key={i} {...data} disabled={!press} onClick={press} aria-label={`Ваша лунка ${at + 1}: ${n}`}>{body}</button>;
  };
  return (
    <>
      <div className="bp-fit"><div className="bp-kalah">
        {pit(store(foe), 1, 1)}
        {[0, 1, 2, 3, 4, 5].map((k) => pit(foe * 7 + 5 - k, 1, k + 2))}
        {[0, 1, 2, 3, 4, 5].map((k) => pit(side * 7 + k, 2, k + 2, k))}
        {pit(store(side), 1, 8)}
      </div></div>
      <Note still={still}>Ваш ряд унизу, комора праворуч</Note>
    </>
  );
}

function Waters({ s, owner, viewer, still, big, press, sent, aim }: { s: SeaState; owner: Side; viewer: Side; still?: boolean; big?: boolean; press?: (at: number) => void; sent: number | null; aim?: number | null }) {
  const shooter = owner === 0 ? 1 : 0, fired = s.shots[shooter], ships = s.ships[owner], own = owner === viewer;
  return (
    <div className="bp-waters" data-big={big} aria-label={own ? 'Ваш флот' : 'Води суперника'} role="group">
      {Array.from({ length: SEA * SEA }, (_, i) => {
        const ship = ships.find((x) => x.includes(i)), shot = fired.includes(i), state = shot ? (ship && sunk(ship, fired) ? 'sunk' : s.hits[shooter].includes(i) ? 'hit' : 'miss') : ship ? 'ship' : 'water';
        const data = { className: 'bp-sea', 'data-at': state, 'data-last': s.last[0] === i && s.last[1] === shooter, 'data-wait': sent === i, 'data-aim': aim === i };
        if (still || !big) return <span key={i} {...data} />;
        const can = !!press && !shot;
        return <button key={i} {...data} disabled={!can} onClick={() => press!(i)} aria-label={`${'АБВГДЕЖЗИК'[i % SEA]}${Math.floor(i / SEA) + 1}: ${{ water: 'не стріляли', ship: 'корабель', miss: 'мимо', hit: 'влучання', sunk: 'потоплено' }[state]}`} />;
      })}
    </div>
  );
}

function Sea({ s, side, mine, still, send, sent }: Props<SeaState>) {
  const foe = (1 - side) as Side, a = useAim(SEA, s);
  if (still) return <div className="bp-fit"><Waters s={s} owner={side} viewer={side} still big sent={null} /></div>;
  if (s.setup) return (
    <>
      <div className="bp-fit"><Waters s={s} owner={side} viewer={side} big sent={null} /></div>
      <Note>{s.ready[side] ? 'Чекаємо на суперника' : 'Це ваш флот. Перемішайте, якщо не подобається'}</Note>
      <div className="bp-actions">
        <button className="btn btn-ghost" disabled={s.ready[side] || sent !== null || s.winner !== null} onClick={() => send({ shuffle: true })}>Перемішати</button>
        <button className="btn btn-primary" disabled={s.ready[side] || sent !== null || s.winner !== null} onClick={() => send({ ready: true })}>Готово</button>
      </div>
    </>
  );
  const myTurn = mine && s.turn === side;
  const hit = s.hits.some((h) => h.includes(s.last[0]));
  return (
    <div className="bp-battle">
      <div className="bp-fit" ref={a.ref}><Waters s={s} owner={foe} viewer={side} big press={myTurn ? (at) => a.press(at, () => send({ at }, at))() : undefined} sent={sent} aim={a.aim} /></div>
      <div className="bp-own"><Waters s={s} owner={side} viewer={side} sent={null} /><small>Ваш флот</small></div>
      <Note>{s.last.length ? (hit ? 'Влучання. ' : 'Мимо. ') : ''}{s.winner !== null ? '' : myTurn ? (a.dense ? 'Торкніться, щоб прицілитися, ще раз — щоб вистрілити' : 'Стріляйте') : 'Стріляє суперник'}</Note>
    </div>
  );
}

type Level = 0 | 1 | 2;
const LEVELS: [Level, string, string][] = [[0, 'Легко', 'Для розминки'], [1, 'Звичайно', 'Чесна гра'], [2, 'Важко', 'Комп’ютер думає наперед']];

/** A board game against the computer, played in the browser by the same rules. It pays nothing. */
export function BoardVsComputer({ game, opts, onClose }: { game: BoardGame; opts: Record<string, string>; onClose: () => void }) {
  const me = useContext(GameContext)?.me, rules = RULES[game], title = `${MATCHES[game].title}: з комп’ютером`;
  const fresh = () => rules.start(settingsOf(game, opts), Math.random, Math.random() < 0.5 ? 0 : 1);
  const [level, setLevel] = useState<Level | null>(null), [s, setS] = useState<Base>(fresh);
  // The computer's fleet stays hidden here too.
  const shown = useMemo(() => rules.view?.(s, 0) ?? s, [rules, s]);
  const play = (side: Side, m: Move) => setS((now) => rules.play(now, side, m, Math.random) ?? now);
  useEffect(() => {
    if (level === null || s.winner !== null) return;
    // The computer is the second side. Before a sea battle it only has to say that it is ready.
    const ready = (s as SeaState).ready;
    if (s.setup ? ready[1] : s.turn !== 1) return;
    const t = setTimeout(() => { const m = s.setup ? { ready: true } : botMove(game, s, level); if (m) play(1, m); }, 550);
    return () => clearTimeout(t);
  }, [s, level]); // eslint-disable-line react-hooks/exhaustive-deps
  if (level === null) return (
    <GameScreen title={title} game={game} voice={[]} onClose={onClose}>
      <div className="game-over"><div className="panel">
        <h3 className="text-xl font-black">Який суперник?</h3>
        <p className="my-2 text-sm font-semibold">{MATCHES[game].help}. Гра з комп’ютером без призу.</p>
        <div className="grid gap-2">{LEVELS.map(([l, name, note]) => <button key={l} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => setLevel(l)}><span>{name}<br /><span className="text-sm font-semibold">{note}</span></span></button>)}</div>
      </div></div>
    </GameScreen>
  );
  const over = s.winner !== null, my = !over && (s.setup || s.turn === 0);
  return (
    <GameScreen title={title} game={game} voice={[]} onClose={onClose} seats={<Seats><Seat role="me" name={me?.name || 'Ви'} look={me?.look} turn={!over && !s.setup && s.turn === 0} /><Seat role="computer" name="Комп’ютер" turn={!over && !s.setup && s.turn === 1} /></Seats>}>
      <BoardPlay game={game} state={shown} side={0} mine={my} onMove={(m) => play(0, m)} />
      {over && <GameEnd outcome={s.winner === 'draw' ? 'draw' : s.winner === 0 ? 'won' : 'lost'} note="Гра з комп’ютером без призу">
        <button className="btn btn-primary mb-2 w-full" autoFocus onClick={() => setS(fresh())}>Ще раз</button>
        <button className="btn btn-ghost w-full" onClick={onClose}>Вийти</button>
      </GameEnd>}
    </GameScreen>
  );
}

/** A board game for two on one device: the board turns to whoever has the move. Games with a hidden side (sea battle) are not offered. */
export function BoardLocal({ game, opts, onClose }: { game: BoardGame; opts: Record<string, string>; onClose: () => void }) {
  const rules = RULES[game], fresh = () => rules.start(settingsOf(game, opts), Math.random, 0), [s, setS] = useState<Base>(fresh);
  const over = s.winner !== null;
  return (
    <GameScreen title={`${MATCHES[game].title}: удвох`} game={game} voice={[]} onClose={onClose} seats={<LocalSeats turn={over ? null : (s.turn as 0 | 1)} />}>
      <BoardPlay game={game} state={s} side={s.turn as Side} mine={!over} local onMove={(m) => setS((now) => rules.play(now, now.turn as Side, m, Math.random) ?? now)} />
      {!over && <p className="sr-only" role="status">Хід: {PLAYER[s.turn as 0 | 1]}</p>}
      {over && <LocalEnd winner={s.winner === 'draw' ? 'draw' : (s.winner as 0 | 1)} onAgain={() => setS(fresh())} onClose={onClose} />}
    </GameScreen>
  );
}
