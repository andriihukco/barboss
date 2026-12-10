/** The hall of fame on the stair hall's walls: gilt frames with the best players of all time, the eight with the most aura. Each painting is the player's own
 *  hero (skin, hair, clothes), who blinks and looks at whoever passes; a plate under it gives the place, the nickname and the aura. The people come from the server. */
import * as THREE from 'three';
import { STAIR_HALL } from '../game/layout';
import { store, type Legend } from '../net/store';

const CW = 128, CH = 176, PIC = 128, COLS = 4, ROWS = 2, N = COLS * ROWS, FW = 0.9, FH = FW * (CH / CW);
export interface HallFrames { group: THREE.Group; update: (time: number, hero: THREE.Vector3) => void; near: (x: number, z: number) => Legend | null; dispose: () => void }

export function hallFrames(): HallFrames {
  const group = new THREE.Group(), canvas = document.createElement('canvas');
  canvas.width = CW * COLS; canvas.height = CH * ROWS;
  const ctx = canvas.getContext('2d')!, texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.minFilter = THREE.LinearFilter;
  const gold = new THREE.MeshLambertMaterial({ color: '#c79a4e' }), paint = new THREE.MeshBasicMaterial({ map: texture, fog: false }), geos: THREE.BufferGeometry[] = [];
  const H = STAIR_HALL, spots: { x: number; y: number; z: number; yaw: number }[] = [
    { x: H.x0 + 0.08, y: 2.5, z: -21.5, yaw: Math.PI / 2 }, { x: H.x0 + 0.08, y: 2.5, z: -19, yaw: Math.PI / 2 }, { x: H.x0 + 0.08, y: 2.5, z: -16.1, yaw: Math.PI / 2 },
    { x: H.x1 - 0.08, y: 2.5, z: -21.5, yaw: -Math.PI / 2 }, { x: H.x1 - 0.08, y: 2.5, z: -19, yaw: -Math.PI / 2 }, { x: H.x1 - 0.08, y: 2.5, z: -16.1, yaw: -Math.PI / 2 },
    { x: -1.3, y: 2.5, z: H.z0 + 0.08, yaw: 0 }, { x: 1.3, y: 2.5, z: H.z0 + 0.08, yaw: 0 },
  ];
  spots.forEach((s, i) => {
    const col = i % COLS, row = Math.floor(i / COLS), g = new THREE.PlaneGeometry(FW, FH), uv = g.getAttribute('uv') as THREE.BufferAttribute, rim = new THREE.BoxGeometry(FW + 0.16, FH + 0.16, 0.05);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / COLS, 1 - (row + 1 - uv.getY(k)) / ROWS);
    geos.push(g, rim);
    const m = new THREE.Group(), pic = new THREE.Mesh(g, paint);
    pic.position.z = 0.03; m.add(new THREE.Mesh(rim, gold), pic); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; group.add(m);
  });
  let legends: Legend[] = [], last = -1, loaded = -Infinity, stop = false;
  const load = () => { loaded = performance.now(); store.hallOfFame().then((r) => { if (!stop) { legends = r; last = -1; } }, () => undefined); };
  const round = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const draw = (i: number, t: number, hx: number) => {
    const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH, p = i * 1.7, who = legends[i];
    ctx.fillStyle = ['#2a2018', '#1d2a33', '#2a1d33', '#1d3324'][i % 4]; ctx.fillRect(x0, y0, CW, CH);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x0, y0, CW, 26);
    const cx = x0 + CW / 2, look = Math.sin((t + p) * 0.8) * 5 + Math.max(-6, Math.min(6, hx)), bob = Math.sin((t + p) * 1.3) * 1.8;
    if (!who) { ctx.fillStyle = '#4a3a2a'; ctx.beginPath(); ctx.ellipse(cx, y0 + 62, 20, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(cx - 36, y0 + 92, 72, 40); ctx.fillStyle = '#c9b98a'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Місце вільне', cx, y0 + PIC + 24); return; }
    const a = who.look, hair = a.hairColor || '#2a1d14';
    ctx.fillStyle = a.topColor || '#7a2f3b'; ctx.beginPath(); ctx.ellipse(cx, y0 + PIC + 6 + bob, 44, 38, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = a.skin || '#e8b894'; ctx.beginPath(); ctx.ellipse(cx + look * 0.6, y0 + 62 + bob, 22, 27, 0, 0, Math.PI * 2); ctx.fill();
    if (a.beard) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(cx + look * 0.6, y0 + 78 + bob, 17, 12, 0, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(cx + look * 0.6, y0 + 44 + bob, 23, 14, 0, Math.PI, 0); ctx.fill();
    if (a.gender === 'female') { ctx.fillRect(cx + look * 0.6 - 25, y0 + 44 + bob, 7, 40); ctx.fillRect(cx + look * 0.6 + 18, y0 + 44 + bob, 7, 40); }
    const blink = (t * 1.1 + p) % 4 > 3.85, ey = y0 + 62 + bob;
    ctx.fillStyle = '#1a1410';
    for (const dx of [-8, 8]) { if (blink) ctx.fillRect(cx + dx + look * 0.9 - 3, ey, 6, 2); else { ctx.beginPath(); ctx.arc(cx + dx + look * 0.9, ey, 2.4, 0, Math.PI * 2); ctx.fill(); } }
    if (a.glasses) { ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 2; for (const dx of [-8, 8]) { ctx.beginPath(); ctx.arc(cx + dx + look * 0.9, ey, 7, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.fillStyle = '#7a3b32'; ctx.fillRect(cx - 5 + look * 0.7, y0 + 75 + bob, 10, Math.sin((t + p) * 2.1) > 0.8 ? 4 : 2);
    // The plate: place, name, aura.
    ctx.fillStyle = '#1a1510'; round(x0 + 6, y0 + PIC, CW - 12, CH - PIC - 6, 6); ctx.fill();
    ctx.fillStyle = who.place === 1 ? '#ffd45a' : '#e9dcc0'; ctx.textAlign = 'center'; ctx.font = '800 15px sans-serif';
    ctx.fillText(`${who.place}. ${who.nick.length > 12 ? who.nick.slice(0, 11) + '…' : who.nick}`, cx, y0 + PIC + 19);
    ctx.fillStyle = '#b9ab8a'; ctx.font = '600 11px sans-serif'; ctx.fillText(`Аура ${who.aura}`, cx, y0 + PIC + 33);
    if (who.place === 1) { ctx.fillStyle = '#ffd45a'; ctx.beginPath(); ctx.moveTo(cx - 14, y0 + 20); ctx.lineTo(cx - 9, y0 + 8); ctx.lineTo(cx, y0 + 16); ctx.lineTo(cx + 9, y0 + 8); ctx.lineTo(cx + 14, y0 + 20); ctx.closePath(); ctx.fill(); }
  };
  return {
    group,
    update(time, hero) {
      // Redrawn about eight times a second, and only when somebody is in or near the hall; the list is asked for again every ten minutes.
      if (hero.z > H.wallZ + 3) return;
      if (performance.now() - loaded > 600000) load();
      if (time - last < 0.125) return;
      last = time;
      for (let i = 0; i < N; i++) draw(i, time, 0);
      texture.needsUpdate = true;
    },
    near(x, z) {
      let best = -1, at = 2.2;
      spots.forEach((s, i) => { const d = Math.hypot(s.x - x, s.z - z); if (d < at && legends[i]) { at = d; best = i; } });
      return best >= 0 ? legends[best] : null;
    },
    dispose() { stop = true; texture.dispose(); geos.forEach((g) => g.dispose()); gold.dispose(); paint.dispose(); },
  };
}
