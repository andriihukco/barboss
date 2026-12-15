import { useEffect, useRef, useState } from 'react';
import type { RideView } from '../scene/CityRide';
import { cityMap as ink, color, font, glass, radius, space, TOUCH } from './tokens';

const KEY = 'barboss.city.coins';
const read = (): number => { try { return Math.max(0, Number(localStorage.getItem(KEY)) || 0); } catch { return 0; } };
const save = (n: number): void => { try { localStorage.setItem(KEY, String(n)); } catch { /* private mode: the record lives for this ride */ } };

/** The coins of this ride and the best ride on this device. `beaten` turns true once, when the old record is passed. */
export function useCoinRecord(count: number): { record: number; beaten: boolean } {
  const [before] = useState(read), record = Math.max(before, count);
  useEffect(() => { if (count > before) save(count); }, [count, before]);
  return { record, beaten: before > 0 && count > before };
}

/** How many coins are taken on this ride. The number jumps a little with each one. */
export function CoinCounter({ count, record, beaten, small }: { count: number; record: number; beaten: boolean; small?: boolean }) {
  return (
    <div role="img" aria-label={`Монети за поїздку: ${count}. Рекорд: ${record}`} style={{ ...glass.bar, borderRadius: radius.control, height: TOUCH, padding: `0 ${small ? space.sm : space.md}px`, display: 'inline-flex', alignItems: 'center', gap: small ? space.xs : space.sm, fontFamily: font.family, color: '#fff' }}>
      <svg viewBox="0 0 24 24" width={small ? 18 : 22} height={small ? 18 : 22} aria-hidden><circle cx="12" cy="12" r="10" fill={color.gold} stroke={color.wood} strokeWidth="2" /><circle cx="12" cy="12" r="5.5" fill="none" stroke={color.wood} strokeWidth="2" /></svg>
      <b key={count} className={count ? 'motion-safe:animate-[coin-in_.18s_ease-out]' : undefined} style={{ fontSize: small ? font.size.body : font.size.title, fontVariantNumeric: 'tabular-nums' }}>{count}</b>
      {!small && record > 0 && <span style={{ fontSize: font.size.small, fontWeight: font.weight.strong, color: beaten ? color.gold : 'rgba(255,255,255,0.85)' }}>{beaten ? 'Новий рекорд' : `Рекорд ${record}`}</span>}
    </div>
  );
}

/** Two buttons to hold while flying, with the height between them. At the top or over the ground the flight just stops there. */
export function LiftButtons({ ride, onLift, keys }: { ride: () => RideView | null; onLift: (way: number) => void; /** The keys are named where there is a keyboard. */ keys?: boolean }) {
  const [held, setHeld] = useState(0), num = useRef<HTMLSpanElement>(null), live = useRef({ ride, onLift }); live.current = { ride, onLift };
  useEffect(() => {
    let id = 0; const frame = () => { id = requestAnimationFrame(frame); const v = live.current.ride(); if (v && num.current) num.current.textContent = `${Math.round(v.y)} м`; };
    id = requestAnimationFrame(frame); return () => { cancelAnimationFrame(id); live.current.onLift(0); };
  }, []);
  const now = useRef(0), hold = (way: number) => { now.current = way; setHeld(way); onLift(way); };
  // Only the button that is held lets go: the other one loses its focus a moment after this one is pressed.
  const drop = (way: number) => { if (now.current === way) hold(0); };
  const button = (way: 1 | -1) => (
    <button type="button" className="pointer-events-auto hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-transform" aria-pressed={held === way} aria-label={way > 0 ? 'Тримай, щоб летіти вище' : 'Тримай, щоб летіти нижче'}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(way); }} onPointerUp={() => drop(way)} onPointerCancel={() => drop(way)} onLostPointerCapture={() => drop(way)} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(way); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') drop(way); }} onBlur={() => drop(way)}
      style={{ ...glass.bar, width: 64, height: TOUCH, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: space.xs, borderRadius: radius.control, border: `2px solid ${held === way ? '#fff' : ink.fly}`, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', cursor: 'pointer', transform: held === way ? 'scale(0.94)' : undefined, fontFamily: font.family, fontSize: font.size.small, fontWeight: font.weight.strong, color: '#fff' }}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d={way > 0 ? 'M12 5l8 12H4z' : 'M12 19l8-12H4z'} fill="currentColor" /></svg>
      {keys && <span aria-hidden>{way > 0 ? 'R' : 'F'}</span>}
    </button>
  );
  return (
    <div role="group" aria-label="Висота польоту" style={{ display: 'grid', justifyItems: 'center', gap: 2 }}>
      {button(1)}
      <span ref={num} style={{ color: '#fff', fontFamily: font.family, fontSize: font.size.small, fontWeight: font.weight.strong, fontVariantNumeric: 'tabular-nums', textShadow: '0 1px 4px #000' }}>0 м</span>
      {button(-1)}
    </div>
  );
}
