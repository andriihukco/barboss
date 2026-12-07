import * as THREE from 'three';
import { GAMES_PROPS, HALF_D, LOOP, type Backroom } from '../game/layout';
import type { Pack } from '../models/pack';
import { shell } from './backrooms';
import { pianoBench } from './bench';
import { Builder, solidMaterial } from './build';
import { sign } from './textures';

const H = 3.1, PINK = '#ff5fa8', BLUE = '#5fd4ff';

/** The games room behind the hall: dark walls, coloured light and a lamp over every table. */
export function gamesRoom(pack: Pack, r: Backroom, root: THREE.Group): void {
  const b = new Builder(pack, solidMaterial), w = r.x1 - r.x0, front = -HALF_D - 0.2, d = front - r.z, m = (front + r.z) / 2;
  shell(b, r, '#3a3a6b', '#2b2646', '#3b3358', '#24213b', H, undefined, LOOP.gamesBack);
  // A carpet like in old arcades: small bright marks on dark cloth.
  const marks = ['#e8b040', '#d8467f', '#4fb3cf', '#7a63c9'];
  for (let i = 0; i < 150; i++) { const a = (i * 0.618) % 1, e = (i * 0.755 + 0.3) % 1; b.box(marks[i % 4], i % 3 ? 0.1 : 0.26, 0.004, i % 3 ? 0.1 : 0.05, r.x0 + 0.25 + a * (w - 0.5), 0.002, r.z + 0.25 + e * (d - 0.5)); }
  // Light strips under the ceiling and above the panels.
  for (const [y, color] of [[H - 0.14, PINK], [1.24, BLUE]] as const) {
    // A strip lower than the doorway to the corridor stops at its jambs.
    const [g0, g1] = LOOP.gamesBack, runs = y < 2.2 ? [[r.x0 + 0.05, g0], [g1, r.x1 - 0.05]] : [[r.x0 + 0.05, r.x1 - 0.05]];
    for (const [a, e] of runs) if (e - a > 0.02) b.box(color, e - a, 0.035, 0.03, (a + e) / 2, y, r.z + 0.03, true);
    for (const [x, k] of [[r.x0, 1], [r.x1, -1]]) b.box(color, 0.03, 0.035, d - 0.1, x + k * 0.03, y, m, true);
  }
  for (const p of GAMES_PROPS) {
    b.model(p.model, p.x, 0, p.z, p.yaw, p.tint);
    if (p.model === 'grand-piano') pianoBench(b, p);
    if (p.model !== 'pool-table' && p.model !== 'air-hockey-table') continue;
    const [lw, ld] = p.model === 'pool-table' ? [1.5, 0.34] : [0.34, 1.5];
    b.box('#1f6b4c', lw, 0.12, ld, p.x, 2.16, p.z); b.box('#fff1c9', lw - 0.08, 0.02, ld - 0.08, p.x, 2.09, p.z, true);
    for (const k of [-0.55, 0.55]) { const x = p.x + (lw > 1 ? k : 0), z = p.z + (lw > 1 ? 0 : k); b.rod('#c79a4e', [x, 2.2, z], [x, H, z], 0.012); }
  }
  // Cues on the wall by the scullery.
  b.box('#5f3d29', 0.05, 0.1, 1.3, r.x1 - 0.05, 1.75, -7.6); b.box('#5f3d29', 0.08, 0.08, 1.3, r.x1 - 0.06, 0.5, -7.6);
  for (let i = 0; i < 6; i++) b.rod(i % 2 ? '#d9b57c' : '#b9854a', [r.x1 - 0.09, 0.5, -8.1 + i * 0.2], [r.x1 - 0.08, 1.95, -8.1 + i * 0.2], 0.014);
  b.build(root, false);

  const label = (text: string, width: number, x: number, y: number, z: number) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.1875), new THREE.MeshBasicMaterial({ map: sign(text, '#f2c96f'), transparent: true }));
    s.position.set(x, y, z); root.add(s);
  };
  label('ІГРИ', 2.4, (r.door[0] + r.door[1]) / 2, 2.72, -HALF_D + 0.08);
  label('ІГРОТЕКА', 3.6, -8, 2.45, r.z + 0.08);
}
