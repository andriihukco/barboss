import * as THREE from 'three';
import { busAt, boardingOpen, countdown, timetable } from '../game/bus';
import { BUS_BOARDS } from '../game/layout';

/**
 * The timetable board at each bus stop: a lit panel between two legs, readable from both sides. It says where the bus goes, when the next one
 * comes (or that it is boarding now), and the two after it. Redrawn once a second, from the server's clock like everything about the bus.
 */
const W = 512, H = 320, PANEL_W = 0.95, PANEL_H = PANEL_W * (H / W), PANEL_Y = 1.75;
const NAVY = '#0b1a45', BLUE = '#2563eb', PALE = '#f3f8ff', GOLD = '#ffd66b';

/** A cut-corner shape, the same low-poly cut as the HUD panels. */
function cut(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number): void {
  g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath();
}

/** What the board of `stop` says at server time `now`: the lines are tested without a canvas. */
export function boardLines(stop: number, now: number): { to: string; main: string; big: string; later: string } {
  const [first, ...rest] = timetable(stop, now, 3), t = busAt(now);
  const here = t.at === 'stop' && boardingOpen(now);
  return {
    to: `до «${first.to}»`,
    main: here ? 'Посадка' : t.at === 'stop' ? 'Відправляється' : 'Прибуде через',
    big: here ? countdown(first.depart - now) : t.at === 'stop' ? countdown(first.depart - now) : countdown(first.arrive - now),
    later: `Далі: через ${rest.map((r) => countdown(r.arrive - now)).join(', через ')}`,
  };
}

class Board {
  readonly root = new THREE.Group();
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private shown = '';
  constructor(private stop: number) {
    this.canvas.width = W; this.canvas.height = H;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const post = new THREE.MeshLambertMaterial({ color: '#3a3d42', flatShading: true }), frame = new THREE.MeshLambertMaterial({ color: NAVY, flatShading: true });
    // Two legs at the sides of the panel, so nothing stands in front of what it says; a small roof keeps the rain off.
    const tall = PANEL_Y + PANEL_H / 2 + 0.12, legs = [-1, 1].map((k) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, tall, 0.06), post); l.position.set(k * (PANEL_W / 2 + 0.07), tall / 2, 0); return l; });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W + 0.3, 0.05, 0.22), frame); roof.position.y = tall;
    const back = new THREE.Mesh(new THREE.BoxGeometry(PANEL_W + 0.08, PANEL_H + 0.08, 0.05), frame); back.position.y = PANEL_Y;
    const face = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, fog: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), face); front.position.set(0, PANEL_Y, 0.03);
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), face); rear.position.set(0, PANEL_Y, -0.03); rear.rotation.y = Math.PI;
    this.root.add(...legs, roof, back, front, rear);
    this.root.userData.busStop = stop;
  }
  update(now: number): void {
    const l = boardLines(this.stop, now), key = `${l.main}${l.big}${l.later}`;
    if (key === this.shown) return;
    this.shown = key;
    const g = this.canvas.getContext('2d');
    if (!g) return; // no canvas (tests)
    g.clearRect(0, 0, W, H);
    g.fillStyle = NAVY; cut(g, 0, 0, W, H, 28); g.fill();
    g.fillStyle = BLUE; cut(g, 10, 10, W - 20, 70, 20); g.fill();
    g.fillStyle = '#fff'; g.font = '800 34px system-ui, sans-serif'; g.textBaseline = 'middle';
    g.fillText(`Автобус  ${l.to}`, 32, 46, W - 64);
    g.fillStyle = PALE; g.font = '700 30px system-ui, sans-serif'; g.fillText(l.main, 32, 126, W - 64);
    g.fillStyle = GOLD; g.font = '900 92px ui-monospace, Menlo, monospace'; g.fillText(l.big, 32, 200);
    g.fillStyle = '#9ccaff'; g.font = '700 26px system-ui, sans-serif'; g.fillText(l.later, 32, 278, W - 64);
    this.tex.needsUpdate = true;
  }
  dispose(): void { this.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }); this.tex.dispose(); }
}

/** Both boards: built once with the street, and turned to face the pavement each stands on (the panel is double-sided anyway). */
export class StopBoards {
  readonly root = new THREE.Group();
  private boards: Board[];
  constructor() {
    this.boards = BUS_BOARDS.map((p, i) => { const b = new Board(i); b.root.position.set(p.x, 0, p.z); b.root.rotation.y = i ? Math.PI : 0; this.root.add(b.root); return b; });
  }
  update(now: number): void { for (const b of this.boards) b.update(now); }
  dispose(): void { for (const b of this.boards) b.dispose(); }
}
