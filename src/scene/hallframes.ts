/** The hall of fame on the stair hall's walls: gilt frames with the best players of all time, the eight with the most aura. Each painting is the player's own
 *  hero (skin, hair, clothes), who blinks and looks at whoever passes; a plate under it gives the place, the nickname and the aura. The people come from the server. */
import * as THREE from 'three';
import { STAIR_HALL } from '../game/layout';
import { store, type Legend } from '../net/store';
import { shoot } from './studio';

const CW = 128, CH = 216, PIC = 170, COLS = 4, ROWS = 2, N = COLS * ROWS, FW = 0.9, FH = FW * (CH / CW);
export interface HallFrames { group: THREE.Group; update: (time: number, hero: THREE.Vector3) => void; near: (x: number, z: number) => Legend | null; dispose: () => void }

export function hallFrames(): HallFrames {
  const group = new THREE.Group(), canvas = document.createElement('canvas');
  canvas.width = CW * COLS; canvas.height = CH * ROWS;
  const ctx = canvas.getContext('2d')!, texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.minFilter = THREE.LinearFilter;
  const gold = new THREE.MeshLambertMaterial({ color: '#c79a4e' }), paint = new THREE.MeshBasicMaterial({ map: texture, fog: false }), geos: THREE.BufferGeometry[] = [];
  const H = STAIR_HALL, spots: { x: number; y: number; z: number; yaw: number }[] = [
    { x: H.x0 + 0.08, y: 2.6, z: -21.5, yaw: Math.PI / 2 }, { x: H.x0 + 0.08, y: 2.6, z: -19, yaw: Math.PI / 2 }, { x: H.x0 + 0.08, y: 2.6, z: -16.1, yaw: Math.PI / 2 },
    { x: H.x1 - 0.08, y: 2.6, z: -21.5, yaw: -Math.PI / 2 }, { x: H.x1 - 0.08, y: 2.6, z: -19, yaw: -Math.PI / 2 }, { x: H.x1 - 0.08, y: 2.6, z: -16.1, yaw: -Math.PI / 2 },
    { x: -1.3, y: 2.6, z: H.z0 + 0.08, yaw: 0 }, { x: 1.3, y: 2.6, z: H.z0 + 0.08, yaw: 0 },
  ];
  spots.forEach((s, i) => {
    const col = i % COLS, row = Math.floor(i / COLS), g = new THREE.PlaneGeometry(FW, FH), uv = g.getAttribute('uv') as THREE.BufferAttribute, rim = new THREE.BoxGeometry(FW + 0.16, FH + 0.16, 0.05);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / COLS, 1 - (row + 1 - uv.getY(k)) / ROWS);
    geos.push(g, rim);
    const m = new THREE.Group(), pic = new THREE.Mesh(g, paint);
    pic.position.z = 0.03; m.add(new THREE.Mesh(rim, gold), pic); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; group.add(m);
  });
  let legends: Legend[] = [], last = -1, loaded = -Infinity, stop = false;
  const load = () => { loaded = performance.now(); store.hallOfFame().then((r) => { if (!stop) { legends = r; last = -1; photograph(); } }, () => undefined); };
  const round = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  // The paintings are studio photographs of each player's real hero, hat, hair, glasses and clothes as they built them.
  let pics: (HTMLImageElement | null)[] = [], cancels: (() => void)[] = [];
  const photograph = () => {
    cancels.forEach((c) => c()); pics = legends.map(() => null);
    cancels = legends.map((who, i) => shoot({ look: who.look, frame: 'outfit', scale: 1.5 }, (url) => { if (!url || stop) return; const img = new Image(); img.onload = () => { pics[i] = img; last = -1; }; img.src = url; }));
  };
  const draw = (i: number, t: number, hx: number) => {
    const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH, p = i * 1.7, who = legends[i], img = pics[i];
    const sky = ctx.createLinearGradient(0, y0, 0, y0 + PIC); sky.addColorStop(0, ['#3b3226', '#26343f', '#352a3f', '#26402f'][i % 4]); sky.addColorStop(1, '#14110d');
    ctx.fillStyle = sky; ctx.fillRect(x0, y0, CW, CH);
    const cx = x0 + CW / 2, bob = Math.sin((t + p) * 1.3) * 1.2 + Math.max(-4, Math.min(4, hx)) * 0.3;
    if (!who) { ctx.fillStyle = '#4a3a2a'; ctx.beginPath(); ctx.ellipse(cx, y0 + 62, 20, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(cx - 36, y0 + 92, 72, 60); ctx.fillStyle = '#c9b98a'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Місце вільне', cx, y0 + PIC + 20); return; }
    if (img) { const h = PIC - 8, w = (img.width / img.height) * h; ctx.drawImage(img, cx - w / 2 + bob, y0 + 8, w, h); }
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
    dispose() { stop = true; cancels.forEach((c) => c()); texture.dispose(); geos.forEach((g) => g.dispose()); gold.dispose(); paint.dispose(); },
  };
}
