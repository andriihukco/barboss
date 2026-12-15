import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Stick } from './Stick';
import { BigMap, MiniMap, useCityNav } from './CityNav';
import { ActionButton, DashButton, Speedometer } from './CityDash';
import { CoinCounter, LiftButtons, useCoinRecord } from './CityCoins';
import type { At } from '../game/cityMap';
import type { RideView } from '../scene/CityRide';
import { cityArrive } from './citySound';
import { BOOSTS, type ActiveBoost, type BoostKind } from '../game/cityBoosts';
import { cityMap, color, font, glass, layer, radius, raid, space, TOUCH } from './tokens';

export interface CityRideHudProps {
  loading: boolean;
  failedTiles: [number, number][];
  atBoundary: boolean;
  /** Boosts that work now, with the milliseconds left; a new list comes every second. */
  boosts?: ActiveBoost[];
  /** True when running on a touch device; shows the joystick. */
  touch?: boolean;
  /** Where the rider is and how they go, read every frame. */
  ride: () => RideView | null;
  /** The name over the way in. */
  city?: string;
  /** The place set on the map, for the beam in the street; null when there is none. */
  onGoal: (at: At | null) => void;
  onDash: (on: boolean) => void;
  /** Get on, or get off: what `ride().action` says. */
  onUse: () => void;
  /** Higher (1), lower (-1) or neither (0), while flying. */
  onLift: (way: number) => void;
  /** The coins still lying within `reach` metres of the rider, for the round map. */
  coinsNear?: (reach: number) => readonly At[];
  onSkip: () => void;
  onExit: () => void;
  onRetry: (tz: number, tx: number) => void;
  onStick: (x: number, y: number) => void;
}

/** The same colours as on the street (scene/cityBoostView.ts). */
const BOOST_COLOR: Record<BoostKind, string> = { turbo: cityMap.nitro, fly: cityMap.fly, giant: raid.hp, ghost: cityMap.ghost };

const LOAD_TIMEOUT_MS = 5_000;
const BOUNDARY_SHOW_MS = 1_500, ARRIVED_MS = 2_500, TITLE_MS = 2_600;
const edge = (side: string, n: number = space.lg): string => `max(${n}px, env(safe-area-inset-${side}))`;

const chipBase: CSSProperties = {
  ...glass.chip,
  borderRadius: radius.round,
  padding: `${space.xs}px ${space.md}px`,
  fontSize: font.size.small,
  fontFamily: font.family,
  color: '#fff',
  display: 'inline-flex',
  alignItems: 'center',
  gap: space.sm,
};

const retryBtnStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  color: color.gold,
  fontFamily: font.family,
  fontSize: font.size.small,
  fontWeight: font.weight.strong,
  cursor: 'pointer',
  padding: 0,
  minHeight: 24,
};

export function CityRideHud({ loading, failedTiles, atBoundary, boosts = [], touch, ride, city = 'Київ', onGoal, onDash, onUse, onLift, coinsNear, onSkip, onExit, onRetry, onStick }: CityRideHudProps) {
  // --- loading timeout ---
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  useEffect(() => {
    setLoadTimedOut(false);
    if (!loading) return;
    const id = setTimeout(() => setLoadTimedOut(true), LOAD_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [loading]);

  // --- boundary flash (edge-triggered) ---
  const [showBoundary, setShowBoundary] = useState(false);
  const prevBoundary = useRef(false);
  const boundaryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (atBoundary && !prevBoundary.current) {
      setShowBoundary(true);
      if (boundaryTimer.current) clearTimeout(boundaryTimer.current);
      boundaryTimer.current = setTimeout(() => setShowBoundary(false), BOUNDARY_SHOW_MS);
    }
    prevBoundary.current = atBoundary;
  }, [atBoundary]);
  useEffect(() => () => { if (boundaryTimer.current) clearTimeout(boundaryTimer.current); }, []);

  // --- the way in: only the name of the city and a way to skip it ---
  const [intro, setIntro] = useState(() => !!ride()?.intro), [title, setTitle] = useState(true), [coins, setCoins] = useState(() => ride()?.coins ?? 0), [action, setAction] = useState(() => ride()?.action ?? null);
  const { record, beaten } = useCoinRecord(coins), [hail, setHail] = useState(false);
  useEffect(() => { if (!beaten) return; setHail(true); const t = setTimeout(() => setHail(false), ARRIVED_MS); return () => clearTimeout(t); }, [beaten]);
  const live = useRef(ride); live.current = ride;
  useEffect(() => { const id = setInterval(() => { const v = live.current(); setIntro(!!v?.intro); if (v) { setCoins(v.coins); setAction(v.action); } }, 100), t = setTimeout(() => setTitle(false), TITLE_MS); return () => { clearInterval(id); clearTimeout(t); }; }, []);

  // --- the navigator ---
  const [arrived, setArrived] = useState(false), [open, setOpen] = useState(false);
  const nav = useCityNav(ride, onGoal, () => { setArrived(true); cityArrive(); });
  useEffect(() => { if (!arrived) return; const t = setTimeout(() => setArrived(false), ARRIVED_MS); return () => clearTimeout(t); }, [arrived]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !document.querySelector('[role=dialog]')) setOpen(true); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);

  const hasFailed = failedTiles.length > 0;
  // Small screens get a smaller map, so the street stays in sight.
  const mini = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600 ? 116 : 168;

  const name = (title || (intro && loading)) && (
    <div role="status" style={{ position: 'absolute', left: 0, right: 0, top: '30%', textAlign: 'center', color: '#fff', fontFamily: font.family, textShadow: '0 2px 6px rgba(20, 16, 12, 0.55), 0 2px 26px rgba(20, 16, 12, 0.8)' }}>
      <div className="motion-safe:animate-[city-in_.7s_ease-out]" style={{ fontSize: 'clamp(56px, 14vw, 120px)', fontWeight: font.weight.heavy, lineHeight: 1 }}>{city}</div>
      <div style={{ fontSize: font.size.title, fontWeight: font.weight.strong, marginTop: space.sm }}>Вільна їзда містом</div>
    </div>
  );
  if (intro) return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: layer.hud }} aria-label="Місто">
      {name}
      <button type="button" className="pointer-events-auto hover:brightness-125 active:scale-95 focus-visible:outline-2 focus-visible:outline-white" onClick={onSkip} style={{ ...glass.bar, position: 'absolute', right: edge('right', space.xl), bottom: edge('bottom', space.xl), minHeight: TOUCH, padding: `0 ${space.xl}px`, borderRadius: radius.control, fontFamily: font.family, fontSize: font.size.body, fontWeight: font.weight.strong, cursor: 'pointer' }}>Пропустити</button>
    </div>
  );

  return (
    <>
    <div
      className="absolute inset-0 pointer-events-none motion-safe:animate-[city-in_.4s_ease-out]"
      style={{ zIndex: layer.hud }}
      aria-label="Місто"
    >
      {name}
      {/* Attribution: always in sight, as the map's licence asks */}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="pointer-events-auto" style={{ position: 'absolute', left: edge('left', space.md), bottom: `max(2px, env(safe-area-inset-bottom))`, color: '#fff', fontFamily: font.family, fontSize: font.size.caption, lineHeight: '20px', textDecoration: 'none', textShadow: '0 1px 3px #000' }} aria-label="Дані карти: OpenStreetMap contributors">© OpenStreetMap contributors</a>

      <div style={{ position: 'absolute', left: edge('left'), top: edge('top') }}><MiniMap ride={ride} nav={nav} size={mini} coinsNear={coinsNear} onOpen={() => setOpen(true)} /></div>

      <div style={{ position: 'absolute', left: `calc(${edge('left')} + ${mini + space.sm}px)`, top: edge('top') }}><CoinCounter count={coins} record={record} beaten={beaten} small={mini < 120} /></div>

      {/* Beside the map and under the exit: what is loading or failed, and the boosts that work now */}
      <div style={{ position: 'absolute', left: `calc(${edge('left')} + ${mini + space.lg}px)`, right: edge('right'), top: `calc(${edge('top')} + ${TOUCH + space.sm}px)`, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: space.sm }}>
      {(loading && loadTimedOut || hasFailed) && (
        <>
          {hasFailed ? (
            <span role="alert" className="pointer-events-auto" style={{ ...chipBase, ...glass.bar }}>
              Немає зв'язку.&nbsp;
              <button
                type="button"
                style={retryBtnStyle}
                onClick={() => { for (const [tz, tx] of failedTiles) onRetry(tz, tx); }}
              >
                Повторити
              </button>
            </span>
          ) : (
            <span role="alert" className="pointer-events-auto" style={{ ...chipBase, ...glass.bar }}>
              Немає відповіді.&nbsp;
              <button
                type="button"
                style={retryBtnStyle}
                onClick={() => setLoadTimedOut(false)}
              >
                Повторити
              </button>
            </span>
          )}
        </>
      )}
          {boosts.map(({ kind, left, level = 1 }) => (
            <div key={kind} role="status" aria-label={`${BOOSTS[kind].name}${level > 1 ? ` ×${level}` : ''} діє`} style={{ ...glass.bar, border: `2px solid ${BOOST_COLOR[kind]}`, boxShadow: `0 0 18px ${BOOST_COLOR[kind]}`, borderRadius: radius.control, padding: `${space.xs}px ${space.sm}px ${space.sm}px`, color: '#fff', fontFamily: font.family, width: kind === 'turbo' ? 116 : 98 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: space.xs, fontSize: font.size.small, fontWeight: font.weight.strong }}>
                <span>{BOOSTS[kind].name}{level > 1 && ` ×${level}`}</span>
                <span aria-hidden style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.ceil(left / 1000)} с</span>
              </div>
              <div aria-hidden style={{ height: 4, marginTop: space.xs, borderRadius: radius.round, background: 'rgba(255, 243, 224, 0.2)', overflow: 'hidden' }}>
                <div className="motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear" style={{ height: '100%', width: `${Math.min(100, (Math.max(0, left - 1000) / (BOOSTS[kind].ms - 1000)) * 100)}%`, background: BOOST_COLOR[kind] }} />
              </div>
            </div>
          ))}
      </div>

      {/* Boundary chip — mid-screen */}
      {(showBoundary || arrived || hail) && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style={{
            position: 'absolute',
            top: '40%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            ...chipBase,
            ...glass.bar,
          }}
        >
          {showBoundary ? 'Межа міста' : arrived ? 'Приїхали до точки' : 'Новий рекорд монет'}
        </div>
      )}

      {/* The way out: top right, away from the thumb that speeds up */}
      <button type="button" className="pointer-events-auto hover:brightness-125 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={onExit}
        style={{ ...glass.bar, position: 'absolute', top: edge('top'), right: edge('right'), borderRadius: radius.control, fontFamily: font.family, fontSize: font.size.small, fontWeight: font.weight.strong, cursor: 'pointer', minHeight: TOUCH, padding: `${space.sm}px ${space.lg}px` }}>
        Вийти з міста
      </button>

      {/* Instruments: the speed in the middle on a phone, between the thumbs; by the button on a computer */}
      <div style={{ position: 'absolute', right: edge('right', mini < 120 ? space.lg : space.xl), bottom: edge('bottom', space.xxl), display: 'flex', alignItems: 'flex-end', gap: mini < 120 ? space.sm : space.md }}>
        <Speedometer ride={ride} bottles={boosts.find((b) => b.kind === 'turbo')?.level ?? 0} size={mini < 120 ? 88 : 128} />
        <div style={{ display: 'grid', justifyItems: 'center', gap: space.md }}>
          {boosts.some((b) => b.kind === 'fly') && <LiftButtons ride={ride} onLift={onLift} keys={!touch} />}
          <DashButton ride={ride} onHold={onDash} hint={touch ? undefined : 'Shift'} size={mini < 120 ? 80 : 88} />
        </div>
      </div>

      {/* Get on or off: over the speed-up, under the same thumb */}
      {action && <div style={{ position: 'absolute', right: edge('right', mini < 120 ? space.lg : space.xl), bottom: `calc(${edge('bottom', space.xxl)} + ${(mini < 120 ? 88 : 128) + space.md}px)` }}><ActionButton text={action} hint={touch ? undefined : 'E'} onPress={onUse} /></div>}

      {/* Touch joystick — only on pointer:coarse devices */}
      {touch && (
        <div
          className="pointer-events-auto"
          style={{
            position: 'absolute',
            bottom: `max(${space.xxl}px, env(safe-area-inset-bottom))`,
            left: `env(safe-area-inset-left)`,
          }}
        >
          <Stick onMove={onStick} />
        </div>
      )}
    </div>
    {open && <BigMap ride={ride} nav={nav} onClose={() => setOpen(false)} />}
    </>
  );
}
