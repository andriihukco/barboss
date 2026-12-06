import { useEffect, useRef, useState } from 'react';
import { rps } from '../game/boards';
import { REWARDS } from '../game/content';
import type { DuelGame, DuelMessage } from '../net/hall';
import { Modal } from './Modals';
import { clack, ding, knock } from './sound';

export interface Rival { id: string; name: string; real: boolean; game?: DuelGame }
export const DUELS: [DuelGame, string, string][] = [['rps', 'Камінь, ножиці, папір', 'Три раунди'], ['arm', 'Армреслінг', 'Хто більше натисне за п’ять секунд'], ['quick', 'Швидка рука', 'Натисніть, щойно з’явиться вишня']];
const SIGNS = ['Камінь', 'Папір', 'Ножиці'];
/** What a computer guest answers. */
const guest = (g: DuelGame) => (g === 'rps' ? Math.floor(Math.random() * 3) : g === 'arm' ? 22 + Math.floor(Math.random() * 16) : 260 + Math.random() * 260);
/** 1: I win the round. Quick hand: fewer milliseconds are better. */
const compare = (g: DuelGame, me: number, them: number) => (g === 'rps' ? rps(me, them) : Math.sign(g === 'arm' ? me - them : them - me));

/** Both sides send one number per round, so the same rules work against guests and real players. */
export function Duel({ rival, send, inbox, onWin, onClose }: { rival: Rival; send: (m: { kind: 'ask' | 'value'; game: DuelGame; round?: number; value?: number }) => void; inbox: DuelMessage[]; onWin: () => void; onClose: () => void }) {
  const [game, setGame] = useState<DuelGame | null>(rival.game ?? null), [ready, setReady] = useState(!!rival.game || !rival.real), [round, setRound] = useState(0);
  const [mine, setMine] = useState<number | null>(null), [theirs, setTheirs] = useState<Record<number, number>>({}), [score, setScore] = useState([0, 0]), [note, setNote] = useState('');
  const need = game === 'arm' ? 1 : 2, over = Math.max(...score) >= need;
  useEffect(() => {
    for (const m of inbox) {
      if (m.from !== rival.id) continue;
      if (m.kind === 'yes') setReady(true);
      else if (m.kind === 'no') setNote(`${rival.name} зараз не грає`);
      else if (m.kind === 'value') setTheirs((t) => ({ ...t, [m.round!]: m.value! }));
    }
  }, [inbox, rival.id, rival.name]);
  const answer = (v: number) => { setMine(v); if (rival.real) send({ kind: 'value', game: game!, round, value: v }); else setTimeout(() => setTheirs((t) => ({ ...t, [round]: guest(game!) })), 500); };
  const them = theirs[round];
  useEffect(() => {
    if (mine === null || them === undefined || !game) return;
    const r = compare(game, mine, them), next = [score[0] + +(r > 0), score[1] + +(r < 0)];
    const show = (v: number) => (game === 'rps' ? SIGNS[v] : game === 'arm' ? `${v}` : v > 5000 ? 'зарано' : `${Math.round(v)} мс`);
    if (r > 0) ding(); else if (r < 0) knock();
    setScore(next); setNote(`У вас ${show(mine)}, у суперника ${show(them)}. ${r > 0 ? 'Ваш раунд' : r < 0 ? 'Раунд суперника' : 'Нічия'}`);
    if (next[0] >= need && !rival.real) onWin();
    setMine(null); setRound(round + 1);
  }, [mine, them]); // eslint-disable-line
  return (
    <Modal screen title={game ? `${DUELS.find((d) => d[0] === game)![1]} з ${rival.name}` : `Дуель з ${rival.name}`} onClose={onClose}>
      {!game ? <div className="grid gap-2">{DUELS.map(([id, t, d]) => <button key={id} className="btn btn-ghost !justify-start !py-2 text-left" onClick={() => { setGame(id); if (rival.real) send({ kind: 'ask', game: id }); }}><span>{t}<br /><span className="text-sm font-semibold">{d}</span></span></button>)}</div>
        : !ready ? <p className="py-6 text-center font-bold">{note || `Чекаємо на відповідь від ${rival.name}`}</p>
        : <>
          <div className="mb-3 text-center text-3xl font-black">{score[0]} · {score[1]}</div>
          {note && <p className="mb-3 rounded-xl bg-cream-2 p-3 text-center font-bold">{note}</p>}
          {over ? <p className="py-2 text-center text-lg font-black">{score[0] > score[1] ? `Перемога.${rival.real ? '' : ` +${REWARDS.duel_win} ₴`}` : 'Цього разу переміг суперник'}</p>
            : mine !== null ? <p className="py-4 text-center font-bold">Суперник думає…</p>
            : game === 'rps' ? <div className="grid grid-cols-3 gap-2">{SIGNS.map((s, i) => <button key={s} className="btn btn-primary !px-2" onClick={() => answer(i)}>{s}</button>)}</div>
            : game === 'arm' ? <Arm key={round} onDone={answer} /> : <Quick key={round} onDone={answer} />}
        </>}
    </Modal>
  );
}
function Arm({ onDone }: { onDone: (n: number) => void }) {
  const [n, setN] = useState(0), count = useRef(0), done = useRef(onDone); done.current = onDone;
  const go = n > 0;
  useEffect(() => { if (!go) return; const t = setTimeout(() => done.current(Math.min(60, count.current)), 5000); return () => clearTimeout(t); }, [go]);
  return <><div className="mb-3 h-4 overflow-hidden rounded-full bg-cream-2"><div className="h-full bg-cherry" style={{ width: `${Math.min(100, n * 2.2)}%` }} /></div><button className="btn btn-primary w-full !min-h-20 text-xl" onPointerDown={() => { count.current++; setN(count.current); clack(0.3, 700 + Math.min(count.current, 40) * 8); }}>{go ? 'Тисніть' : 'Почати'}</button></>;
}
function Quick({ onDone }: { onDone: (ms: number) => void }) {
  const [at, setAt] = useState(0);
  useEffect(() => { const t = setTimeout(() => setAt(performance.now()), 1200 + Math.random() * 2600); return () => clearTimeout(t); }, []);
  return <button className={`btn w-full !min-h-32 text-xl ${at ? 'btn-primary' : 'btn-ghost'}`} onPointerDown={() => onDone(at ? performance.now() - at : 9999)}>{at ? 'Тисніть' : 'Чекайте на вишню'}</button>;
}
