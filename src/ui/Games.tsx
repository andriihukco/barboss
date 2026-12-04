import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { H, MACHINES, W, type Input } from '../game/arcade';
import { COLS, drop, emptyFour, fourMove, fourWinner } from '../game/boards';
import { REWARDS } from '../game/content';
import { npcMove, winner, type Cell } from '../game/logic';
import type { Profile } from '../net/store';
import { DiceTable, type Roll } from './DiceTable';
import { Modal } from './Modals';

export function TicTacToe({ onWin, onClose }: { onWin: () => void; onClose: () => void }) {
  const [b, setB] = useState<Cell[]>(Array(9).fill(null));
  const w = winner(b);
  const play = (i: number) => {
    if (b[i] || w) return;
    const n = [...b]; n[i] = 'X';
    if (winner(n) === 'X') onWin(); else if (!winner(n)) n[npcMove(n)] = 'O';
    setB(n);
  };
  return (
    <Modal screen title="Хрестики-нулики" onClose={onClose}>
      <div className="board mx-auto grid w-72 grid-cols-3 gap-1.5 p-4">{b.map((c, i) => <button key={i} aria-label={`Клітинка ${i + 1}${c ? `: ${c}` : ''}`} onClick={() => play(i)} className="grid aspect-square place-items-center rounded-lg bg-black/25 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)]">{c === 'X' ? <span className="piece-x" /> : c === 'O' ? <span className="piece-o" /> : null}</button>)}</div>
      <div className="mt-4 text-center font-bold">{w === 'X' ? `Перемога! +${REWARDS.ttt_win} ₴` : w === 'O' ? 'Цього разу програш' : w === 'draw' ? 'Нічия' : `Перемога приносить ${REWARDS.ttt_win} ₴`}</div>
      {w && <button className="btn btn-primary mt-3 w-full" onClick={() => setB(Array(9).fill(null))}>Ще раз</button>}
    </Modal>
  );
}

const STAKES = [[10, '#2f5f86'], [25, '#3f7d3a'], [50, '#b3123d']] as const;
export function Dice({ profile, busy, roll, onClose }: { profile: Profile; busy: boolean; roll: (n: number) => Promise<Roll | null>; onClose: () => void }) {
  const [res, setRes] = useState<Roll | null>(null), [rolling, setRolling] = useState(false), [purse, setPurse] = useState(profile.wallet);
  const play = async (n: number) => { setRolling(true); const r = await roll(n); if (r) setRes({ mine: r.mine, house: r.house }); else setRolling(false); };
  return (
    <Modal screen title="Кості" onClose={onClose}>
      <DiceTable roll={res} onRest={() => { setRolling(false); setPurse(profile.wallet); }} />
      <div className="my-3 text-center" aria-live="polite">
        <b className="text-lg">{rolling ? 'Кості котяться…' : !res ? 'Більша сума виграє' : res.mine > res.house ? 'Ви виграли!' : res.mine < res.house ? 'Ви програли' : 'Нічия'}</b>
        <div className="font-bold">{res && !rolling ? `Ваші червоні: ${res.mine}. Суперник: ${res.house}.` : 'Ваші кості червоні.'} У гаманці {rolling ? purse : profile.wallet} ₴</div>
      </div>
      <div className="flex justify-center gap-4 pb-4">{STAKES.map(([n, c]) => <button key={n} aria-label={`Поставити ${n} ₴`} className="poker" style={{ background: c }} disabled={busy || rolling || profile.wallet < n} onClick={() => void play(n)}><span>{n} ₴</span></button>)}</div>
    </Modal>
  );
}

export function Four({ onWin, onClose }: { onWin: () => void; onClose: () => void }) {
  const [b, setB] = useState(emptyFour), w = fourWinner(b);
  const play = (c: number) => {
    if (w) return;
    const mine = drop(b, c, 1);
    if (!mine) return;
    const end = fourWinner(mine);
    if (end === 1) onWin();
    setB(end ? mine : drop(mine, fourMove(mine), 2)!);
  };
  return (
    <Modal screen title="Чотири в ряд" onClose={onClose}>
      <div className="mx-auto grid w-full max-w-[350px] grid-cols-7 gap-1.5 rounded-2xl bg-gradient-to-b from-[#3f7cb0] to-[#244d72] p-2.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_6px_14px_rgba(0,0,0,0.35)]">
        {b.map((v, i) => <button key={i} aria-label={`Стовпець ${(i % COLS) + 1}`} onClick={() => play(i % COLS)} className="relative aspect-square overflow-hidden rounded-full bg-[#14293c] shadow-[inset_0_3px_6px_rgba(0,0,0,0.6)]">{v > 0 && <span className="disc" style={{ '--c': v === 1 ? '#c21a45' : '#e8b040', '--from': `${-110 * (Math.floor(i / COLS) + 1)}%` } as React.CSSProperties} />}</button>)}
      </div>
      <p className="mt-4 text-center font-bold">{w === 1 ? `Перемога! +${REWARDS.four_win} ₴` : w === 2 ? 'Цього разу програш' : w === 3 ? 'Нічия' : 'Ваші фішки червоні. Натисніть стовпець.'}</p>
      {w > 0 && <button className="btn btn-primary mt-3 w-full" onClick={() => setB(emptyFour())}>Ще раз</button>}
    </Modal>
  );
}

export function Arcade({ kind, onWin, onClose }: { kind: keyof typeof MACHINES; onWin: () => void; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), [round, setRound] = useState(0), [end, setEnd] = useState<{ score: number; won: boolean } | null>(null);
  const input = useRef<Input>({ x: 0, y: 0, pointer: null, press: false }), info = useRef(MACHINES[kind]()).current, win = useRef(onWin);
  win.current = onWin;
  useEffect(() => {
    const m = MACHINES[kind](), c = ref.current!.getContext('2d')!, i = input.current; let raf = 0, last = 0, paid = false;
    Object.assign(i, { x: 0, y: 0, pointer: null });
    const keys: Record<string, [keyof Pick<Input, 'x' | 'y'>, number]> = { ArrowLeft: ['x', -1], KeyA: ['x', -1], ArrowRight: ['x', 1], KeyD: ['x', 1], ArrowUp: ['y', -1], KeyW: ['y', -1], ArrowDown: ['y', 1], KeyS: ['y', 1] };
    const on = (e: KeyboardEvent) => { const k = keys[e.code]; if (!k) return; e.preventDefault(); if (e.type === 'keydown') { i[k[0]] = k[1]; i.pointer = null; } else if (i[k[0]] === k[1]) i[k[0]] = 0; };
    addEventListener('keydown', on); addEventListener('keyup', on);
    const loop = (t: number) => {
      const dt = Math.min(0.04, (t - last) / 1000 || 0); last = t;
      m.update(dt, i); m.draw(c);
      c.fillStyle = '#fff'; c.font = '900 18px Nunito, sans-serif'; c.textAlign = 'left'; c.fillText(`${m.score} / ${m.goal}`, 10, 21);
      if (m.score >= m.goal && !paid) { paid = true; win.current(); }
      if (m.over) setEnd({ score: m.score, won: paid }); else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', on); removeEventListener('keyup', on); };
  }, [kind, round]);
  const pad = (label: string, name: string, k: 'x' | 'y', v: number) => <button aria-label={name} className="btn btn-ghost !px-0 text-xl" onPointerDown={() => { input.current[k] = v; input.current.pointer = null; }} onPointerUp={() => { input.current[k] = 0; }} onPointerLeave={() => { input.current[k] = 0; }}>{label}</button>;
  return (
    <Modal screen title={info.title} onClose={onClose}>
      <p className="mb-2 text-sm font-bold">{info.help}. Приз {REWARDS.arcade} ₴.</p>
      <div className="relative mx-auto w-[min(300px,100%)] rounded-2xl bg-[#2b2346] p-3">
        <canvas ref={ref} width={W} height={H} className="w-full touch-none rounded-lg" onPointerMove={(e) => { if (kind !== 'catch') return; const r = e.currentTarget.getBoundingClientRect(); input.current.pointer = ((e.clientX - r.left) / r.width) * W; }} />
        {end && <div className="absolute inset-3 grid place-content-center gap-3 rounded-lg bg-black/75 text-center text-white"><b className="text-2xl">{end.won ? 'Перемога!' : 'Кінець гри'}</b><span>Рахунок {end.score}</span><button className="btn btn-primary" onClick={() => { setEnd(null); setRound(round + 1); }}>Ще раз</button></div>}
      </div>
      <div className={`mx-auto mt-3 grid w-[min(300px,100%)] gap-2 ${kind === 'snake' ? 'grid-cols-4' : 'grid-cols-2'}`}>{pad('←', 'Ліворуч', 'x', -1)}{kind === 'snake' && <>{pad('↑', 'Вгору', 'y', -1)}{pad('↓', 'Вниз', 'y', 1)}</>}{pad('→', 'Праворуч', 'x', 1)}</div>
    </Modal>
  );
}
