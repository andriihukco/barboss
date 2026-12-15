import { useEffect, useRef, useState } from 'react';
import { CAPS, DASH, NITRO } from '../game/cityDrive';
import type { RideView } from '../scene/CityRide';
import { cityMap as ink, color, font, glass, radius } from './tokens';

const FROM = 135, SWEEP = 270;
const at = (deg: number, r: number): string => { const a = (deg * Math.PI) / 180; return `${(60 + Math.cos(a) * r).toFixed(2)} ${(60 + Math.sin(a) * r).toFixed(2)}`; };
const arc = (r: number): string => `M ${at(FROM, r)} A ${r} ${r} 0 1 1 ${at(FROM + SWEEP, r)}`;
/** The end of the dial: what the vehicle can do with the button and the nitro together, in round numbers. */
export const dialOf = (kmh: number, bottles = 0): number => Math.min(Math.round(CAPS[bottles] * 3.6), Math.ceil((kmh * DASH * NITRO * Math.max(1, bottles)) / 20) * 20);

/** The speedometer: kilometres an hour, the outer ring for the speed and the inner one for what is left of the speed-up. */
export function Speedometer({ ride, size = 112, bottles = 0 }: { ride: () => RideView | null; size?: number; /** Bottles of nitro that burn: the dial grows with them. */ bottles?: number }) {
  const num = useRef<SVGTextElement>(null), hand = useRef<SVGPathElement>(null), tank = useRef<SVGPathElement>(null), root = useRef<SVGSVGElement>(null), live = useRef(ride); live.current = ride;
  const dial = dialOf(ride()?.kmh ?? 30, bottles);
  useEffect(() => {
    let id = 0, said = 0;
    const frame = (t: number) => {
      id = requestAnimationFrame(frame); const v = live.current(); if (!v) return;
      const kmh = Math.abs(v.speed) * 3.6;
      num.current!.textContent = String(Math.round(kmh)); hand.current!.style.strokeDasharray = `${Math.min(1, kmh / dial)} 2`; hand.current!.style.stroke = kmh > v.kmh * DASH + 3 ? ink.nitro : kmh > v.kmh + 2 ? ink.dash : color.cream;
      tank.current!.style.strokeDasharray = `${v.charge} 2`; tank.current!.style.opacity = v.cool > 0 ? '0.4' : '1';
      if (t - said > 1000) { said = t; root.current!.setAttribute('aria-label', `Швидкість ${Math.round(kmh)} кілометрів на годину`); }
    };
    id = requestAnimationFrame(frame); return () => cancelAnimationFrame(id);
  }, [dial]);
  return (
    <svg ref={root} role="img" aria-label="Швидкість" viewBox="0 0 120 120" width={size} height={size} style={{ ...glass.bar, borderRadius: radius.round, fontFamily: font.family, display: 'block' }}>
      <path d={arc(52)} fill="none" stroke="rgba(255, 243, 224, 0.2)" strokeWidth="7" strokeLinecap="round" />
      <path ref={hand} d={arc(52)} pathLength={1} fill="none" stroke={color.cream} strokeWidth="7" strokeDasharray="0 2" />
      <path d={arc(43)} fill="none" stroke="rgba(255, 243, 224, 0.14)" strokeWidth="4" strokeLinecap="round" />
      <path ref={tank} d={arc(43)} pathLength={1} fill="none" stroke={ink.dash} strokeWidth="4" strokeDasharray="1 2" />
      <text ref={num} x="60" y="68" textAnchor="middle" fill="#fff" fontSize="34" fontWeight={font.weight.heavy} style={{ fontVariantNumeric: 'tabular-nums' }}>0</text>
      <text x="60" y="84" textAnchor="middle" fill="#fff" fontSize="12" fontWeight={font.weight.strong}>км/год</text>
      <text x="60" y="108" textAnchor="middle" fill="rgba(255,255,255,0.8)" fontSize="11">{dial}</text>
    </svg>
  );
}

/** Gets on or off what is there. It is on the screen only when there is something to do, and says what. */
export function ActionButton({ text, hint, onPress }: { text: string; /** The key, where there is a keyboard. */ hint?: string; onPress: () => void }) {
  return (
    <button type="button" onClick={onPress} className="pointer-events-auto hover:brightness-125 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:animate-[city-in_.15s_ease-out]"
      style={{ ...glass.bar, minHeight: 48, padding: '0 18px', borderRadius: radius.control, border: `2px solid ${color.cream}`, fontFamily: font.family, fontSize: font.size.body, fontWeight: font.weight.strong, color: '#fff', cursor: 'pointer', whiteSpace: 'nowrap', touchAction: 'manipulation' }}>
      {text}{hint && <span aria-hidden style={{ marginLeft: 10, padding: '2px 7px', borderRadius: 6, background: color.cream, color: color.wood, fontSize: font.size.small }}>{hint}</span>}
    </button>
  );
}

/** Hold to go faster. Full: amber ring. Held: pressed, the ring runs out. Emptied: grey, with the seconds until it works again. */
export function DashButton({ ride, onHold, hint, size = 84 }: { ride: () => RideView | null; onHold: (on: boolean) => void; /** The key on a keyboard, shown where there is one. */ hint?: string; size?: number }) {
  const [cool, setCool] = useState(0), [held, setHeld] = useState(false), ring = useRef<SVGCircleElement>(null), live = useRef({ ride, onHold }); live.current = { ride, onHold };
  useEffect(() => {
    let id = 0; const frame = () => { id = requestAnimationFrame(frame); const v = live.current.ride(); if (!v) return; ring.current!.style.strokeDasharray = `${v.charge} 2`; setCool(Math.ceil(v.cool)); };
    id = requestAnimationFrame(frame); return () => { cancelAnimationFrame(id); live.current.onHold(false); };
  }, []);
  const hold = (on: boolean) => { setHeld(on); onHold(on); }, off = cool > 0;
  return (
    <button type="button" className="pointer-events-auto hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-transform" aria-disabled={off} aria-pressed={held} aria-label={off ? `Розгін, готовий за ${cool} с` : 'Тримай, щоб розігнатись'}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true); }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onLostPointerCapture={() => hold(false)} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') hold(false); }} onBlur={() => hold(false)}
      style={{ ...glass.bar, position: 'relative', width: size, height: size, padding: 0, borderRadius: radius.round, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', cursor: off ? 'default' : 'pointer', transform: held && !off ? 'scale(0.94)' : undefined, background: held && !off ? 'rgba(160, 84, 12, 0.85)' : glass.bar.background, fontFamily: font.family, color: off ? 'rgba(255,255,255,0.75)' : '#fff' }}>
      <svg viewBox="0 0 84 84" aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
        <circle cx="42" cy="42" r="38" fill="none" stroke="rgba(255, 243, 224, 0.2)" strokeWidth="5" />
        <circle ref={ring} cx="42" cy="42" r="38" pathLength={1} fill="none" stroke={off ? '#9c968c' : ink.dash} strokeWidth="5" strokeDasharray="1 2" />
      </svg>
      <span aria-hidden style={{ position: 'relative', display: 'grid', justifyItems: 'center', gap: 2 }}>
        {off ? <b style={{ fontSize: font.size.display, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{cool}</b> : <svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 5l8 7-8 7zM12 5l8 7-8 7z" fill="currentColor" /></svg>}
        <span style={{ fontSize: font.size.caption, fontWeight: font.weight.strong }}>{hint && !off ? hint : 'Розгін'}</span>
      </span>
    </button>
  );
}
