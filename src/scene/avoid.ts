import { navForFloor } from '../game/interior';
import { OUT_Z } from './constants';
import type { Sim } from './Sim';

/** People walk around each other instead of through each other. */
export function avoid(everyone: Sim[], dt: number, player: Sim, walkingKeys: boolean, stage: number): void {
  for (const s of everyone) {
    const nav = navForFloor(s.floor, stage);
    if (s.seat || s.held || !(s.moving || (s === player && walkingKeys))) continue;
    for (const o of everyone) {
      if (o.floor !== s.floor) continue;
      const dx = s.pos.x - o.pos.x, dz = s.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (o === s || d > 0.55 || d < 0.01 || o.seat || !o.holder.visible || Math.abs(s.pos.z - OUT_Z) < 0.8) continue;
      // Away from the other person and to the right of one's own way.
      const k = (0.55 - d) * Math.min(1, dt * 9), x = s.pos.x + (dx / d - Math.cos(s.yaw)) * k, z = s.pos.z + (dz / d + Math.sin(s.yaw)) * k;
      if (nav.isLineFree(s.pos, { x, z })) { s.pos.x = x; s.pos.z = z; }
    }
  }
  // Nobody stands inside somebody else, whether they arrived by walking or by appearing on the same spot.
  const R = 0.5, shove = (s: Sim, x: number, z: number) => { if (!s.seat && navForFloor(s.floor, stage).isLineFree(s.pos, { x: s.pos.x + x, z: s.pos.z + z })) { s.pos.x += x; s.pos.z += z; } };
  for (let i = 0; i < everyone.length; i++) for (let j = i + 1; j < everyone.length; j++) {
    const a = everyone[i], b = everyone[j]; if (a.floor !== b.floor || a.held || b.held || !a.holder.visible || !b.holder.visible) continue;
    let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d >= R) continue;
    if (d < 0.01) { dx = Math.random() - 0.5; dz = Math.random() - 0.5; d = Math.hypot(dx, dz) || 1; }
    const k = (R - d) / d, share = a.seat || b.seat ? 1 : 0.5;
    shove(a, -dx * k * share, -dz * k * share); shove(b, dx * k * share, dz * k * share);
  }
}
