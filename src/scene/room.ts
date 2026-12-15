import * as THREE from 'three';
import type { Ad } from '../game/content';
import { AD_MAX_FRAMES, AD_ROTATE_S } from '../game/auction';
import { AD_SLOTS, BACKROOMS, BAR_END, BAY, BOARD, DOOR_X, HALF_D, MAX_STAGE, PODIUM, PROPS, RIGHT, SCREEN, WALL_H, XMAS_TREES, leftEdge, windowsOf } from '../game/layout';
import { THEME } from '../game/theme';
import { christmasTree, lightString } from './christmas';
import type { Pack } from '../models/pack';
import { pianoBench } from './bench';
import { Builder, solidMaterial } from './build';
import { BarGate } from './bargate';
import { drawBoard, emptyPlan, type PlanState } from '../ui/plan';
import { tier } from './quality';
import { adPicture, adTexture, neonSign, planks } from './textures';

const PAINT = '#55807f', WALNUT = '#5f3d29', BRASS = '#c79a4e', OAK = '#4f3323', CEIL = '#e3cfae';

/** The ad place that is the karaoke screen. */
const SCREEN_SLOT = 5;
/** Tables and chairs give way when somebody walks into them, and can be put back. */
const MOVABLE: Record<string, number> = { 'bistro-table': 0.5, 'bistro-chair': 0.3 };
/** Runs `fn` when the browser has nothing else to do (or soon after, where it has no idle time to report). */
const later = (fn: () => void): void => { if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 5000 }); else setTimeout(fn, 600); };

/**
 * The high-tier floor starts as the plain boards, so the first picture does not wait for the grain. The oak painter is a separate
 * download that runs when the browser is idle, in two slices: the colour map, then the normal map. The shader stays the same, so nothing recompiles.
 */
function oakOnPlanks(): THREE.MeshStandardMaterial {
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: planks(), normalMap: flat, roughness: 0.6, metalness: 0 });
  later(() => void import('./wood').then((w) => {
    const old = m.map; m.map = w.oakColour(); old?.dispose();
    later(() => { m.normalMap = w.oakNormal(); flat.dispose(); });
  }));
  return m;
}

export interface Mover { mesh: THREE.Mesh; hx: number; hz: number; yaw: number; r: number; stage: number; chair: boolean }

/** The hall: section 0 is always open, the others wait behind a sliding wall. */
export class Room {
  readonly root = new THREE.Group();
  /** Every face an ad can be clicked on; a slot may have several (both sides of the shelter, round the pillar). */
  readonly adMeshes: THREE.Mesh[] = [];
  private faces = new Map<number, THREE.Mesh[]>();
  readonly movers: Mover[] = [];
  readonly screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private bays: THREE.Group[] = [];
  private wall = new THREE.Group();
  private closed: THREE.Group[] = [];
  readonly gate: BarGate;
  /** Where the sliding wall stands right now. */
  left = leftEdge(0);
  stage = 0;

  constructor(pack: Pack) {
    const floorMat = tier() === 'high' ? oakOnPlanks() : new THREE.MeshLambertMaterial({ map: planks() });
    for (let s = 0; s <= MAX_STAGE; s++) {
      const g = new THREE.Group(), b = new Builder(pack), x0 = leftEdge(s), x1 = s ? x0 + BAY : RIGHT, w = x1 - x0, c = (x0 + x1) / 2, D = HALF_D * 2;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, D).rotateX(-Math.PI / 2), floorMat), uv = floor.geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2, (uv.getY(i) * D) / 2);
      floor.position.x = c; floor.receiveShadow = true; g.add(floor);
      // Back wall, ceiling with beams.
      const doors = s ? [] : BACKROOMS;
      let at = x0;
      for (const [a, e, h] of [...doors.map((r) => [...r.door, r.h]), [x1, x1, WALL_H]]) {
        const n = a - at, m = (a + at) / 2;
        b.box(PAINT, n, WALL_H, 0.2, m, WALL_H / 2, -HALF_D - 0.1); b.box(WALNUT, n, 1.1, 0.06, m, 0.55, -HALF_D + 0.03); b.box(BRASS, n, 0.07, 0.1, m, 1.12, -HALF_D + 0.04);
        if (e > a) { b.box(PAINT, e - a, WALL_H - h, 0.2, (a + e) / 2, (WALL_H + h) / 2, -HALF_D - 0.1); b.box(OAK, e - a + 0.16, 0.1, 0.26, (a + e) / 2, h + 0.05, -HALF_D - 0.08); for (const x of [a, e]) b.box(OAK, 0.08, h, 0.26, x, h / 2, -HALF_D - 0.08); }
        at = e;
      }
      b.box(CEIL, w, 0.12, D + 0.4, c, WALL_H + 0.06, 0);
      for (let x = x0 + 1.75; x < x1; x += 3.5) b.box(OAK, 0.2, 0.22, D, x, WALL_H - 0.11, 0);
      b.box(OAK, w, 0.2, 0.16, c, WALL_H - 0.1, -HALF_D + 0.08);
      for (let x = x0 + 1.75; x < x1; x += 1.4) if (!doors.some((r) => x > r.door[0] - 0.05 && x < r.door[1] + 0.05)) b.box(BRASS, 0.05, 0.9, 0.03, x, 0.55, -HALF_D + 0.07);
      if (!s) {
        b.box(PAINT, 0.2, WALL_H, D, RIGHT + 0.1, WALL_H / 2, 0); b.box(WALNUT, 0.06, 1.1, D, RIGHT - 0.03, 0.55, 0); b.box(BRASS, 0.1, 0.07, D, RIGHT - 0.04, 1.12, 0);
        const [sx, sy, sz, sw, sh] = SCREEN;
        b.box('#1d1c20', 0.1, sh + 0.14, sw + 0.14, sx + 0.07, sy, sz);
        b.rod('#26262a', [5.35, 0, 1], [5.35, 1.35, 1], 0.015); b.cyl('#26262a', 0.15, 0.17, 0.03, 5.35, 0.015, 1, 14); b.rod('#26262a', [5.35, 1.33, 1], [5.5, 1.43, 1], 0.012); b.cyl('#8a8e94', 0.035, 0.03, 0.08, 5.53, 1.45, 1);
        b.model('carpet', 4.1, 0, 0.9, 0);
        // The first bar: a solid walnut end on the left (the half-door on the right is `gate`), and the slot between the two counters filled in.
        const { x, z0, z1 } = BAR_END;
        b.box(WALNUT, 0.08, 1.02, z1 - z0, x, 0.51, (z0 + z1) / 2); b.box(BRASS, 0.12, 0.045, z1 - z0, x, 1.04, (z0 + z1) / 2);
        b.box(WALNUT, 0.16, 1.0, 0.06, -0.04, 0.5, -2.62);
      }
      // A few glass globes over the bar and one chandelier over the tables.
      for (let x = x0 + 1.75; x < x1; x += 3.5) b.model('globe-pendant', x, WALL_H - 0.8, -2.9);
      if (s === 3) b.model('library-chandelier', c, WALL_H - 0.9, 0.4); else for (const d of [-1.75, 1.75]) b.model('globe-pendant', c + d, WALL_H - 0.8, 0.2);
      for (const p of PROPS) if (p.stage === s && p.z < HALF_D) {
        if (MOVABLE[p.model]) {
          const m = new THREE.Mesh(pack.asset(p.model, p.tint), solidMaterial); m.position.set(p.x, p.y ?? 0, p.z); m.rotation.y = p.yaw; m.castShadow = m.receiveShadow = true; m.userData.mover = s; g.add(m);
          this.movers.push({ mesh: m, hx: p.x, hz: p.z, yaw: p.yaw, r: MOVABLE[p.model], stage: s, chair: p.model === 'bistro-chair' });
        } else b.model(p.model, p.x, p.y ?? 0, p.z, p.yaw, p.tint);
        if (p.model === 'grand-piano') pianoBench(b, p);
      }
      // The street wall seen from inside, with its windows and the door.
      const zf = HALF_D - 0.01, strip = (a: number, e: number, y0: number, y1: number, c2: string) => { if (e - a > 0.01) b.box(c2, e - a, y1 - y0, 0.03, (a + e) / 2, (y0 + y1) / 2, zf); };
      const holes: [number, number, number, number][] = [...windowsOf(s).map(([a, e]): [number, number, number, number] => [a, e, 0.95, 2.85]), ...(s ? [] : [DOOR_X].map((e): [number, number, number, number] => [e - 0.6, e + 0.6, 0, 2.35]))];
      let from = x0;
      for (const [a, e, y0, y1] of holes) { strip(from, a, 0, 1.1, WALNUT); strip(from, a, 1.1, WALL_H, PAINT); if (y0) strip(a, e, 0, y0, WALNUT); strip(a, e, y1, WALL_H, PAINT); from = e; }
      strip(from, x1, 0, 1.1, WALNUT); strip(from, x1, 1.1, WALL_H, PAINT);
      // Curtains between windows.
      for (const [a, e] of windowsOf(s)) for (const [x, k] of [[a, 1], [e, -1]] as const) for (let i = 0; i < 4; i++) b.box(i % 2 ? '#7d3a26' : '#8f452d', 0.08, 1.95, 0.05 + (i % 2) * 0.03, x + k * (0.02 + i * 0.075), 1.88, HALF_D - 0.08);
      if (THEME.christmas) {
        for (const t of XMAS_TREES) if (t.stage === s && t.z > -HALF_D) christmasTree(b, t.x, t.z, s ? 2.2 : 2.6);
        lightString(b, [x0 + 0.2, WALL_H - 0.35, -HALF_D + 0.15], [x1 - 0.2, WALL_H - 0.35, -HALF_D + 0.15], 3.5, 0.25); lightString(b, [x0 + 0.2, WALL_H - 0.35, HALF_D - 0.15], [x1 - 0.2, WALL_H - 0.35, HALF_D - 0.15], 3.5, 0.25);
      }
      b.build(g);
      this.bays.push(g); this.root.add(g);
      // Windows of a section that is still closed: drawn curtains, seen from the street.
      if (s) { const cl = new THREE.Group(), q = new Builder(pack); for (const [a, e] of windowsOf(s)) q.box('#6d2332', e - a, 1.9, 0.04, (a + e) / 2, 1.9, HALF_D - 0.05); q.build(cl, false); this.closed.push(cl); this.root.add(cl); }
    }
    const b = new Builder(pack);
    b.box(PAINT, 0.16, WALL_H, HALF_D * 2, 0, WALL_H / 2, 0); b.box(WALNUT, 0.2, 1.1, HALF_D * 2, 0, 0.55, 0); b.box(BRASS, 0.24, 0.07, HALF_D * 2, 0, 1.12, 0);
    for (let z = -3.75; z < 5; z += 2.5) b.box(OAK, 0.22, WALL_H, 0.1, 0, WALL_H / 2, z);
    b.build(this.wall); this.root.add(this.wall);

    for (const s of AD_SLOTS) {
      const [x, y, z, yaw, w, h] = s.at, mat = new THREE.MeshBasicMaterial({ color: s.id === SCREEN_SLOT ? '#ffffff' : '#d8d2c0' }), faces: THREE.Mesh[] = [];
      // On the street the poster sits a hair off the model and is pulled toward the camera, so it never flickers against it.
      if (s.street) { mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2; }
      for (const [fx, fy, fz, fyaw] of [[x, y, z, yaw] as const, ...(s.also ?? [])]) {
        // A column carries the picture round it: a sector of a cylinder as wide as the place.
        const geo = s.wrap ? new THREE.CylinderGeometry(s.wrap, s.wrap, h, 14, 1, true, -w / s.wrap / 2, w / s.wrap) : new THREE.PlaneGeometry(w, h), m = new THREE.Mesh(geo, mat);
        m.position.set(fx, fy, fz); m.rotation.y = fyaw; m.userData.slot = s.id; m.visible = s.id === SCREEN_SLOT; this.adMeshes.push(m); faces.push(m); // the title screen comes first and has no boards: see setAdsVisible
        if (s.id !== SCREEN_SLOT && !s.street) { const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.05), new THREE.MeshLambertMaterial({ color: '#4a3020' })); f.position.z = -0.035; m.add(f); }
        (s.id === 6 ? this.wall : this.root).add(m);
      }
      this.faces.set(s.id, faces);
    }
    this.screen = this.faces.get(SCREEN_SLOT)![0] as typeof this.screen;
    this.gate = new BarGate(pack); this.root.add(this.gate.root);
    const name = neonSign('name', 2.8);
    // Over the scullery door, midway between the two shelf units, with its bottom above their tops and every door frame.
    name.position.set(0.5, 2.8, -HALF_D + 0.12); this.root.add(name);
    // The stage under the karaoke screen: a low oak platform with a darker step edge.
    const { x0, x1, z0, z1, h } = PODIUM, deckTop = new THREE.MeshLambertMaterial({ color: '#7a4c33' }), edge = new THREE.MeshLambertMaterial({ color: '#3a2316' });
    const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), deckTop); top.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); top.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 0.01, z1 - z0), edge); lip.position.set(x0 - 0.03, h / 2, (z0 + z1) / 2);
    const side = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h + 0.01, 0.06), edge); side.position.set((x0 + x1) / 2, h / 2, z0 - 0.03); const side2 = side.clone(); side2.position.z = z1 + 0.03;
    this.root.add(top, lip, side, side2);
    // The consumer corner: a small deck on the floor, its screen tilted back towards the player, turned to face the room.
    const [px, py, pz, pw, ph, pyaw] = BOARD, stand = new THREE.Group(), oak = new THREE.MeshLambertMaterial({ color: OAK }), dark = new THREE.MeshLambertMaterial({ color: '#2b1a10' });
    const el = document.createElement('canvas'); el.width = 1024; el.height = 640; this.boardTex.image = el; this.boardTex.colorSpace = THREE.SRGBColorSpace; this.boardTex.anisotropy = 8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(pw, py - 0.25, 0.5), oak); body.position.set(0, (py - 0.25) / 2, 0); body.castShadow = true;
    const screen = new THREE.Group(), frame = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.08, ph + 0.08, 0.05), dark), sheet = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: this.boardTex }));
    sheet.position.z = 0.03; screen.add(frame, sheet); screen.position.set(0, py - 0.25 + ph / 2 * Math.cos(0.5), 0.02); screen.rotation.x = -0.5;
    stand.add(body, screen); stand.position.set(px, 0, pz); stand.rotation.y = pyaw; this.root.add(stand); this.showPlan(emptyPlan);
    this.apply(); this.slide(1);
  }

  private boardTex = new THREE.CanvasTexture(null as unknown as HTMLCanvasElement);
  private drawn = '';
  /** Redraws the plan on the wall when something on it has changed. */
  showPlan(p: PlanState): void {
    const key = `${p.left.toFixed(1)} ${p.people.map((m) => `${m.kind}${m.x.toFixed(1)},${m.z.toFixed(1)}`).join(' ')}`;
    if (key === this.drawn) return;
    this.drawn = key; drawBoard((this.boardTex.image as HTMLCanvasElement).getContext('2d')!, p); this.boardTex.needsUpdate = true;
  }

  /** Ads with several frames turn through them: one state per place. */
  private rotation = new Map<number, { tex: THREE.Texture[]; at: number; wait: number; flip: number; swapped: boolean }>();
  /** The faces of a slot share one material, so painting the first paints them all. */
  private paint(slot: number, t: THREE.Texture): void {
    const mat = this.faces.get(slot)![0].material as THREE.MeshBasicMaterial;
    if (slot === SCREEN_SLOT) this.idle = t;
    if (slot !== SCREEN_SLOT || !this.live) mat.map = t;
    mat.color.set('#ffffff'); mat.needsUpdate = true;
  }
  setAds(ads: Ad[]): void {
    for (const ad of ads) {
      const place = AD_SLOTS.find((s) => s.id === ad.slot);
      if (!place || !this.faces.has(ad.slot)) continue;
      const [, , , , w, h] = place.at, frames = [{ title: ad.title, subtitle: ad.subtitle, image_url: ad.image_url }, ...(ad.frames ?? [])].slice(0, AD_MAX_FRAMES);
      const old = this.rotation.get(ad.slot), st = { tex: [] as THREE.Texture[], at: Math.min(old?.at ?? 0, frames.length - 1), wait: old?.wait ?? 0, flip: 0, swapped: false };
      this.rotation.set(ad.slot, st);
      frames.forEach((f, k) => {
        st.tex[k] = adTexture({ ...ad, title: f.title, subtitle: f.subtitle }, w / h);
        if (k === st.at) this.paint(ad.slot, st.tex[k]);
        if (f.image_url) new THREE.ImageLoader().setCrossOrigin('anonymous').load(f.image_url, (img) => {
          // The picture fills the frame without stretching; the title and the link sit on a strip below.
          st.tex[k] = adPicture(img, { ...ad, title: f.title, subtitle: f.subtitle }, w / h);
          if (k === st.at && !st.flip) this.paint(ad.slot, st.tex[k]);
        });
      });
    }
  }
  setAdsVisible(visible: boolean): void { for (const mesh of this.adMeshes) if (mesh.userData.slot !== SCREEN_SLOT) mesh.visible = visible; }
  /** Turns the pictures of ads that have more than one: a quick flip every few seconds. */
  tickAds(dt: number): void {
    for (const [slot, st] of this.rotation) {
      const meshes = this.faces.get(slot);
      if (!meshes) continue;
      // A column keeps its shape: the picture changes at once instead of turning.
      const flat = !AD_SLOTS.find((x) => x.id === slot)?.wrap, turn = (k: number) => { for (const m of meshes) m.scale.x = k; };
      if (st.tex.length < 2 || (slot === SCREEN_SLOT && this.live)) { turn(1); continue; }
      if (!st.flip) { if ((st.wait += dt) > AD_ROTATE_S) { st.wait = 0; st.flip = 0.001; st.swapped = false; } continue; }
      st.flip += dt / 0.5;
      if (st.flip >= 0.5 && !st.swapped) { st.swapped = true; st.at = (st.at + 1) % st.tex.length; this.paint(slot, st.tex[st.at]); }
      if (st.flip >= 1) { st.flip = 0; turn(1); } else if (flat) turn(Math.max(0.04, Math.abs(Math.cos(st.flip * Math.PI))));
    }
  }
  private idle: THREE.Texture | null = null;
  private live = false;
  /** Karaoke takes over the screen; the ad returns afterwards. */
  play(t: THREE.Texture | null): void { this.live = !!t; this.shown = t; this.screen.material.map = t ?? this.idle; this.screen.material.needsUpdate = true; }
  private shown: THREE.Texture | null = null;
  /** Shows another picture on the screen for a moment (the singer's close-up); `null` brings back whatever play() put there. */
  borrow(t: THREE.Texture | null): void { this.screen.material.map = t ?? this.shown ?? this.idle; this.screen.material.needsUpdate = true; }

  private apply(): void { this.bays.forEach((g, s) => { g.visible = s <= Math.ceil(Math.max(0, (-7 - this.left) / BAY - 0.01)) || s <= this.stage; }); this.closed.forEach((g, i) => { g.visible = i + 1 > this.stage; }); }
  /** @returns true while the wall is moving. */
  /** Furniture the player has pushed away from its place. */
  get untidy(): boolean { return this.movers.some((m) => Math.hypot(m.mesh.position.x - m.hx, m.mesh.position.z - m.hz) > 0.04); }
  private returning = false;
  tidy(): void { this.returning = true; }
  /** One step of furniture: whoever walks into a piece pushes it a little; pieces that are being put back (or sat at) glide home. `held` says a seat at that place is taken. */
  moveFurniture(dt: number, who: THREE.Vector3, walking: boolean, held: (x: number, z: number) => boolean): void {
    let home = true;
    for (const m of this.movers) {
      const p = m.mesh.position, dx = p.x - who.x, dz = p.z - who.z, d = Math.hypot(dx, dz), back = this.returning || (m.chair && held(m.hx, m.hz));
      if (!back && walking && m.stage <= this.stage && d < m.r + 0.3 && d > 0.01 && Math.abs(who.y) < 1) {
        const ox = p.x - m.hx, oz = p.z - m.hz, k = 1.4 * dt;
        if (Math.hypot(ox + (dx / d) * k, oz + (dz / d) * k) < 0.45) { p.x += (dx / d) * k; p.z += (dz / d) * k; m.mesh.rotation.y += m.chair ? (dx / d) * k * 0.8 : 0; }
      } else if (back) {
        const k = Math.min(1, dt * 5); p.x += (m.hx - p.x) * k; p.z += (m.hz - p.z) * k; m.mesh.rotation.y += (m.yaw - m.mesh.rotation.y) * k;
        if (Math.hypot(p.x - m.hx, p.z - m.hz) < 0.01) { p.x = m.hx; p.z = m.hz; m.mesh.rotation.y = m.yaw; } else home = false;
      }
    }
    if (this.returning && home) this.returning = false;
  }
  slide(dt: number): boolean {
    const to = leftEdge(this.stage), d = to - this.left, moving = Math.abs(d) > 0.005;
    this.left = moving ? this.left + Math.sign(d) * Math.min(Math.abs(d), dt * 1.6) : to;
    this.wall.position.x = this.left - 0.1;
    this.apply();
    return moving;
  }
}
export { DOOR_X };
