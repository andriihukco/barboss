import { useEffect, useState } from 'react';
import { MATCHES, type MatchGame } from '../game/games';
import { left, mine as groupOfMine, rack, shoot, type PoolState, type Shot } from '../game/pool';
import type { Call, MatchState, Side } from '../net/match';
import type { Appearance } from '../models/look';
import { saveTableCard, tableUrl } from '../net/invite';
import { drawGameCard } from './inviteArt';
import { Four, TicTacToe } from './Boards';
import { GameScreen, Leaders } from './GameScreen';
import { Hockey } from './Hockey';
import { Pool } from './Pool';

const WHY = { won: '', draw: '', left: 'Суперник вийшов із гри', time: 'Час на хід вийшов' } as const;
const word = (s: PoolState, side: Side) => { const g = groupOfMine(s, side); return g ? `${g === 'solid' ? 'цілі' : 'смугасті'}: ${left(s, g) || '8'}` : ''; };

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
  const tail = (side: Side) => (s.game === 'hockey' ? score[side] : <>{s.pool ? <small>{word(s.pool, side)}</small> : null}{play && s.turn === side && !film && clock <= 60 ? ` ${clock}` : ''}</>);
  const top = s.phase === 'wait' ? undefined : <div className="versus"><span data-on={s.game !== 'hockey' && play && my}><b>{me || 'Ви'}</b><i>{tail(s.side)}</i></span><span data-on={s.game !== 'hockey' && play && !my}><b>{s.rival?.name ?? 'Гість'}</b><i>{tail(foe)}</i></span></div>;
  const idle = s.phase === 'wait', train2 = idle && (s.game === 'pool' || s.game === 'hockey');
  const note = idle ? null : s.game === 'hockey' ? null : play ? (film ? null : `${s.pool?.note ? `${s.pool.note}. ` : ''}${my ? (s.pool?.hand ? 'Ваш хід: биток можна пересунути' : 'Ваш хід') : 'Хід суперника'}`) : null;
  return (
    <GameScreen title={info.title} top={top} onClose={onClose}>
      {s.game === 'pool' ? (idle ? <Pool key="drill" state={drill.state.winner === null ? drill.state : rack()} mine film={drill.film} onShot={train} onRest={() => setDrill((d) => (d.state.winner === null ? d : { state: rack(), film: d.film }))} />
        : s.pool && <Pool key="match" state={s.pool} mine={my} film={s.shot} onShot={onMove} onRest={() => setFilm(false)} />)
        : <div className="game-table">{s.game === 'hockey' ? <Hockey key={idle ? 'drill' : 'match'} side={s.side} server={idle ? undefined : puck} onHand={(x, y) => onMove({ x, y })} />
          : s.game === 'ttt' ? <TicTacToe cells={s.cells} mine={my} onMove={(at) => onMove({ at })} /> : <Four discs={s.discs} mine={my} onMove={(at) => onMove({ at })} />}</div>}
      {note && <p className="game-note" role="status">{note}</p>}
      {train2 && !s.refused && <p className="game-note" role="status">{s.invited ? `Чекаємо на відповідь: ${s.invited}` : 'Шукаємо суперника'}. {s.game === 'pool' ? 'Тренування: потягніть кий і відпустіть' : 'Поки що тренуйтеся'}</p>}
      {idle && (!train2 || s.refused) && <div className="game-over"><div className="panel">
        <h3 className="text-xl font-black" role="status">{s.refused ? `${s.invited || 'Суперник'} зараз не грає` : s.invited ? `Чекаємо на відповідь: ${s.invited}` : 'Шукаємо суперника'}</h3>
        <p className="my-3">{s.refused ? 'Можна пошукати когось іншого.' : `Тут грають лише живі люди. Перемога приносить гривні. ${info.help}.`}</p>
        {s.refused ? <button className="btn btn-primary mb-4 w-full" onClick={() => onSeek(s.game)}>Шукати суперника</button> : null}
        {!s.refused && s.link && <TableLink code={s.link} title={info.title} nick={me} look={look} />}
        <Leaders game={s.game} wins />
      </div></div>}
      {done && <div className="game-over late"><div className="panel">
        <h3 className="text-2xl font-black" role="status">{s.end!.winner === null ? (s.end!.why === 'draw' ? 'Нічия' : 'Гру перервано') : won ? 'Перемога!' : 'Цього разу програш'}</h3>
        <p className="my-2 font-bold">{[s.end!.winner === null && s.end!.why === 'left' ? 'Зв’язок зник' : won || s.end!.why === 'time' ? WHY[s.end!.why] : '', s.end!.prize ? `+${s.end!.prize} ₴` : ''].filter(Boolean).join(' · ')}</p>
        <div className="mb-4 mt-3 grid grid-cols-2 gap-2"><button className="btn btn-primary !px-2" onClick={onAgain}>Реванш</button><button className="btn btn-ghost !px-2" onClick={() => onSeek(s.game)}>Інший суперник</button></div>
        <Leaders game={s.game} wins fresh={1} />
      </div></div>}
    </GameScreen>
  );
}

/** Somebody wants to play. It does not cover the bar; it goes away by itself. */
export function CallCard({ call, onYes, onNo }: { call: Call; onYes: () => void; onNo: () => void }) {
  useEffect(() => { const t = setTimeout(onNo, 20000); return () => clearTimeout(t); }, [call]); // eslint-disable-line
  return (
    <div role="alertdialog" aria-label="Запрошення до гри" className="panel absolute left-1/2 top-20 z-40 w-[min(360px,94vw)] -translate-x-1/2 p-4 text-center">
      <p className="mb-3 font-bold">{call.name} {call.open ? 'шукає суперника' : 'кличе зіграти'}: {MATCHES[call.game].title.toLowerCase()}</p>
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
