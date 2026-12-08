import { useContext, useEffect, useRef, useState } from 'react';
import { rps } from '../game/boards';
import type { DuelGame, DuelMessage } from '../net/hall';
import { match } from '../net/match';
import { GameContext } from './gameLink';
import { GameScreen } from './GameScreen';
import { Seat, Seats } from './Seat';
import { clack, ding, knock } from './sound';

/** `game`: the rival already said yes to it. `pick`: this player chose it, so it is asked for (or started, against a computer guest) at once. */
export interface Rival { id: string; name: string; real: boolean; game?: DuelGame; pick?: DuelGame }
export const DUELS: [DuelGame, string, string][] = [['rps', 'Камінь, ножиці, папір', 'Три раунди'], ['arm', 'Армреслінг', 'Хто більше натисне за п’ять секунд'], ['quick', 'Швидка рука', 'Натисніть, щойно з’явиться вишня']];
const SIGNS = ['Камінь', 'Папір', 'Ножиці'];
/** 1: I win the round. Quick hand: fewer milliseconds are better. */
const compare = (g: DuelGame, me: number, them: number) => (g === 'rps' ? rps(me, them) : Math.sign(g === 'arm' ? me - them : them - me));

const show = (game: DuelGame, v: number) => (game === 'rps' ? SIGNS[v] : game === 'arm' ? `${v}` : v > 5000 ? 'зарано' : `${Math.round(v)} мс`);

/** Against a real player both sides send one number per round and each browser compares them (no prize). Against a computer guest the server throws for the guest,
 * keeps the clock, judges every round and pays the winner: the browser only says what the player did. */
export function Duel({ rival, send, inbox, onWin, onClose }: { rival: Rival; send: (m: { kind: 'ask' | 'value'; game: DuelGame; round?: number; value?: number }) => void; inbox: DuelMessage[]; onWin: (prize: number) => void; onClose: () => void }) {
  const [game, setGame] = useState<DuelGame | null>(rival.game ?? rival.pick ?? null), [ready, setReady] = useState(!!rival.game || !rival.real), [round, setRound] = useState(0);
  const [cue, setCue] = useState(false), [prize, setPrize] = useState<number | null>(null), [mine, setMine] = useState<number | null>(null), [theirs, setTheirs] = useState<Record<number, number>>({}), [score, setScore] = useState([0, 0]), [note, setNote] = useState('');
  const need = game === 'arm' ? 1 : 2, over = Math.max(...score) >= need;
  useEffect(() => {
    for (const m of inbox) {
      if (m.from !== rival.id) continue;
      if (m.kind === 'yes') setReady(true);
      else if (m.kind === 'no') setNote(`${rival.name} зараз не грає`);
      else if (m.kind === 'value') setTheirs((t) => ({ ...t, [m.round!]: m.value! }));
    }
  }, [inbox, rival.id, rival.name]);
  // The computer guest's duel: the server answers each round.
  useEffect(() => {
    if (rival.real) return;
    match.duelHook = (m) => {
      if (m.phase === 'cue') return setCue(true);
      if (m.phase !== 'round' || !game) return;
      const r = m.r!, v = m.mine!, w = m.theirs!;
      if (r > 0) ding(); else if (r < 0) knock();
      setScore(m.score!); setNote(`У вас ${show(game, v)}, у суперника ${show(game, w)}. ${r > 0 ? 'Ваш раунд' : r < 0 ? 'Раунд суперника' : 'Нічия'}`);
      setMine(null); setCue(false); setRound((n) => n + 1);
      if (m.over && m.score![0] > m.score![1]) { setPrize(m.prize ?? 0); onWin(m.prize ?? 0); }
    };
    return () => { match.duelHook = null; };
  }, [rival.real, game]); // eslint-disable-line
  useEffect(() => () => { if (!rival.real) match.duel({ stop: true }); }, []); // eslint-disable-line
  // A game picked before this opened ("Грати разом"): ask for it, or start it against the computer guest.
  useEffect(() => { const g = rival.pick; if (!g || rival.game) return; if (rival.real) send({ kind: 'ask', game: g }); else match.duel({ start: true, game: g }); }, []); // eslint-disable-line
  const answer = (v: number) => {
    setMine(v);
    if (rival.real) send({ kind: 'value', game: game!, round, value: v });
    else if (game === 'rps') match.duel({ pick: v });
    else if (game === 'quick') match.duel({ tap: true });
  };
  const them = theirs[round];
  useEffect(() => {
    if (mine === null || them === undefined || !game) return;
    const r = compare(game, mine, them), next = [score[0] + +(r > 0), score[1] + +(r < 0)];
    if (r > 0) ding(); else if (r < 0) knock();
    setScore(next); setNote(`У вас ${show(game, mine)}, у суперника ${show(game, them)}. ${r > 0 ? 'Ваш раунд' : r < 0 ? 'Раунд суперника' : 'Нічия'}`);
    setMine(null); setRound(round + 1);
  }, [mine, them]); // eslint-disable-line
  const link = useContext(GameContext), live = !!game && ready && !over;
  return (
    <GameScreen title={game ? DUELS.find((d) => d[0] === game)![1] : 'Дуель'} onClose={onClose} voice={rival.real ? [{ id: rival.id, name: rival.name }] : []}
      seats={<Seats>
        <Seat role="me" name={link?.me.name || 'Ви'} look={link?.me.look} score={score[0]} turn={live && mine === null} />
        <Seat role={rival.real ? 'rival' : 'computer'} name={rival.name} look={rival.real ? link?.person(rival.id, rival.name).look : undefined} score={score[1]} note={live && them !== undefined ? 'Відповідь є' : undefined} turn={live && mine !== null} turnWord="Обирає" />
      </Seats>}>
      <div className="duel">
        <div className="duel-stage" aria-live="polite">
          {!game ? <p className="duel-big">Оберіть дуель</p>
            : !ready ? <p className="duel-big">{note || `Чекаємо на відповідь від ${rival.name}`}</p>
            : <>
              {note && <p className="duel-note">{note}</p>}
              {over ? <p className="duel-big">{score[0] > score[1] ? `Перемога.${rival.real || prize === null ? '' : prize > 0 ? ` +${prize} ₴` : ' Без нагороди: пауза або денний ліміт'}` : 'Програш'}</p>
                : <p className="duel-big">{mine !== null ? 'Суперник думає…' : `Раунд ${round + 1}`}</p>}
            </>}
        </div>
        <div className="duel-acts">
          {!game ? DUELS.map(([id, t, d]) => <button key={id} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => { setGame(id); if (rival.real) send({ kind: 'ask', game: id }); else match.duel({ start: true, game: id }); }}><span>{t}<br /><span className="text-sm font-semibold">{d}</span></span></button>)
            : !ready || mine !== null ? null
            : over ? <button className="btn btn-primary w-full" onClick={onClose}>Вийти з дуелі</button>
            : game === 'rps' ? <div className="grid grid-cols-3 gap-2">{SIGNS.map((s, i) => <button key={s} className="btn btn-primary !min-h-20 !px-2" onClick={() => answer(i)}>{s}</button>)}</div>
            : game === 'arm' ? <Arm key={round} onDone={answer} onTap={rival.real ? undefined : () => match.duel({ tap: true })} /> : <Quick key={round} onDone={answer} onGo={rival.real ? undefined : () => match.duel({ go: true })} cue={cue} />}
        </div>
      </div>
    </GameScreen>
  );
}
function Arm({ onDone, onTap }: { onDone: (n: number) => void; onTap?: () => void }) {
  const [n, setN] = useState(0), count = useRef(0), done = useRef(onDone); done.current = onDone;
  const go = n > 0;
  useEffect(() => { if (!go) return; const t = setTimeout(() => done.current(Math.min(60, count.current)), 5000); return () => clearTimeout(t); }, [go]);
  return <><div className="mb-3 h-4 overflow-hidden rounded-full bg-cream-2" aria-hidden><div className="h-full bg-cherry" style={{ width: `${Math.min(100, n * 2.2)}%` }} /></div><button className="btn btn-primary w-full !min-h-20 text-xl" onPointerDown={() => { count.current++; setN(count.current); onTap?.(); clack(0.3, 700 + Math.min(count.current, 40) * 8); }}>{go ? 'Тисніть' : 'Почати'}</button></>;
}
/** Against a computer guest the cherry shows when the server says so (`cue`), and the server times the press. */
function Quick({ onDone, onGo, cue }: { onDone: (ms: number) => void; onGo?: () => void; cue?: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => { if (onGo) { onGo(); return; } const t = setTimeout(() => setAt(performance.now()), 1200 + Math.random() * 2600); return () => clearTimeout(t); }, []); // eslint-disable-line
  const live = onGo ? !!cue : !!at;
  return <button className={`btn w-full !min-h-32 text-xl ${live ? 'btn-primary' : 'btn-ghost'}`} onPointerDown={() => onDone(onGo ? (cue ? 1 : 9999) : at ? performance.now() - at : 9999)}>{live ? 'Тисніть' : 'Чекайте на вишню'}</button>;
}
