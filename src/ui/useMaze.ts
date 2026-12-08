import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { depthOf, FIND, mazeDay, type FindKind } from '../game/maze';
import type { Hall, MazeFound, MazeMark } from '../net/hall';
import type { Friend, Profile } from '../net/store';
import type { Engine, GameEvent } from '../scene/Engine';
import type { MazeFriend, MazeToast } from './MazeHud';
import { sparkle } from './sound';

/** Today's counts on this device, corrected by every answer of the server (it keeps the real ones). */
const DAY_KEY = 'bb-maze-day';
const readDay = (): { day: number; finds: number; stars: number } => {
  try { const d = JSON.parse(localStorage.getItem(DAY_KEY) ?? '') as { day: number; finds: number; stars: number }; if (d.day === mazeDay()) return d; } catch { /* nothing saved */ }
  return { day: mazeDay(), finds: 0, stars: 0 };
};
const GO_ERRORS: Record<string, string> = { not_here: 'Друга вже немає в Задзеркаллі', not_friend: 'Піти можна лише до друзів' };

/** Everything the maze panel shows: room, finds of the day, the last find, friends in the maze. Events come from the engine and the hall. */
export function useMaze(engine: RefObject<Engine | null>, hall: RefObject<Hall | null>, friends: Friend[] | null, setProfile: Dispatch<SetStateAction<Profile | null>>) {
  const [on, setOn] = useState(false), [depth, setDepth] = useState(0), [day, setDay] = useState(readDay);
  const [toast, setToast] = useState<MazeToast | null>(null), [marks, setMarks] = useState<MazeMark[]>([]), [list, setList] = useState<MazeFriend[]>([]);
  const [going, setGoing] = useState<string | null>(null), [error, setError] = useState('');
  const hide = useRef(0), names = useRef(new Map<string, FindKind>());
  const show = useCallback((t: MazeToast, ms = 2600) => { setToast(t); clearTimeout(hide.current); hide.current = window.setTimeout(() => setToast(null), ms); }, []);

  /** The engine's maze events; false when the event is not the maze's. */
  const onEvent = useCallback((e: GameEvent): boolean => {
    if (e.type === 'maze') { setOn(e.on); setDepth(0); setMarks([]); setError(''); setGoing(null); if (e.on) setDay(readDay()); return true; }
    if (e.type === 'mazeRoom') { setDepth(depthOf(e)); return true; }
    if (e.type === 'mazeFind') { names.current.set(e.id, e.kind); show({ name: FIND[e.kind].name, color: FIND[e.kind].color, state: 'wait' }, 6000); return true; }
    return false;
  }, [show]);

  useEffect(() => {
    const found = (ev: Event) => {
      const m = (ev as CustomEvent<MazeFound>).detail, kind = (m.kind ?? names.current.get(m.id)) as FindKind | undefined, info = kind ? FIND[kind] : null;
      if (typeof m.today === 'number') { const d = { day: mazeDay(), finds: m.today, stars: m.todayStars ?? 0 }; localStorage.setItem(DAY_KEY, JSON.stringify(d)); setDay(d); }
      if (m.state === 'ok' && (m.stars !== undefined || m.finds)) setProfile((p) => (p ? { ...p, stars: m.stars ?? p.stars, finds: m.finds ?? p.finds } : p));
      // A rare find taken by somebody else in the room pays this player too: it comes without a question, so it is told the same way.
      if (!info) return;
      if (m.state === 'ok') sparkle(info.shared);
      show({ name: info.name, color: info.color, state: m.state, got: m.got });
    };
    const marked = (ev: Event) => setMarks((ev as CustomEvent<MazeMark[]>).detail);
    const went = (ev: Event) => { setGoing(null); setError(GO_ERRORS[(ev as CustomEvent<string>).detail] ?? 'Не вдалося дійти'); setTimeout(() => setError(''), 4000); };
    addEventListener('bb-maze-find', found); addEventListener('bb-maze-marks', marked); addEventListener('bb-maze-go', went);
    return () => { removeEventListener('bb-maze-find', found); removeEventListener('bb-maze-marks', marked); removeEventListener('bb-maze-go', went); };
  }, [setProfile, show]);

  // The friends' rooms and arrows follow the hero and the camera, twice a second.
  useEffect(() => {
    if (!on) return setList([]);
    const mine = new Set((friends ?? []).filter((f) => f.state === 'yes').map((f) => f.nick));
    const tick = () => {
      const at = engine.current?.mazeWhere();
      if (!at) return;
      setList(marks.filter((k) => mine.has(k.name)).map((k) => {
        const di = k.i - at.i, dj = k.j - at.j;
        return { id: k.id, name: k.name, rooms: Math.abs(di) + Math.abs(dj), turn: di || dj ? -(Math.atan2(di, dj) - at.yaw) : 0 };
      }));
      if (going) { const g = marks.find((k) => k.id === going); if (g && Math.abs(g.i - at.i) + Math.abs(g.j - at.j) <= 1) setGoing(null); }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [on, marks, friends, engine, going]);

  const go = useCallback((id: string) => { setError(''); setGoing(id); hall.current?.mazeGo(id); setTimeout(() => setGoing((g) => (g === id ? null : g)), 5000); }, [hall]);
  return { on, onEvent, hud: { depth, finds: day.finds, stars: day.stars, toast, friends: list, going, error, onGo: go } };
}
