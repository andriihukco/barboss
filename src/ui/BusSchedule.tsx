import { BUS_CYCLE_MS, BUS_DWELL_MS, BUS_RIDE_MS, BUS_STOP_NAMES, boardingOpen, busAt, countdown, timetable } from '../game/bus';
import { useServerNow } from './BusRide';
import './bus.css';

/**
 * The full timetable, opened from the board at a stop: a low-poly map of the street with the buses' loop and where both buses are right now,
 * and for each stop when the next buses come. Everything follows the server's clock, so it matches the board and the buses in the street.
 */

/** The map: the park at the top, the road across the middle (far lane above, near lane below), the bar at the bottom. x is the street's x. */
const mx = (x: number): number => 180 + x * 2.4;
const NEAR_Y = 128, FAR_Y = 92, LEFT = 22, RIGHT = 338;
const STOP_AT: [number, number][] = [[mx(-7.2), NEAR_Y], [mx(1.7), FAR_Y]];
/**
 * The loop both buses drive, from the bar's stop: left down the near lane, round the corner, right down the far lane to the park's stop,
 * on to the end of the street, round, and back down the near lane. The corners are cut, like everything here.
 */
const LOOP: [number, number][] = [STOP_AT[0], [LEFT + 12, NEAR_Y], [LEFT, NEAR_Y - 12], [LEFT, FAR_Y + 12], [LEFT + 12, FAR_Y], STOP_AT[1], [RIGHT - 12, FAR_Y], [RIGHT, FAR_Y + 12], [RIGHT, NEAR_Y - 12], [RIGHT - 12, NEAR_Y], STOP_AT[0]];
/** The two halves of the loop: from each stop to the other. */
const LEGS = [LOOP.slice(0, 6), LOOP.slice(5)];
const length = (pts: [number, number][]): number => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/** Where on the map a bus is that left `from` and has done `k` (0 to 1) of the ride, and which way it faces. */
export function onRoute(from: number, k: number): { x: number; y: number; dir: number } {
  const pts = LEGS[from], eased = k * k * (3 - 2 * k);
  let left = eased * length(pts);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    if (left <= d || i === pts.length - 1) { const u = d ? Math.min(1, left / d) : 0; return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, dir: Math.sign(bx - ax) || (from ? -1 : 1) }; }
    left -= d;
  }
  return { x: pts[0][0], y: pts[0][1], dir: 1 };
}

/** Both buses on the map now: standing at the stops, or on the way. */
function buses(now: number): { x: number; y: number; dir: number; standing: boolean }[] {
  const t = busAt(now);
  if (t.at === 'stop') return [{ x: STOP_AT[0][0], y: STOP_AT[0][1], dir: -1, standing: true }, { x: STOP_AT[1][0], y: STOP_AT[1][1], dir: 1, standing: true }];
  const k = Math.min(1, (now - (t.arrive - BUS_RIDE_MS)) / BUS_RIDE_MS);
  return [0, 1].map((from) => ({ ...onRoute(from, k), standing: false }));
}

const pts = (p: [number, number][]): string => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function RouteMap({ stop, now }: { stop: number; now: number }) {
  const zebra = mx(9.9);
  return (
    <svg className="bus-map" viewBox="0 0 360 210" role="img" aria-label="Карта маршруту: два автобуси їздять по колу між зупинками «біля бару» і «біля парку»">
      {/* The park: faceted greens. */}
      <polygon points="196,14 216,6 318,6 340,20 340,64 196,64" fill="#3d7a4a" />
      <polygon points="196,14 216,6 268,6 236,64 196,64" fill="#4f9159" />
      <polygon points="268,6 318,6 340,20 306,64 276,64" fill="#356b41" />
      {[[222, 30], [256, 42], [292, 24], [322, 44]].map(([x, y]) => <polygon key={x} points={`${x},${y - 11} ${x + 9},${y + 6} ${x - 9},${y + 6}`} fill="#2b5a36" />)}
      <text x="276" y="30" fontSize="11" fill="#d8f5dc" textAnchor="middle">Парк</text>
      {/* Houses across the road, left of the park. */}
      <polygon points="20,64 20,24 34,12 190,12 190,64" fill="#24376e" /><polygon points="34,12 190,12 190,64 140,64" fill="#1d2f62" />
      {/* Pavements and the road, lane line and the zebra. */}
      <rect x="0" y="64" width="360" height="8" fill="#8696b8" />
      <rect x="0" y="72" width="360" height="76" fill="#1a2238" />
      <rect x="0" y="148" width="360" height="8" fill="#8696b8" />
      {Array.from({ length: 18 }, (_, i) => <rect key={i} x={i * 20 + 4} y="109" width="10" height="2" fill="#5d6a8c" />)}
      {Array.from({ length: 7 }, (_, i) => <rect key={i} x={zebra - 7} y={75 + i * 10.5} width="14" height="5" fill="#e8eefc" />)}
      {/* The bar and its neighbours along the near pavement. */}
      <polygon points="0,156 0,204 166,204 166,156" fill="#24376e" />
      <polygon points="172,156 172,204 272,204 272,168 260,156" fill="#9b1c3d" /><polygon points="172,156 260,156 272,168 272,204 226,204" fill="#7d0c2a" />
      <text x="222" y="186" fontSize="12" fill="#ffd9e2" textAnchor="middle">Бар</text>
      <polygon points="278,156 278,204 360,204 360,156" fill="#24376e" />
      {/* The loop: a gold line with arrows the way the buses go. */}
      <polyline points={pts(LOOP)} fill="none" stroke="#ffd66b" strokeOpacity="0.35" strokeWidth="7" strokeLinejoin="bevel" />
      <polyline points={pts(LOOP)} fill="none" stroke="#ffd66b" strokeWidth="2.5" strokeDasharray="8 6" strokeLinejoin="bevel" />
      {[[90, NEAR_Y, -1], [270, NEAR_Y, -1], [90, FAR_Y, 1], [270, FAR_Y, 1]].map(([x, y, d]) => <polygon key={`${x}${y}`} points={`${x + d * 5},${y} ${x - d * 4},${y - 5} ${x - d * 4},${y + 5}`} fill="#ffd66b" />)}
      {/* The stops: an octagon each, the player's own in gold, with its name on its own pavement. */}
      {STOP_AT.map(([x, y], i) => {
        const r = 7, oct = Array.from({ length: 8 }, (_, j) => { const a = (Math.PI / 4) * j + Math.PI / 8; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as [number, number]; });
        const ly = i ? 52 : 176, mine = i === stop;
        return (
          <g key={i}>
            <polygon points={pts(oct)} fill={mine ? '#ffd66b' : '#f3f8ff'} stroke={mine ? '#c99a1e' : '#2563eb'} strokeWidth="2.5" />
            <polygon points={`${x - 3},${i ? 64 : 156} ${x + 3},${i ? 64 : 156} ${x},${i ? y - 6 : y + 6}`} fill={mine ? '#ffd66b' : '#9ccaff'} />
            <text x={x - 10} y={ly} fontSize="10" fill={mine ? '#ffd66b' : '#e3edff'} textAnchor="end">{mine ? 'Ви тут · ' : ''}{BUS_STOP_NAMES[i]}</text>
          </g>
        );
      })}
      {/* The buses where the timetable says they are now. */}
      {buses(now).map((b, i) => (
        <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) scale(${b.dir < 0 ? -1 : 1} 1)`}>
          <polygon points="-13,-8 8,-8 13,-2 13,7 -13,7" fill="#ffffff" stroke="#17306e" strokeWidth="1.8" />
          <polygon points="-10,-5 -4,-5 -4,0 -10,0" fill="#2563eb" /><polygon points="-2,-5 4,-5 4,0 -2,0" fill="#2563eb" /><polygon points="6,-5 9,-5 11,0 6,0" fill="#2563eb" />
          {b.standing && <polygon points="-1,-14 1,-14 2,-11 -2,-11" fill="#ffd66b" />}
        </g>
      ))}
    </svg>
  );
}

function StopCard({ stop, mine, now }: { stop: number; mine: boolean; now: number }) {
  const rows = timetable(stop, now, 3), t = busAt(now), here = t.at === 'stop', board = here && boardingOpen(now);
  return (
    <section className="bus-panel" aria-label={`Зупинка «${BUS_STOP_NAMES[stop]}»`}>
      <h3>Зупинка «{BUS_STOP_NAMES[stop]}» {mine && <span className="bus-here">Ви тут</span>}</h3>
      <div className="bus-status">
        <p>{board ? 'Посадка, ще' : here ? 'Відправляється' : 'Наступний через'}<br /><small>до «{rows[0].to}»</small></p>
        <b>{countdown((here ? rows[0].depart : rows[0].arrive) - now)}</b>
      </div>
      <ul className="bus-rows">
        {rows.map((r, i) => (
          <li key={r.arrive} className={`bus-row${i === 0 && here ? ' is-now' : ''}`}>
            <span>{clock(r.arrive)} <small>відпр. {clock(r.depart)}</small></span>
            <b>{i === 0 && here ? 'на зупинці' : `через ${countdown(r.arrive - now)}`}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BusSchedule({ stop, now: fixed, onClose }: { stop: number; now?: number; onClose: () => void }) {
  const now = useServerNow(fixed);
  return (
    <div className="bus-screen" role="dialog" aria-modal="true" aria-label="Розклад автобусів" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <header className="bus-screen-head">
        <h2>Розклад автобусів<small>Маршрут «бар — парк» · по колу</small></h2>
        <button className="bus-btn" onClick={onClose} autoFocus>Закрити</button>
      </header>
      <main className="bus-screen-main">
        <section className="bus-panel" aria-label="Карта маршруту"><h3>Маршрут зараз</h3><RouteMap stop={stop} now={now} /></section>
        <div className="bus-screen-side">
          <StopCard stop={stop} mine now={now} />
          <StopCard stop={1 - stop} mine={false} now={now} />
        </div>
      </main>
      <p className="bus-facts"><span>Автобус кожні <b>{BUS_CYCLE_MS / 1000} с</b></span><span>Стоїть <b>{BUS_DWELL_MS / 1000} с</b></span><span>У дорозі <b>{BUS_RIDE_MS / 1000} с</b></span><span>Проїзд <b>безкоштовний</b></span></p>
    </div>
  );
}

/** Kyiv wall-clock time, to the second: buses come every 40 s, so minutes alone would repeat. */
const clock = (ms: number): string => new Date(ms).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Kyiv' });
