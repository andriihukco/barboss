import * as THREE from 'three';
export { skyClouds } from './heaven';
import { findModel, glow } from './findmodels';
import { sign } from './sign';
import { CELL, DOOR, DOOR_TOP, FIND, MAZE_BOARD, MAZE_MIRROR, MAZE_H, MAZE_Y, PICK_R, WALL_T, around, catStash, catWay, cellAt, cellCenter, depthOf, doorsOf, findsIn, propsOf, roomKind, sameCell, type Cell, type Find, type FindKind, type MazeProp } from '../game/maze';
import type { Pack } from '../models/pack';
import { Builder } from './build';
import { inArena, isMirror, raidDoors } from '../game/raid/arena';
import { mirrorBarWallsIn } from '../game/raid/mirrorbar';
import { RAID } from '../game/raid/rules';

/** Rooms built in every direction from the hero's: the same reach as the people heard (NEAR_ROOMS), the fog hides the edge. */
const BUILT = 3;
/** The doorway's top; above it a lintel of wall. */
/** The colours of the walls, their low band, the carpet, the ceiling and its lamps: warm near the entrance, stranger deeper in. */
interface Palette { wall: string; low: string; carpet: string; ceil: string; lamp: string; fog: string }
const PALETTES: [number, Palette][] = [
  [0, { wall: '#e6d28c', low: '#c4ac66', carpet: '#a38f58', ceil: '#efe6c4', lamp: '#fff6d0', fog: '#d8c890' }],
  [10, { wall: '#f0c4a2', low: '#d29b7d', carpet: '#8d6b61', ceil: '#f6e2d0', lamp: '#ffe2c6', fog: '#e0b597' }],
  [25, { wall: '#cbbbe8', low: '#a596c8', carpet: '#5d5378', ceil: '#e6def5', lamp: '#f1e3ff', fog: '#b7a8d6' }],
  [50, { wall: '#a9dccf', low: '#7db6a8', carpet: '#3e6b63', ceil: '#d8f0ea', lamp: '#d8fff6', fog: '#93c7b9' }],
];
/** The maze seen through the upper floor's mirror: heaven, all light blue, open to the sky. */
const SKY: Palette = { wall: '#d4eaff', low: '#a9cdee', carpet: '#bcd9f4', ceil: '#e8f4ff', lamp: '#ffffff', fog: '#dcefff' };
const SKY_GOLD: Palette = { wall: '#fff1c4', low: '#e9d08c', carpet: '#f4e2a8', ceil: '#fffaf0', lamp: '#ffffff', fog: '#fff3d6' };
/** The maze seen through the cellar's mirror: hell, embers and soot. */
const HELL: Palette = { wall: '#5a1410', low: '#2e0807', carpet: '#1c0403', ceil: '#2a0606', lamp: '#ff6a2a', fog: '#3c0806' };
const HELL_GOLD: Palette = { wall: '#9a3a12', low: '#5c1c08', carpet: '#2c0a04', ceil: '#4a1206', lamp: '#ffb04a', fog: '#6a1a08' };
const GOLD: Palette = { wall: '#f1c84b', low: '#c99a2c', carpet: '#8a5a12', ceil: '#fbe7a6', lamp: '#fff2bf', fog: '#e8c262' };
export const paletteAt = (c: Cell): Palette => PALETTES.reduce((p, [from, pal]) => (depthOf(c) >= from ? pal : p), PALETTES[0][1]);
const key = (c: Cell) => `${c.i},${c.j}`;


interface BuiltRoom { group: THREE.Group; pickers: THREE.Mesh[] }
interface Shown { find: Find; mesh: THREE.Mesh; halo: THREE.Mesh; t0: number }

/** Задзеркалля in the browser: the rooms near the hero, their finds and the lost cats. Rooms further than BUILT are let go. */
export class MazeWorld {
  readonly root = new THREE.Group();
  /** A plane under the hero for taps on the floor; it moves along. */
  readonly floorPick: THREE.Mesh;
  private rooms = new Map<string, BuiltRoom>();
  private shown = new Map<string, Shown>();
  private shapes = new Map<FindKind, THREE.BufferGeometry>();
  private center: Cell | null = null;
  /** Taken by this player (common finds) or by the hall (rare ones): not drawn. */
  readonly taken = new Set<string>();
  /** The cat this player is following, if any: where it is, its way and how far along it is. */
  private cat: { home: string; mesh: THREE.Group; way: THREE.Vector3[]; at: number; pos: THREE.Vector3; done: boolean } | null = null;
  private cats = new Map<string, THREE.Group>();
  seed = 0;
  /** A raid's arena: a square of rooms with its rim shut, and no finds or cats. */
  private bounded = false;
  setBounded(on: boolean): void {
    if (on === this.bounded) return;
    this.bounded = on; this.center = null; this.queue = [];
    for (const k of [...this.rooms.keys()]) this.drop(k);
  }
  /** Through the upper floor's mirror the maze is heaven (light blue, no ceilings, clouds overhead), through the cellar's it is hell (red,
   *  shades in the rooms). Rooms are let go when the maze is left, so the next visit builds anew. */
  theme: 'heaven' | 'hell' = 'heaven';
  /** A room whose kind is told once on arrival (the HUD and the server both note it). */
  onRoom: (c: Cell, kind: ReturnType<typeof roomKind>) => void = () => undefined;

  constructor(private pack: Pack) {
    this.root.visible = false;
    this.floorPick = new THREE.Mesh(new THREE.PlaneGeometry(CELL * (BUILT * 2 + 1), CELL * (BUILT * 2 + 1)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
    this.floorPick.position.y = MAZE_Y + 0.02; this.floorPick.userData = { floorPick: true, floorLayer: 'maze' };
    this.root.add(this.floorPick);
  }
  /** Everything that a tap may land on: the floor and the machines. */
  get pickers(): THREE.Object3D[] { return [this.floorPick, ...[...this.rooms.values()].flatMap((r) => r.pickers)]; }

  /** A new day's maze (or the first): every room is built again from the seed. */
  setSeed(seed: number): void {
    if (seed === this.seed) return;
    this.seed = seed; this.center = null; this.queue = []; this.taken.clear(); this.cat = null;
    for (const k of [...this.rooms.keys()]) this.drop(k);
  }
  show(on: boolean): void { this.root.visible = on; if (!on) { for (const k of [...this.rooms.keys()]) this.drop(k); this.center = null; this.queue = []; this.cat = null; } }

  /** After a jump (to a friend): the next frame builds the whole window round the new place at once. */
  recentre(): void { this.center = null; this.queue = []; }
  /** Rooms still to build round the hero, nearest first: one a frame, so a doorway never costs a whole row of rooms at once. */
  private queue: Cell[] = [];
  /** Builds and lets go of rooms as the hero walks, and turns the finds. True while rooms are still being built (the caller then waits with its own heavy work). */
  update(dt: number, at: THREE.Vector3, t: number): boolean {
    if (!this.root.visible) return false;
    const c = cellAt(at.x, at.z);
    if (!this.center || !sameCell(c, this.center)) {
      const was = this.center; this.center = c;
      const near = around(c, BUILT).filter((r) => !this.bounded || (isMirror(this.seed) ? Math.abs(r.i) <= 5 && Math.abs(r.j) <= 3 : inArena(r))), want = new Set(near.map(key));
      for (const k of [...this.rooms.keys()]) if (!want.has(k)) this.drop(k);
      this.queue = near.filter((r) => !this.rooms.has(key(r)));
      // Coming in: the whole window at once, behind the step into the mirror.
      if (!was) { for (const r of this.queue) this.build(r); this.queue = []; }
      if (was) this.onRoom(c, roomKind(this.seed, c));
    }
    let busy = false;
    while (this.queue.length) { const r = this.queue.shift()!; if (this.rooms.has(key(r))) continue; this.build(r); busy = true; break; }
    this.floorPick.position.set(cellCenter(c).x, MAZE_Y + 0.02, cellCenter(c).z);
    for (const s of this.shown.values()) {
      const big = s.find.kind === 'chest' || s.find.kind === 'stash', bob = Math.sin(t * 2 + s.t0);
      s.mesh.position.y = MAZE_Y + (big ? (s.find.kind === 'chest' ? 0.27 : 0.18) : 0.68 + bob * 0.06);
      if (!big) { s.mesh.rotation.y += dt * 1.2; s.mesh.rotation.z = Math.sin(t * 1.3 + s.t0) * 0.15; }
      s.halo.scale.setScalar((s.find.kind === 'chest' ? 1.9 : 1) * (0.9 + bob * 0.08));
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i]; p.life -= dt; p.v.y -= 4 * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.rotation.y += dt * 8;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / 0.75);
      if (p.life <= 0) { this.root.remove(p.mesh); (p.mesh.material as THREE.Material).dispose(); this.sparks.splice(i, 1); }
    }
    this.walkCat(dt, at, t);
    return busy;
  }
  /** The nearest find the hero stands on, if any. */
  near(at: THREE.Vector3): Find | null {
    let best: Find | null = null, bd = PICK_R;
    for (const s of this.shown.values()) { const d = Math.hypot(s.find.x - at.x, s.find.z - at.z); if (d < bd) { bd = d; best = s.find; } }
    return best;
  }
  /** Picked (or taken by someone else in the hall): gone from sight. `back` returns it when the server said no. */
  take(id: string): void {
    this.taken.add(id); const s = this.shown.get(id);
    if (!s) return;
    if (s.mesh.visible) this.burst(s.mesh.getWorldPosition(new THREE.Vector3()), FIND[s.find.kind].color);
    s.mesh.visible = false; s.halo.visible = false;
  }
  back(id: string): void { this.taken.delete(id); const s = this.shown.get(id); if (s) { s.mesh.visible = true; s.halo.visible = true; } }
  fogColor(c: Cell): string { return this.pal(c).fog; }
  private pal(c: Cell): Palette { const gold = roomKind(this.seed, c) === 'golden'; return this.theme === 'heaven' ? (gold ? SKY_GOLD : SKY) : this.theme === 'hell' ? (gold ? HELL_GOLD : HELL) : gold ? GOLD : paletteAt(c); }

  private drop(k: string): void {
    const r = this.rooms.get(k);
    if (!r) return;
    this.root.remove(r.group);
    const shared = new Set<THREE.BufferGeometry>([...this.shapes.values(), this.haloShape]);
    r.group.traverse((o) => { if (o instanceof THREE.Mesh && !shared.has(o.geometry)) o.geometry.dispose(); });
    this.rooms.delete(k);
    for (const [id, s] of this.shown) if (`${s.find.cell.i},${s.find.cell.j}` === k) this.shown.delete(id);
    this.cats.delete(k);
  }

  private build(c: Cell): void {
    const kind = roomKind(this.seed, c), pal = this.pal(c), flip = kind === 'flip';
    const { x, z } = cellCenter(c), y = MAZE_Y, h = CELL / 2, o = this.bounded ? raidDoors(this.seed, c) : doorsOf(this.seed, c), b = new Builder(this.pack);
    const group = new THREE.Group(), pickers: THREE.Mesh[] = [];
    // The carpet and the ceiling; in a flipped room they swap, lamps and all.
    b.box(flip ? pal.ceil : pal.carpet, CELL, 0.04, CELL, x, y - 0.02, z);
    if (this.theme !== 'heaven') b.box(flip ? pal.carpet : pal.ceil, CELL, 0.06, CELL, x, y + MAZE_H + 0.03, z);
    if (this.theme !== 'heaven') for (const [dx, dz] of [[-1.3, -1.3], [1.3, 1.3]]) b.box(pal.lamp, 1.2, 0.03, 0.6, x + dx, flip ? y + 0.03 : y + MAZE_H - 0.01, z + dz, true);
    // The mirror bar is drawn from its own list of walls, cut by room.
    if (this.bounded && isMirror(this.seed)) {
      for (const r of mirrorBarWallsIn(c)) { b.box(pal.wall, r.w, MAZE_H, r.d, r.x, y + MAZE_H / 2, r.z); b.box(pal.low, r.w + 0.02, 0.14, r.d + 0.02, r.x, y + 0.07, r.z); b.box(pal.low, r.w + 0.02, 0.05, r.d + 0.02, r.x, y + 1.0, r.z); }
      b.build(group, false); this.rooms.set(key(c), { group, pickers: [] }); this.root.add(group);
      return;
    }
    // The north and west sides belong to this room; south and east to the next ones, so no wall is built twice.
    const side = (cx: number, cz: number, along: 'x' | 'z', open: boolean): void => {
      const run = (a: number, len: number): void => {
        const [px, pz, w, d] = along === 'x' ? [cx + a, cz, len, WALL_T] : [cx, cz + a, WALL_T, len];
        b.box(pal.wall, w, MAZE_H, d, px, y + MAZE_H / 2, pz); b.box(pal.low, w + 0.02, 0.14, d + 0.02, px, y + 0.07, pz);
        b.box(pal.low, w + 0.02, 0.05, d + 0.02, px, y + 1.0, pz);
      };
      if (!open) return run(0, CELL + WALL_T);
      const len = h - DOOR / 2;
      for (const k of [-1, 1]) run(k * (DOOR / 2 + len / 2), len + WALL_T / 2);
      const [px, pz, w, d] = along === 'x' ? [cx, cz, DOOR, WALL_T] : [cx, cz, WALL_T, DOOR];
      b.box(pal.wall, w, MAZE_H - DOOR_TOP, d, px, y + (MAZE_H + DOOR_TOP) / 2, pz);
    };
    side(x, z - h, 'x', o.n); side(x - h, z, 'z', o.w);
    // In an arena nothing is built outside it, so the rooms on the south and east rim close their own far sides.
    if (this.bounded && c.j === RAID.radius) side(x, z + h, 'x', false);
    if (this.bounded && c.i === RAID.radius) side(x + h, z, 'z', false);
    for (const p of propsOf(this.seed, c)) this.prop(b, p, flip, pickers);
    b.build(group, false);
    if (kind === 'entry') { const s = sign('ЗАДЗЕРКАЛЛЯ', 1.3, 0.24); s.position.set(x + MAZE_MIRROR.x, y + 2.5, z - h + WALL_T / 2 + 0.01); group.add(s); }
    // The lobby of the round matches: a board on the wall next to the mirror (the page opens the team sheet when the hero stands before it).
    if (kind === 'entry') {
      const bz = z - h + WALL_T / 2 + 0.05, bb = new Builder(this.pack), bx = x + MAZE_BOARD.x;
      bb.box('#4a3426', 1.7, 1.2, 0.08, bx, y + 1.4, bz); bb.box('#f3ead4', 1.5, 1.0, 0.04, bx, y + 1.4, bz + 0.05);
      for (const [dx, dy] of [[-0.45, 0.2], [0.1, 0.25], [0.5, -0.15], [-0.3, -0.25]]) bb.box('#c8283f', 0.28, 0.2, 0.02, bx + dx, y + 1.4 + dy, bz + 0.08);
      bb.build(group, false);
      const t = sign('ДОШКА МАТЧІВ', 1.4, 0.22); t.position.set(bx, y + 2.28, bz + 0.01); group.add(t);
    }
    // A raid's rooms hold only walls and furniture: no finds, no cats, nothing to tap.
    if (this.bounded) { this.rooms.set(key(c), { group, pickers: [] }); this.root.add(group); return; }
    if (kind === 'cat' && (!this.cat || this.cat.home !== key(c))) { const cat = this.catMesh(); cat.position.set(x, y, z + 0.4); group.add(cat); this.cats.set(key(c), cat); }
    for (const f of findsIn(this.seed, c)) this.addFind(f, group);
    const stash = catStash(this.seed, c);
    if (stash && this.rooms.has(key(stash.cell))) this.addFind(stash, this.rooms.get(key(stash.cell))!.group);
    // A stash whose cat room was built first is placed when its own room comes.
    for (const r of around(c, 3)) { const s = catStash(this.seed, r); if (s && sameCell(s.cell, c)) this.addFind(s, group); }
    for (const pk of pickers) group.add(pk);
    this.root.add(group); this.rooms.set(key(c), { group, pickers });
  }

  private prop(b: Builder, p: MazeProp, flip: boolean, pickers: THREE.Mesh[]): void {
    const y = MAZE_Y;
    if (p.model === 'pillar') { b.box('#d8c79a', p.w, MAZE_H, p.d, p.x, y + MAZE_H / 2, p.z); b.box('#b39b62', p.w + 0.06, 0.14, p.d + 0.06, p.x, y + 0.07, p.z); }
    else if (p.model === 'chest') return;
    else if (flip) b.model(p.model, p.x, y + MAZE_H, p.z, p.yaw, {}, false, true);
    else b.model(p.model, p.x, y, p.z, p.yaw);
    if (p.act === 'dice') { b.box('#fbfbf5', 0.07, 0.07, 0.07, p.x - 0.06, y + 0.8, p.z); b.box('#fbfbf5', 0.07, 0.07, 0.07, p.x + 0.07, y + 0.8, p.z + 0.04); }
    if (!p.act) return;
    const pick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.6, p.w), 1.6, Math.max(0.6, p.d)), new THREE.MeshBasicMaterial({ visible: false }));
    pick.position.set(p.x, y + 0.8, p.z); pick.userData = { mazeProp: p };
    pickers.push(pick);
  }

  /** Every find in its own colours, a little lit from inside so it shows in a dim room. */
  private findMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.08 });
  private haloShape = new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2);
  private halos = new Map<string, THREE.MeshBasicMaterial>();
  private haloMat(color: string): THREE.MeshBasicMaterial {
    let m = this.halos.get(color);
    if (!m) { m = new THREE.MeshBasicMaterial({ color, map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }); this.halos.set(color, m); }
    return m;
  }
  /** Sparks flying off a find as it is picked up. */
  private sparks: { mesh: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private sparkShape = new THREE.OctahedronGeometry(0.035);
  private burst(at: THREE.Vector3, color: string): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, up = 1.2 + Math.random() * 1.4, out = 0.8 + Math.random() * 0.9;
      const mesh = new THREE.Mesh(this.sparkShape, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
      mesh.position.copy(at); this.root.add(mesh);
      this.sparks.push({ mesh, v: new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out), life: 0.75 });
    }
  }
  private addFind(f: Find, group: THREE.Group): void {
    if (this.shown.has(f.id)) return;
    let g = this.shapes.get(f.kind);
    if (!g) { g = findModel(f.kind); this.shapes.set(f.kind, g); }
    const mesh = new THREE.Mesh(g, this.findMat), halo = new THREE.Mesh(this.haloShape, this.haloMat(FIND[f.kind].color));
    halo.scale.setScalar(f.kind === 'chest' ? 1.9 : 1);
    // Big enough to tell a cherry from a lime across a room.
    if (f.kind !== 'chest') mesh.scale.setScalar(1.5);
    mesh.position.set(f.x, MAZE_Y + 0.6, f.z); halo.position.set(f.x, MAZE_Y + 0.015, f.z);
    if (this.taken.has(f.id)) { mesh.visible = false; halo.visible = false; }
    group.add(mesh, halo);
    this.shown.set(f.id, { find: f, mesh, halo, t0: (f.x * 7 + f.z * 3) % 6 });
  }

  /** A small cat, all corners: a body, a head with ears, a tail. */
  private catMesh(): THREE.Group {
    const b = new Builder(this.pack), g = new THREE.Group(), fur = '#3a3340', light = '#f1e4d0';
    b.box(fur, 0.18, 0.16, 0.36, 0, 0.18, 0); b.box(fur, 0.16, 0.15, 0.15, 0, 0.32, -0.2);
    for (const k of [-0.05, 0.05]) b.box(fur, 0.04, 0.06, 0.03, k, 0.42, -0.21);
    b.box(light, 0.1, 0.05, 0.02, 0, 0.3, -0.28); b.box(fur, 0.04, 0.04, 0.26, 0, 0.3, 0.27);
    for (const [a, c] of [[-0.06, -0.12], [0.06, -0.12], [-0.06, 0.12], [0.06, 0.12]]) b.box(fur, 0.04, 0.12, 0.04, a, 0.06, c);
    for (const k of [-0.04, 0.04]) b.box('#ffe680', 0.025, 0.025, 0.01, k, 0.34, -0.28, true);
    b.build(g, false);
    return g;
  }
  /** Close to a cat, it gets up and leads on, waiting whenever the hero falls behind; at the stash it sits down. */
  private walkCat(dt: number, at: THREE.Vector3, t: number): void {
    if (!this.cat && this.center) {
      for (const [k, mesh] of this.cats) {
        if (mesh.position.distanceTo(at) > 2.2) continue;
        const [i, j] = k.split(',').map(Number), home = { i, j }, cells = catWay(this.seed, home), stash = catStash(this.seed, home);
        if (!stash || this.taken.has(stash.id)) continue;
        // Room centre to room centre through the doorway between them, then to the stash.
        const way: THREE.Vector3[] = [mesh.position.clone()];
        for (let n = 1; n < cells.length; n++) {
          const a = cellCenter(cells[n - 1]), bb = cellCenter(cells[n]);
          way.push(new THREE.Vector3((a.x + bb.x) / 2, MAZE_Y, (a.z + bb.z) / 2), new THREE.Vector3(bb.x, MAZE_Y, bb.z));
        }
        way.push(new THREE.Vector3(stash.x - 0.5, MAZE_Y, stash.z));
        // The cat leaves its room's group for the maze's own, so it is not let go with the room it was born in.
        this.root.attach(mesh); this.cats.delete(k);
        this.cat = { home: k, mesh, way, at: 0, pos: mesh.position, done: false };
        break;
      }
    }
    const c = this.cat;
    if (!c || c.done) { if (c) c.mesh.position.y = MAZE_Y + Math.abs(Math.sin(t * 1.5)) * 0.01; return; }
    const next = c.way[c.at + 1];
    if (!next) { c.done = true; return; }
    if (c.pos.distanceTo(at) > 4.5) return;
    const step = dt * 1.5, d = next.clone().sub(c.pos);
    if (d.length() <= step) { c.pos.copy(next); c.at++; } else { c.pos.add(d.normalize().multiplyScalar(step)); c.mesh.rotation.y = Math.atan2(d.x, d.z) + Math.PI; }
    c.mesh.position.y = MAZE_Y + Math.abs(Math.sin(t * 12)) * 0.03;
  }
}

