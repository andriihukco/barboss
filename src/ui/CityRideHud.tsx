import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Stick } from './Stick';
import { BOOSTS, type ActiveBoost, type BoostKind } from '../game/cityBoosts';
import { color, font, glass, layer, radius, raid, space, TOUCH } from './tokens';

export interface CityRideHudProps {
  loading: boolean;
  failedTiles: [number, number][];
  atBoundary: boolean;
  /** Boosts that work now, with the milliseconds left; a new list comes every second. */
  boosts?: ActiveBoost[];
  /** True when running on a touch device; shows the joystick. */
  touch?: boolean;
  onExit: () => void;
  onRetry: (tz: number, tx: number) => void;
  onStick: (x: number, y: number) => void;
}

/** The same colours as on the street (scene/cityBoostView.ts). */
const BOOST_COLOR: Record<BoostKind, string> = { turbo: color.gold, fly: raid.armor, giant: raid.hp, ghost: '#b79cf0' };

const LOAD_TIMEOUT_MS = 5_000;
const BOUNDARY_SHOW_MS = 1_500;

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

export function CityRideHud({ loading, failedTiles, atBoundary, boosts = [], touch, onExit, onRetry, onStick }: CityRideHudProps) {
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

  const hasFailed = failedTiles.length > 0;

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: layer.hud }}
      aria-label="Місто"
    >
      {/* Attribution — bottom left */}
      <div
        style={{
          position: 'absolute',
          bottom: `max(${space.md}px, env(safe-area-inset-bottom))`,
          left: `max(${space.md}px, env(safe-area-inset-left))`,
        }}
      >
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto"
          style={{ ...chipBase, fontSize: font.size.caption, textDecoration: 'none' }}
          aria-label="Дані карти: OpenStreetMap contributors"
        >
          © OpenStreetMap contributors
        </a>
      </div>

      {/* Top-centre: loading / timeout / tile-failed */}
      {(loading || hasFailed) && (
        <div
          style={{
            position: 'absolute',
            top: `max(${space.lg}px, env(safe-area-inset-top))`,
            left: '50%',
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
          }}
        >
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
          ) : loadTimedOut ? (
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
          ) : (
            <span role="status" aria-live="polite" style={chipBase}>
              Завантажуємо місто…
            </span>
          )}
        </div>
      )}

      {/* Working boosts: name, seconds left and a bar that runs out. Under the loading chip, above the middle of the picture. */}
      {boosts.length > 0 && (
        <div style={{ position: 'absolute', top: `calc(max(${space.lg}px, env(safe-area-inset-top)) + ${TOUCH}px)`, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: 'min(92vw, 460px)', gap: space.sm }}>
          {boosts.map(({ kind, left }) => (
            <div key={kind} role="status" aria-label={`${BOOSTS[kind].name} діє`} style={{ ...glass.bar, border: `2px solid ${BOOST_COLOR[kind]}`, boxShadow: `0 0 18px ${BOOST_COLOR[kind]}`, borderRadius: radius.control, padding: `${space.xs}px ${space.md}px ${space.sm}px`, color: '#fff', fontFamily: font.family, minWidth: 92 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: space.sm, fontSize: font.size.small, fontWeight: font.weight.strong }}>
                <span>{BOOSTS[kind].name}</span>
                <span aria-hidden style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.ceil(left / 1000)} с</span>
              </div>
              <div aria-hidden style={{ height: 4, marginTop: space.xs, borderRadius: radius.round, background: 'rgba(255, 243, 224, 0.2)', overflow: 'hidden' }}>
                <div className="motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear" style={{ height: '100%', width: `${Math.min(100, (Math.max(0, left - 1000) / (BOOSTS[kind].ms - 1000)) * 100)}%`, background: BOOST_COLOR[kind] }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Boundary chip — mid-screen */}
      {showBoundary && (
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
          Межа міста
        </div>
      )}

      {/* Exit button — bottom right */}
      <div
        style={{
          position: 'absolute',
          bottom: `max(${space.xl}px, env(safe-area-inset-bottom))`,
          right: `max(${space.xl}px, env(safe-area-inset-right))`,
        }}
      >
        <button
          type="button"
          className="pointer-events-auto"
          onClick={onExit}
          aria-label="Вийти з міста"
          style={{
            ...glass.bar,
            border: glass.bar.border,
            borderRadius: radius.control,
            fontFamily: font.family,
            fontSize: font.size.small,
            fontWeight: font.weight.strong,
            color: '#fff',
            cursor: 'pointer',
            minHeight: TOUCH,
            minWidth: TOUCH,
            padding: `${space.sm}px ${space.lg}px`,
          }}
        >
          Вийти з міста
        </button>
      </div>

      {/* Touch joystick — only on pointer:coarse devices */}
      {touch && (
        <div
          className="pointer-events-auto"
          style={{
            position: 'absolute',
            bottom: `max(${space.xxl}px, env(safe-area-inset-bottom))`,
            left: `max(${space.xxl}px, env(safe-area-inset-left))`,
          }}
        >
          <Stick onMove={onStick} />
        </div>
      )}
    </div>
  );
}
