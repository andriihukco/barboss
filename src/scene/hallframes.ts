/** Moving portraits on the stair hall's walls, like the ones in a wizard's castle: gilt frames whose painted people turn their heads, blink, look
 *  at whoever passes and sometimes step out of the picture. One small atlas texture is redrawn a few times a second while the hall is in view. */
import * as THREE from 'three';
import { STAIR_HALL } from '../game/layout';

const CELL = 96, COLS = 4, ROWS = 2, N = COLS * ROWS;
const SKIN = ['#e8b894', '#c98f68', '#f1cfae', '#a8714f'], COAT = ['#7a2f3b', '#2f4f7a', '#3d6b4a', '#6b4a7a', '#8a6a2f', '#2f6b6b', '#7a4a2f', '#4a4a6b'], HAIR = ['#2a1d14', '#c9a23a', '#6b3a22', '#d8d8d8'];

export interface HallFrames { group: THREE.Group; update: (time: number, hero: THREE.Vector3) => void }

export function hallFrames(): HallFrames {
  const group = new THREE.Group(), canvas = document.createElement('canvas');
  canvas.width = CELL * COLS; canvas.height = CELL * ROWS;
  const ctx = canvas.getContext('2d')!, texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.minFilter = THREE.LinearFilter;
  const gold = new THREE.MeshLambertMaterial({ color: '#c79a4e' }), paint = new THREE.MeshBasicMaterial({ map: texture, fog: false });
  const H = STAIR_HALL, spots: { x: number; y: number; z: number; yaw: number }[] = [];
  // Along the west and east walls, between the lamps, and on the north wall over the dado.
  for (const z of [-21.5, -19, -16.5]) spots.push({ x: H.x0 + 0.08, y: 2.4, z, yaw: Math.PI / 2 }, { x: H.x1 - 0.08, y: 2.4, z, yaw: -Math.PI / 2 });
  spots.splice(5, 1); spots.splice(0, 1); // leave room for lamps' neighbours; eight frames remain
  for (const x of [-1.2, 1.2]) spots.push({ x, y: 2.2, z: H.z0 + 0.08, yaw: 0 });
  const frames = spots.slice(0, N);
  frames.forEach((s, i) => {
    const w = 0.9, h = 1.2, col = i % COLS, row = Math.floor(i / COLS), g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / COLS, 1 - (row + 1 - uv.getY(k)) / ROWS);
    const m = new THREE.Group(), rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.05), gold), pic = new THREE.Mesh(g, paint);
    pic.position.z = 0.03; m.add(rim, pic); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; group.add(m);
  });
  let last = -1;
  const draw = (i: number, t: number, hx: number) => {
    const x0 = (i % COLS) * CELL, y0 = Math.floor(i / COLS) * CELL, p = i * 1.7, cycle = Math.floor((t + p) / 6) % 4;
    ctx.fillStyle = ['#2a2018', '#1d2a33', '#2a1d33', '#1d3324'][i % 4]; ctx.fillRect(x0, y0, CELL, CELL);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x0, y0, CELL, 20);
    // Every few seconds the person leaves the picture and an empty chair is left.
    const away = (t + p) % 17 > 14;
    if (away) { ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x0 + 28, y0 + 52, 40, 44); return; }
    const look = Math.sin((t + p) * 0.8) * 5 + Math.max(-6, Math.min(6, hx)), bob = Math.sin((t + p) * 1.3) * 1.5;
    ctx.fillStyle = COAT[i % COAT.length]; ctx.beginPath(); ctx.ellipse(x0 + CELL / 2, y0 + CELL + 4 + bob, 34, 30, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = SKIN[i % SKIN.length]; ctx.beginPath(); ctx.ellipse(x0 + CELL / 2 + look * 0.6, y0 + 44 + bob, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = HAIR[(i + cycle) % HAIR.length]; ctx.beginPath(); ctx.ellipse(x0 + CELL / 2 + look * 0.6, y0 + 30 + bob, 18, 11, 0, Math.PI, 0); ctx.fill();
    const blink = (t * 1.1 + p) % 4 > 3.85;
    ctx.fillStyle = '#1a1410';
    for (const dx of [-6, 6]) { if (blink) ctx.fillRect(x0 + CELL / 2 + dx + look * 0.9 - 2, y0 + 44 + bob, 5, 1.5); else { ctx.beginPath(); ctx.arc(x0 + CELL / 2 + dx + look * 0.9, y0 + 44 + bob, 1.8, 0, Math.PI * 2); ctx.fill(); } }
    ctx.fillRect(x0 + CELL / 2 - 4 + look * 0.7, y0 + 55 + bob, 8, Math.sin((t + p) * 2.1) > 0.8 ? 3 : 1.5);
  };
  return {
    group,
    update(time, hero) {
      // About eight redraws a second, and only when somebody is in or near the hall.
      if (hero.z > H.wallZ + 3 || time - last < 0.125) return;
      last = time;
      for (let i = 0; i < frames.length; i++) { const f = frames[i], d = hero.x - f.x; draw(i, time, d * (f.yaw > 0.1 ? 1 : f.yaw < -0.1 ? -1 : 1)); }
      texture.needsUpdate = true;
    },
  };
}
