import { useMemo } from 'react';
import { CELL } from '../game/maze';
import { EXIT, arenaRooms, raidDoors, safeRadius } from '../game/raid/arena';
import { RAID } from '../game/raid/rules';
import './raid.css';

/** A living teammate as the server sends it: [id, nick, hit points, x, z]. */
export type Mate = [id: string, nick: string, hp: number, x: number, z: number];

const R = RAID.radius, N = 2 * R + 1, S = 12, SIZE = N * S;
/** World metres to map pixels: a room is `S` wide and the exit room is the middle one. */
const px = (v: number): number => (v / CELL + R + 0.5) * S;

/** The rooms of the arena as one picture: a tile each, a dark line on every side without a doorway. Drawn once per raid. */
function layout(seed: number): { tiles: string; walls: string } {
  let tiles = '', walls = '';
  for (const c of arenaRooms()) {
    const x = (c.i + R) * S, y = (c.j + R) * S, d = raidDoors(seed, c);
    tiles += `M${x} ${y}h${S}v${S}h-${S}z`;
    if (!d.n) walls += `M${x} ${y}h${S}`;
    if (!d.s) walls += `M${x} ${y + S}h${S}`;
    if (!d.w) walls += `M${x} ${y}v${S}`;
    if (!d.e) walls += `M${x + S} ${y}v${S}`;
  }
  return { tiles, walls };
}

/**
 * The minimap: the arena's rooms, the storm's edge, the exit, you and your team, north up. `seed` is null until the raid has said which arena this is.
 * Everything on it is also on the HUD in words (the storm chip, the team bars), so the map adds sight, not information only it has.
 */
export function RaidMap({ seed, x, z, left, mates }: { seed: number | null; x: number; z: number; left: number; mates: Mate[] }) {
  const map = useMemo(() => (seed === null ? null : layout(seed)), [seed]);
  if (!map) return <div className="rk-map is-loading" role="img" aria-label="Карта завантажується"><span className="rk-spin" aria-hidden="true" /></div>;
  const safe = safeRadius(RAID.time - left) / CELL * S, cx = px(EXIT.x), cy = px(EXIT.z), out = Math.hypot(x - EXIT.x, z - EXIT.z) > safeRadius(RAID.time - left);
  return (
    <div className={`rk-map${out ? ' is-out' : ''}`} role="img" aria-label={out ? 'Карта: ви поза безпечним колом шторму' : 'Карта рейду'}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%" aria-hidden="true">
        <path d={map.tiles} fill="#faf8f5" />
        <path d={`M0 0h${SIZE}v${SIZE}h-${SIZE}z M${cx + safe} ${cy}a${safe} ${safe} 0 1 0 ${-2 * safe} 0a${safe} ${safe} 0 1 0 ${2 * safe} 0z`} fill="#b3123d" fillOpacity=".38" fillRule="evenodd" />
        <path d={map.walls} stroke="#3a2a20" strokeWidth="1.4" strokeLinecap="square" fill="none" />
        <rect x={cx - 2.5} y={cy - 2.5} width="5" height="5" fill="#3f9d4a" stroke="#fff" strokeWidth="1" />
        {mates.map((m) => <circle key={m[0]} cx={px(m[3])} cy={px(m[4])} r="3" fill="#5b8fd8" stroke="#fff" strokeWidth="1.2" />)}
        <polygon points={`${px(x)},${px(z) - 4.5} ${px(x) + 3.6},${px(z) + 3} ${px(x) - 3.6},${px(z) + 3}`} fill="#b3123d" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** The team's health, a row each: the name and a bar with the number beside it. */
export function MateBars({ mates }: { mates: Mate[] }) {
  if (mates.length === 0) return null;
  return (
    <ul className="raid-mates" aria-label="Команда">
      {mates.map(([id, nick, hp]) => (
        <li key={id} className={`rk-mate${hp <= 25 ? ' is-low' : ''}`} role="meter" aria-label={`${nick}: здоров’я`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hp}>
          <b>{nick}</b>
          <span className="rk-track"><span className="rk-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, hp / 100))})` }} /></span>
          <small>{hp}</small>
        </li>
      ))}
    </ul>
  );
}
