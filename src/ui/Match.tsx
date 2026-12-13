import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { sum, type DiceState } from '../game/dice';
import { isBoard, MATCHES, settingsText, type MatchGame } from '../game/games';
import { left, mine as groupOfMine, rack, shoot, type PoolState, type Shot } from '../game/pool';
import type { Call, MatchState, Side } from '../net/match';
import type { Appearance } from '../models/look';
import { saveTableCard, tableUrl } from '../net/invite';
import { drawGameCard } from './inviteArt';
import { Four, TicTacToe } from './Boards';
import { GameEnd, GameScreen, Leaders } from './GameScreen';
import { Hockey } from './Hockey';
import { Pool } from './Pool';
import { GameContext } from './gameLink';
import { Seat, Seats } from './Seat';
import { DiceTable, type Roll } from './DiceTable';

/** The boards and their rules are downloaded when a board game is first played. */
const BoardPlay = lazy(() => import('./BoardPlay'));

const WHY = { won: '', draw: '', left: 'Суперник вийшов із гри', time: 'Час на хід вийшов' } as const;
/** The balls this side plays, and how many are left; empty until the groups are decided. */
export const ballGroup = (s: PoolState, side: Side) => { const g = groupOfMine(s, side); return g ? `${g === 'solid' ? 'цілі' : 'смугасті'}: ${left(s, g) || '8'}` : ''; };

export interface MatchProps { state: MatchState; me: string; /** The player's hero: drawn on the card messengers show for a game link. */ look?: Appearance; puck: () => number[] | null; onMove: (m: object) => void; onSeek: (g: MatchGame) => void; onAgain: () => void; onClose: () => void }
/** A game against a real person: waiting, playing and the result. Billiards and hockey can be practised while nobody is there yet. */
export function Match({ state: s, me, look, puck, onMove, onSeek, onAgain, onClose }: MatchProps) {
  const info = MATCHES[s.game], play = s.phase === 'play', my = play && s.turn === s.side, [now, setNow] = useState(Date.now), [film, setFilm] = useState(false), [score, setScore] = useState<[number, number]>([0, 0]);
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); const p = puck(); if (p) setScore((o) => (o[0] === p[8] && o[1] === p[9] ? o : [p[8], p[9]])); }, 250); return () => clearInterval(t); }, [puck]);
  useEffect(() => { if (s.shot) setFilm(true); }, [s.shot]);
  // Practice: the same table and the same rules, with both turns for one player.
  const [drill, setDrill] = useState<{ state: PoolState; film: { n: number; shot: Shot; before: PoolState } | null }>(() => ({ state: rack(), film: null }));
  const train = (shot: Shot) => setDrill((d) => { const r = shoot(d.state, shot); return r ? { state: r.state, film: { n: (d.film?.n ?? 0) + 1, shot, before: d.state } } : d; });
  const clock = Math.max(0, Math.ceil((s.until - now) / 1000)), foe = (1 - s.side) as Side, done = s.phase === 'end' && !film, won = s.end?.winner === s.side;
  const link = useContext(GameContext), rivalName = s.rival?.name ?? 'Гість';
  // Before a sea battle both prepare at once: nobody has the turn yet.
  const seat = (side: Side) => { const own = side === s.side, turn = s.game !== 'hockey' && play && !s.board?.setup && s.turn === side; return (
    <Seat role={own ? 'me' : 'rival'} name={own ? me || link?.me.name || 'Ви' : rivalName} look={own ? look ?? link?.me.look : s.rival ? link?.person(s.rival.id, rivalName).look : undefined}
      score={s.game === 'hockey' ? score[side] : s.game === 'dice' ? s.dice?.score[side] ?? 0 : undefined} note={s.pool ? ballGroup(s.pool, side) : undefined}
      turn={turn} seconds={turn && !film && clock <= 60 ? clock : undefined} />); };
  const idle = s.phase === 'wait', train2 = idle && (s.game === 'pool' || s.game === 'hockey');
  const note = idle || isBoard(s.game) ? null : s.game === 'hockey' || s.game === 'dice' ? null : play ? (film ? null : `${s.pool?.note ? `${s.pool.note}. ` : ''}${my ? (s.pool?.hand ? 'Ваш хід: биток можна пересунути' : 'Ваш хід') : 'Хід суперника'}`) : null;
  return (
    <GameScreen title={info.title} game={s.game} leaveNote={play ? 'Вихід зараховується як поразка: суперник виграє.' : undefined} onClose={onClose} voice={s.rival && s.phase !== 'wait' ? [s.rival] : []} seats={s.phase !== 'wait' && <Seats>{seat(s.side)}{seat(foe)}</Seats>}>
      {s.game === 'pool' ? (idle ? <Pool key="drill" state={drill.state.winner === null ? drill.state : rack()} mine film={drill.film} onShot={train} onRest={() => setDrill((d) => (d.state.winner === null ? d : { state: rack(), film: d.film }))} />
        : s.pool && <Pool key="match" state={s.pool} mine={my} film={s.shot} onShot={onMove} onRest={() => setFilm(false)} />)
        : isBoard(s.game) ? <div className="game-table">{s.board && <Suspense fallback={<p className="bp-wait" role="status">Розкладаємо дошку…</p>}><BoardPlay game={s.game} state={s.board} side={s.side} mine={play && (!!s.board.setup || my)} onMove={onMove} /></Suspense>}</div>
        : <div className="game-table">{s.game === 'hockey' ? <Hockey key={idle ? 'drill' : 'match'} side={s.side} server={idle ? undefined : puck} onHand={(x, y) => onMove({ x, y })} />
          : s.game === 'dice' ? <DiceDuel dice={s.dice} side={s.side} my={my} idle={idle} rival={s.rival?.name ?? 'Суперник'} onThrow={() => onMove({ roll: true })} onFilm={setFilm} />
          : s.game === 'ttt' ? <TicTacToe cells={s.cells} mine={my} onMove={(at) => onMove({ at })} /> : <Four discs={s.discs} mine={my} onMove={(at) => onMove({ at })} />}</div>}
      {/* On the two boards the seat cards already show the turn; the line stays for screen readers. */}
      {note && <p className={s.game === 'pool' ? 'game-note' : 'sr-only'} role="status">{note}</p>}
      {train2 && !s.refused && <p className="game-note" role="status">{s.invited ? `Чекаємо на відповідь: ${s.invited}` : 'Шукаємо суперника'}. {s.game === 'pool' ? 'Тренування: потягніть кий і відпустіть' : 'Поки що тренуйтеся'}</p>}
      {idle && (!train2 || s.refused) && <div className="game-over"><div className="panel">
        <h3 className="text-xl font-black" role="status">{s.refused ? (s.invited.includes(', ') ? 'Ніхто не погодився' : `${s.invited || 'Суперник'} зараз не грає`) : s.invited ? `Чекаємо на відповідь: ${s.invited}` : 'Шукаємо суперника'}</h3>
        <p className="my-3">{s.refused ? 'Можна пошукати когось іншого.' : `Тут грають лише живі люди. ${info.help}.${settingsText(s.game, s.opts) ? ` Налаштування: ${settingsText(s.game, s.opts)}.` : ''}`}</p>
        {s.refused ? <button className="btn btn-primary mb-4 w-full" onClick={() => onSeek(s.game)}>Шукати суперника</button> : null}
        {!s.refused && s.link && <TableLink code={s.link} title={info.title} nick={me} look={look} />}
        <Leaders game={s.game} wins />
      </div></div>}
      {done && <GameEnd outcome={s.end!.winner === null ? (s.end!.why === 'draw' ? 'draw' : 'stopped') : won ? 'won' : 'lost'} note={[s.end!.winner === null && s.end!.why === 'left' ? 'Зв’язок зник' : won || s.end!.why === 'time' ? WHY[s.end!.why] : '', s.end!.prize ? `+${s.end!.prize} ₴` : ''].filter(Boolean).join(' · ')}>
        <div className="mb-4 mt-3 grid grid-cols-2 gap-2"><button className="btn btn-primary !px-2" onClick={onAgain}>Реванш</button><button className="btn btn-ghost !px-2" onClick={() => onSeek(s.game)}>Інший суперник</button></div>
        <Leaders game={s.game} wins fresh={1} />
      </GameEnd>}
    </GameScreen>
  );
}

/** Dice for two: each throw lands on both screens, red dice are always the player's own. */
function DiceDuel({ dice, side, my, idle, rival, onThrow, onFilm }: { dice: DiceState | null; side: Side; my: boolean; idle: boolean; rival: string; onThrow: () => void; onFilm: (on: boolean) => void }) {
  const seen = useRef<DiceState | null>(null), [roll, setRoll] = useState<Roll | null>(null), [rolling, setRolling] = useState(false), [asked, setAsked] = useState(false);
  useEffect(() => {
    const was = seen.current; seen.current = dice;
    setAsked(false);
    if (!dice || !was || dice === was) return;
    // Which side has just thrown: a new throw in this round, or the throw that closed it.
    const closed = dice.round > was.round, by = ([0, 1] as const).find((k) => (closed ? !was.rolls[k] : !was.rolls[k] && dice.rolls[k]));
    const faces = by === undefined ? null : closed ? dice.last![by] : dice.rolls[by];
    if (by === undefined || !faces) return;
    setRolling(true); onFilm(true); setRoll(by === side ? { mine: faces } : { house: faces });
  }, [dice]); // eslint-disable-line react-hooks/exhaustive-deps
  const other = (1 - side) as Side, last = dice?.last, a = sum(last?.[side] ?? null), b = sum(last?.[other] ?? null);
  const note = rolling ? 'Кості котяться' : idle ? 'Ваші кості червоні' : last && !dice?.rolls[0] && !dice?.rolls[1] ? (a === b ? `Нічия ${a}:${b}. Кидаємо ще` : a > b ? `Раунд ваш, ${a}:${b}` : `Раунд суперника, ${a}:${b}`) : my ? 'Ваш кидок' : `Кидає ${rival}`;
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="game-table"><DiceTable roll={roll} onRest={() => { setRolling(false); onFilm(false); }} /></div>
      <p className="my-2 text-center text-lg font-black" role="status" aria-live="polite">{note}</p>
      {!idle && <div className="flex justify-center pb-4"><button className="btn btn-primary min-w-[220px]" aria-busy={asked} disabled={!my || rolling || asked} onClick={() => { setAsked(true); onThrow(); }}>{asked ? 'Кидаю…' : 'Кинути кості'}</button></div>}
    </div>
  );
}

/** Somebody wants to play. It does not cover the bar; it goes away by itself. */
export function CallCard({ call, onYes, onNo }: { call: Call; onYes: () => void; onNo: () => void }) {
  useEffect(() => { const t = setTimeout(onNo, 20000); return () => clearTimeout(t); }, [call]); // eslint-disable-line
  return (
    <div role="alertdialog" aria-label="Запрошення до гри" className="panel absolute left-1/2 top-20 z-40 w-[min(360px,94vw)] -translate-x-1/2 p-4 text-center">
      <p className="mb-3 font-bold">{call.name} {call.open ? 'шукає суперника' : 'кличе зіграти'}: {MATCHES[call.game].title.toLowerCase()}{settingsText(call.game, call.opts) && ` (${settingsText(call.game, call.opts)})`}</p>
      <div className="grid grid-cols-2 gap-2"><button className="btn btn-primary" onClick={onYes}>Грати</button><button className="btn btn-ghost" onClick={onNo}>Не зараз</button></div>
    </div>
  );
}

/** The friend's link of a table: copy it or send it on. The game starts when the friend opens it. */
function TableLink({ code, title, nick, look }: { code: string; title: string; nick: string; look?: Appearance }) {
  const url = tableUrl(code), [done, setDone] = useState(false);
  // The card messengers show next to the link: drawn as soon as there is a link, before it is sent anywhere.
  useEffect(() => { if (look) void drawGameCard({ nick: nick || look.name, look, title, players: 'Гра на двох', table: false }).then((png) => png && saveTableCard(code, png)); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  const copy = () => navigator.clipboard.writeText(url).then(() => setDone(true), () => setDone(false));
  const share = () => { if (navigator.share) void navigator.share({ title: 'BarBoss', text: `Зіграємо в ${title.toLowerCase()} у BarBoss?`, url }).catch(() => undefined); else void copy(); };
  return (
    <div className="mb-4 text-left">
      <p className="mb-2 text-sm font-semibold">Надішліть посилання другові. Воно діє 10 хвилин, поки ви тут.</p>
      <div className="flex items-center gap-2 rounded-xl border border-wood/20 bg-cream-2 p-2">
        <input readOnly value={url} aria-label="Посилання на гру" onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none" />
        <button className="btn btn-primary" onClick={() => void copy()}>{done ? 'Готово' : 'Копіювати'}</button>
      </div>
      <button className="btn btn-ghost mt-2 w-full" onClick={share}>Поділитися…</button>
    </div>
  );
}
