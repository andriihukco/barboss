/** The Більярдист's «Розбій»: a shot that meets a wall bounces off it like a ball off a cushion. Pure geometry on the map's walls. */
import type { Point, Rect } from '../logic';
import { rayRect } from './shoot';

/** Where a shot fired from `from` along `yaw` leaves the first wall it meets, `dist` metres away, and the direction it goes on in; null if no wall of `walls` is there. */
export function bounceOff(walls: Rect[], from: Point, yaw: number, dist: number): { at: Point; yaw: number } | null {
  const dir = { x: Math.sin(yaw), z: Math.cos(yaw) };
  let wall: Rect | null = null, best = Infinity;
  for (const r of walls) { const t = rayRect(from, dir, r); if (t !== null && t >= 0 && t < best) { best = t; wall = r; } }
  if (!wall || Math.abs(best - dist) > 0.05) return null;
  const p = { x: from.x + dir.x * best, z: from.z + dir.z * best };
  // The face that was hit is the nearest of the four sides to the point.
  const faces: [number, 'x' | 'z'][] = [[Math.abs(p.x - (wall.x - wall.w / 2)), 'x'], [Math.abs(p.x - (wall.x + wall.w / 2)), 'x'], [Math.abs(p.z - (wall.z - wall.d / 2)), 'z'], [Math.abs(p.z - (wall.z + wall.d / 2)), 'z']];
  faces.sort((a, b) => a[0] - b[0]);
  const flipX = faces[0][1] === 'x', out = { x: flipX ? -dir.x : dir.x, z: flipX ? dir.z : -dir.z };
  // A hair off the wall on the side the shot comes back to, so the next ray does not start inside it.
  return { at: { x: p.x + out.x * 0.05, z: p.z + out.z * 0.05 }, yaw: Math.atan2(out.x, out.z) };
}
