import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { MACHINES, type Input, type Shape } from '../game/arcade';
import { ARCADE_SETTINGS, type SoloGame } from '../game/games';
import { rpc } from '../net/api';
import type { Profile } from '../net/store';
import { useTable } from './canvas';
import { DiceTable } from './DiceTable';
import { GameScreen, Leaders } from './GameScreen';
import { GameSettings } from './GameSettings';
import { loadPrefs, savePrefs } from './gamePrefs';
import { higher, PLAYER, said } from '../game/hotseat';
import { clack, outcome } from './sound';
import { GameContext } from './gameLink';
import { Seat, Seats } from './Seat';

const STAKES = [[10, '#2f5f86'], [25, '#3f7d3a'], [50, '#b3123d']] as const;
export function Dice({ profile, busy, roll, onClose }: { profile: Profile; busy: boolean; roll: (n: number) => Promise<{ mine: number; house: number } | null>; onClose: () => void }) {
  const [res, setRes] = useState<{ mine: number; house: number; stake: number } | null>(null), [rolling, setRolling] = useState(false), [purse, setPurse] = useState(profile.wallet);
  const link = useContext(GameContext), shown = res && !rolling ? res : null;
  const play = async (n: number) => { setRolling(true); const r = await roll(n); if (r) setRes({ mine: r.mine, house: r.house, stake: n }); else setRolling(false); };
  const rest = () => { setRolling(false); setPurse(profile.wallet); if (res) outcome(res.mine > res.house ? 'won' : res.mine < res.house ? 'lost' : 'draw'); };
  return (
    <GameScreen title="Кості проти бару" onClose={onClose} voice={[]} seats={<Seats><Seat role="me" name={profile.nick || link?.me.name || 'Ви'} look={link?.me.look} score={shown?.mine ?? '–'} note={`${rolling ? purse : profile.wallet} ₴`} /><Seat role="bar" name="Бар" score={shown?.house ?? '–'} /></Seats>}>
      <div className="flex min-h-0 w-full flex-1 flex-col">
      <div className="game-table"><DiceTable roll={res} onRest={rest} /></div>
      <div className="my-3 text-center" aria-live="polite">
        <b className="text-lg">{rolling ? 'Кості котяться' : !res ? 'Більша сума забирає ставку' : res.mine > res.house ? `Виграш +${res.stake} ₴` : res.mine < res.house ? `Програш −${res.stake} ₴` : 'Нічия. Ставка ваша'}</b>
        <div className="font-bold">{res && !rolling ? `Ваші червоні кості ${res.mine}, суперника ${res.house}.` : 'Ваші кості червоні.'}</div>
      </div>
      <div className="flex justify-center gap-4 pb-4">{STAKES.map(([n, c]) => <button key={n} aria-label={`Поставити ${n} ₴`} className="poker" style={{ background: c }} disabled={busy || rolling || profile.wallet < n} onClick={() => void play(n)}><span>{n} ₴</span></button>)}</div>
      </div>
    </GameScreen>
  );
}

const KEYS: Record<string, [keyof Pick<Input, 'x' | 'y'>, number]> = { ArrowLeft: ['x', -1], KeyA: ['x', -1], ArrowRight: ['x', 1], KeyD: ['x', 1], ArrowUp: ['y', -1], KeyW: ['y', -1], ArrowDown: ['y', 1], KeyS: ['y', 1] };
const HINT = { catch: 'Ведіть кошик пальцем', snake: 'Проведіть пальцем, щоб повернути', pinball: 'Торкніться половини екрана' } as const;
const SOUND = { bump: [0.9, 1200], hit: [0.6, 1800], kick: [0.8, 320] } as const;
/** The machines are played alone, for a place on the board of records. The server times each game and pays the prize. */
export function Arcade({ kind, onPrize, onClose, onMenu }: { kind: SoloGame; onPrize: (sum: number) => void; onClose: () => void; /** Lets the player choose another game, on the same machine. */ onMenu?: () => void }) {
  const machine = useRef<ReturnType<(typeof MACHINES)[typeof kind]> | null>(null), made = useRef<Shape | null>(null), [shape, setShape] = useState<Shape>('tall'), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [end, setEnd] = useState<{ score: number; prize: number; saved: boolean } | null>(null), [score, setScore] = useState(0), [fresh, setFresh] = useState(0), [prefs, setPrefs] = useState(() => loadPrefs(kind, ARCADE_SETTINGS));
  // Two players on one device take turns on the same machine. Nothing is sent to the server: no records, no prizes.
  const two = prefs.players === '2', [pair, setPair] = useState<[number | null, number | null]>([null, null]), [seat, setSeat] = useState<0 | 1>(0), duo = useRef({ two: false, seat: 0 as 0 | 1 });
  const mid = two && pair[0] !== null && pair[1] === null, done = two && pair[0] !== null && pair[1] !== null;
  const input = useRef<Input>({ x: 0, y: 0, pointer: null, press: false, left: false, right: false }), run = useRef<string | null>(null), fingers = useRef(new Map<number, 'left' | 'right'>()), swipe = useRef<[number, number] | null>(null), fit = useRef<HTMLDivElement>(null);
  // Standing still, the screen has the shape of the room it is in; a game that has begun keeps its own.
  if (!machine.current || (!on && made.current !== shape)) { machine.current = MACHINES[kind](shape); made.current = shape; }
  const m = machine.current;
  useEffect(() => {
    const box = fit.current;
    if (!box) return;
    const look = () => setShape(box.clientWidth / Math.max(1, box.clientHeight) > 1.15 ? 'wide' : 'tall');
    const watch = new ResizeObserver(look); watch.observe(box); look();
    return () => watch.disconnect();
  }, []);
  const start = async () => {
    setBusy(true);
    const next: 0 | 1 = mid ? 1 : 0;
    duo.current = { two, seat: next }; setSeat(next); if (two && next === 0) setPair([null, null]);
    run.current = two ? null : await rpc<{ run: string }>('arcade_start', { game: kind }).then((r) => r.run, () => null);
    machine.current = MACHINES[kind](shape); made.current = shape; Object.assign(input.current, { x: 0, y: 0, pointer: null, press: false, left: false, right: false }); fingers.current.clear();
    setScore(0); setEnd(null); setBusy(false); setOn(true);
  };
  const finish = useCallback(async () => {
    const got = machine.current!.score, id = run.current; run.current = null; setOn(false);
    if (duo.current.two) { const at = duo.current.seat; setPair((p) => (at === 0 ? [got, null] : [p[0], got])); setEnd({ score: got, prize: 0, saved: false }); return; }
    const r = id ? await rpc<{ prize: number }>('arcade_finish', { run: id, score: got }).catch(() => null) : null;
    setEnd({ score: got, prize: r?.prize ?? 0, saved: !!r }); setFresh((n) => n + 1);
    if (r?.prize) onPrize(r.prize);
  }, [onPrize]);
  const over = useRef(false), paused = useRef(false);
  const { ref, at } = useTable(m.w, m.h, {}, (c, _v, dt) => {
    const g = machine.current!;
    c.save(); c.beginPath(); c.roundRect(0, 0, g.w, g.h, g.w * 0.03); c.clip();
    if (on && !paused.current && !g.over) { over.current = false; g.update(dt, input.current); if (g.sound) { const [force, pitch] = SOUND[g.sound]; if (prefs.sound !== 'off') clack(force, pitch); g.sound = null; } if (g.score !== score) setScore(g.score); }
    g.draw(c); c.restore();
    if (on && g.over && !over.current) { over.current = true; void finish(); }
  });
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const down = e.type === 'keydown', i = input.current, k = KEYS[e.code];
      if (e.code === 'Space' && on) { i.press = down; e.preventDefault(); }
      if (!k) return;
      e.preventDefault();
      if (k[0] === 'x') i[k[1] < 0 ? 'left' : 'right'] = down;
      if (down) { i[k[0]] = k[1]; i.pointer = null; } else if (i[k[0]] === k[1]) i[k[0]] = 0;
    };
    addEventListener('keydown', f); addEventListener('keyup', f);
    return () => { removeEventListener('keydown', f); removeEventListener('keyup', f); };
  }, [on]);
  const down = (e: React.PointerEvent) => {
    if (!on) return;
    e.currentTarget.setPointerCapture(e.pointerId); swipe.current = [e.clientX, e.clientY];
    const r = e.currentTarget.getBoundingClientRect(), side = e.clientX < r.left + r.width / 2 ? 'left' : 'right';
    if (kind === 'pinball') { fingers.current.set(e.pointerId, side); input.current[side] = true; } else move(e);
  };
  const move = (e: React.PointerEvent) => {
    const i = input.current, s = swipe.current;
    if (kind === 'catch') i.pointer = Math.max(22, Math.min(m.w - 22, at(e)[0]));
    else if (kind === 'snake' && s) {
      const dx = e.clientX - s[0], dy = e.clientY - s[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) { swipe.current = [e.clientX, e.clientY]; if (Math.abs(dx) > Math.abs(dy)) { i.x = Math.sign(dx); i.y = 0; } else { i.y = Math.sign(dy); i.x = 0; } }
    }
  };
  const up = (e: React.PointerEvent) => { const side = fingers.current.get(e.pointerId); fingers.current.delete(e.pointerId); swipe.current = null; if (side && ![...fingers.current.values()].includes(side)) input.current[side] = false; };
  return (
    <GameScreen title={m.title} game={kind} onPause={(p) => { paused.current = p; }} top={<div className="text-center font-black tabular-nums" aria-label={`${two ? `${PLAYER[seat]}. ` : ''}Рахунок ${score}`}>{two && <small className="block text-xs">{PLAYER[seat]}</small>}<span className="text-2xl">{score.toLocaleString('uk-UA')}</span></div>} voice={[]} onClose={onClose}>
      <div className="game-table" onPointerDown={down} onPointerMove={(e) => { if (on) move(e); }} onPointerUp={up} onPointerCancel={up}>
        <div ref={fit} className="cab-fit">
          <div className="cab" data-kind={kind} style={{ aspectRatio: `${m.w} / ${m.h}`, '--ratio': m.w / m.h } as React.CSSProperties}>
            <canvas ref={ref} role="img" aria-label={m.title} />
            {on && score === 0 && <p className="cab-hint" aria-hidden>{HINT[kind]}</p>}
            {on && kind === 'pinball' && <><span className="cab-flip" data-side="left" aria-hidden>Ліва лапка</span><span className="cab-flip" data-side="right" aria-hidden>Права лапка</span></>}
          </div>
        </div>
      </div>
      <aside className="game-side panel"><Leaders game={kind} fresh={fresh} /></aside>
      {!on && <div className="game-over sheet"><div className="panel">
        <h2 className="text-2xl font-black" role="status">{done ? said(higher(pair[0]!, pair[1]!)) : mid ? `${PLAYER[0]}: ${pair[0]!.toLocaleString('uk-UA')}` : end && !two ? `Рахунок ${end.score.toLocaleString('uk-UA')}` : m.title}</h2>
        <p className="my-2 font-semibold">{done ? `${PLAYER[0]}: ${pair[0]!.toLocaleString('uk-UA')} · ${PLAYER[1]}: ${pair[1]!.toLocaleString('uk-UA')}` : mid ? `Передайте пристрій. Тепер грає ${PLAYER[1]}.` : two ? `${m.help}. Грають по черзі: ${PLAYER[0]}, потім ${PLAYER[1]}. Без призу й рекордів.` : end ? (end.saved ? 'Результат збережено в таблиці' : 'Результат не збережено. Немає зв’язку') : `${m.help}.`}</p>
        {!mid && <div className="mb-3 text-left"><GameSettings settings={ARCADE_SETTINGS} value={prefs} onChange={(id, v) => { if (id === 'players') setPair([null, null]); setPrefs((o) => { const next = { ...o, [id]: v }; savePrefs(kind, next); return next; }); }} /></div>}
        <button className="btn btn-primary mb-2 w-full" disabled={busy} autoFocus onClick={() => void start()}>{busy ? 'Запускаємо…' : two ? (done ? 'Ще раз' : mid ? `${PLAYER[1]}: грати` : `${PLAYER[0]}: грати`) : end ? 'Ще раз' : 'Грати'}</button>
        {onMenu && <button className="btn btn-ghost mb-2 w-full" onClick={onMenu}>Обрати іншу гру</button>}
        {!two && <details className="leaders-fold min-[1000px]:hidden"><summary>Рекорди</summary><Leaders game={kind} fresh={fresh} /></details>}
      </div></div>}
    </GameScreen>
  );
}
