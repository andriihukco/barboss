import * as THREE from 'three';
import { MAZE_Y } from '../game/maze';
import { allLoot } from '../game/raid/loot';
import { KIND_OF, type RaidBoomMsg, type RaidNote, type RaidPileMsg, type RaidShotMsg, type RaidSnap } from '../game/raid/net';
import { ITEMS, MONSTERS, type MonsterKind } from '../game/raid/rules';
import { model, type RaidModel } from './raidmodels';
import { raidSound } from '../ui/sound';

interface Mon { dead?: boolean; plain: THREE.Object3D[]; group: THREE.Group; kind: MonsterKind; hp: number; max: number; x: number; z: number; flash: number; bar: THREE.Sprite; mats: THREE.MeshStandardMaterial[] }
const FLOOR = MAZE_Y;
/** Loot that has a model; scrap stays a gem. */
const LOOT_MODEL: Partial<Record<keyof typeof ITEMS, RaidModel>> = { ammo: 'ammo', medkit: 'medkit', bomb: 'bomb', shotgun: 'shotgun' };
/** Longest side, metres, and the way it is measured. */
const SIZE: Record<MonsterKind, [number, 'long' | 'high']> = { crawler: [1.3, 'long'], spitter: [1.6, 'long'], boss: [2.6, 'high'] };
const std = (color: string, emissive = '#000000', k = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: k, roughness: 0.8 });

/** A raid's moving parts in the browser: loot on the floor, monsters, shot lines and bombs. Everything here only draws what the server says. */
export class RaidWorld {
  readonly root = new THREE.Group();
  private loot = new Map<string, { mesh: THREE.Object3D; x: number; z: number; t0: number }>();
  private mons = new Map<string, Mon>();
  private lines: { mesh: THREE.Line; life: number }[] = [];
  private bombs: { mesh: THREE.Mesh; at: number; life: number; boom: boolean }[] = [];
  private geo = { loot: new THREE.OctahedronGeometry(0.2), box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 14, 10) };

  constructor(seed: number) {
    for (const l of allLoot(seed)) {
      const info = ITEMS[l.kind], mesh = new THREE.Mesh(l.kind === 'crate' ? this.geo.box : this.geo.loot, l.kind === 'crate' ? std(info.color, '#3a2208', 0.3) : std(info.color, info.color, 0.9));
      if (l.kind === 'crate') mesh.scale.setScalar(0.5);
      mesh.position.set(l.x, FLOOR + 0.5, l.z); this.root.add(mesh);
      const entry = { mesh: mesh as THREE.Object3D, x: l.x, z: l.z, t0: Math.random() * 6 };
      this.loot.set(l.id, entry);
      const name = LOOT_MODEL[l.kind];
      if (name) void model(name, 0.5).then((m) => { if (!m || this.loot.get(l.id) !== entry) return; m.root.position.copy(mesh.position); this.root.remove(mesh); this.root.add(m.root); entry.mesh = m.root; });
    }
  }
  /** What a fallen body left: a small sack that anyone near may pick up like loot. */
  pile(p: RaidPileMsg): void {
    if (this.loot.has(p.id)) return;
    const mesh = new THREE.Mesh(this.geo.box, std('#6b4a2a', '#ff7a2a', 0.5));
    mesh.scale.set(0.45, 0.3, 0.35); mesh.position.set(p.x, FLOOR + 0.3, p.z); this.root.add(mesh);
    this.loot.set(p.id, { mesh, x: p.x, z: p.z, t0: Math.random() * 6 });
  }
  take(id: string): void { const l = this.loot.get(id); if (l) { this.root.remove(l.mesh); this.loot.delete(id); } }
  /** Where a piece of loot lies. */
  at(id: string): { x: number; z: number } | null { return this.loot.get(id) ?? null; }
  /** The nearest piece of loot within `r` of a point, if any. */
  near(x: number, z: number, r: number): string | null {
    let best: string | null = null, d = r;
    for (const [id, l] of this.loot) { const e = Math.hypot(l.x - x, l.z - z); if (e < d) { d = e; best = id; } }
    return best;
  }

  private body(kind: MonsterKind): Pick<Mon, 'group' | 'bar' | 'mats' | 'plain'> {
    const g = new THREE.Group(), mats: THREE.MeshStandardMaterial[] = [];
    const part = (color: string, em: string, k: number, w: number, h: number, d: number, x: number, y: number, z: number): void => {
      const m = std(color, em, k); m.userData.k = k; mats.push(m);
      const mesh = new THREE.Mesh(this.geo.box, m); mesh.scale.set(w, h, d); mesh.position.set(x, y, z); g.add(mesh);
    };
    const eye = (x: number, y: number, z: number, c: string): void => { const m = new THREE.MeshBasicMaterial({ color: c }), e = new THREE.Mesh(this.geo.box, m); e.scale.set(0.07, 0.07, 0.05); e.position.set(x, y, z); g.add(e); };
    if (kind === 'crawler') {
      part('#3d6b3a', '#1c3a1a', 0.5, 0.7, 0.35, 0.9, 0, 0.35, 0);
      for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) part('#2a4a28', '#10200f', 0.4, 0.1, 0.25, 0.1, x, 0.12, z);
      eye(-0.15, 0.42, 0.46, '#ff3b30'); eye(0.15, 0.42, 0.46, '#ff3b30');
    } else if (kind === 'spitter') {
      part('#7a4fb0', '#3a1a66', 0.6, 0.55, 0.9, 0.55, 0, 0.6, 0); part('#a77be0', '#4a2a80', 0.7, 0.4, 0.35, 0.4, 0, 1.2, 0.05);
      eye(-0.1, 1.25, 0.26, '#d6ff4a'); eye(0.1, 1.25, 0.26, '#d6ff4a');
    } else {
      part('#8a1f1a', '#4a0a08', 0.7, 1.5, 1.6, 1.2, 0, 0.9, 0); part('#b3302a', '#5a1210', 0.7, 0.9, 0.7, 0.8, 0, 1.9, 0.2);
      part('#e8d9b0', '#605a40', 0.3, 0.12, 0.5, 0.12, -0.4, 2.4, 0.2); part('#e8d9b0', '#605a40', 0.3, 0.12, 0.5, 0.12, 0.4, 2.4, 0.2);
      eye(-0.22, 1.95, 0.62, '#ffd24a'); eye(0.22, 1.95, 0.62, '#ffd24a');
    }
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ff4040', depthTest: false })); bar.renderOrder = 5; bar.scale.set(0.9, 0.09, 1);
    bar.position.y = kind === 'boss' ? 2.9 : kind === 'spitter' ? 1.65 : 0.85; bar.visible = false; g.add(bar);
    return { group: g, bar, mats, plain: g.children.filter((c) => c !== bar) };
  }
  /** The monsters the server listed: new ones appear, listed ones move on, those not listed go (they died or are out of sight). */
  setMonsters(list: [string, string, number, number, number][]): void {
    const seen = new Set<string>();
    for (const [id, k, x, z, hp] of list) {
      seen.add(id);
      let m = this.mons.get(id);
      if (!m) {
        const kind = KIND_OF[k] ?? 'crawler', b = this.body(kind);
        m = { ...b, kind, hp, max: MONSTERS[kind].hp, x, z, flash: 0 }; b.group.position.set(x, FLOOR, z); this.root.add(b.group); this.mons.set(id, m);
        const mine = m;
        void model(kind, SIZE[kind][0], SIZE[kind][1]).then((r) => {
          if (!r || mine.dead) return;
          for (const o of mine.plain) mine.group.remove(o);
          mine.group.add(r.root); mine.mats = r.mats; mine.bar.position.y = kind === 'boss' ? 2.9 : kind === 'spitter' ? 1.2 : 0.9;
        });
      }
      if (hp < m.hp) m.flash = 0.12;
      m.hp = hp; m.x = x; m.z = z;
    }
    for (const [id, m] of this.mons) if (!seen.has(id)) { m.dead = true; this.root.remove(m.group); for (const x of m.mats) x.dispose(); m.bar.material.dispose(); this.mons.delete(id); }
  }
  /** A shot: a thin line from the shooter along each pellet's way. */
  shot(s: RaidShotMsg): void {
    for (const e of s.ends) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(s.x, FLOOR + 1.1, s.z), new THREE.Vector3(e.x, FLOOR + 1.1, e.z)]), new THREE.LineBasicMaterial({ color: s.w === 'shotgun' ? '#ffb347' : '#fff3a8', transparent: true }));
      this.root.add(line); this.lines.push({ mesh: line, life: 0.14 });
    }
  }
  /** A bomb thrown (it glows until it goes off) or gone off (a fireball). */
  bomb(b: RaidBoomMsg): void {
    const mat = new THREE.MeshBasicMaterial({ color: b.boom ? '#ffb347' : '#ff5a2a', transparent: true, opacity: b.boom ? 0.7 : 1 }), mesh = new THREE.Mesh(this.geo.ball, mat);
    mesh.position.set(b.x, FLOOR + (b.boom ? 0.8 : 0.2), b.z); mesh.scale.setScalar(b.boom ? 0.4 : 0.14); this.root.add(mesh);
    this.bombs.push({ mesh, at: b.boom ? 0 : (b.fuse ?? 2500) / 1000, life: b.boom ? 0.4 : (b.fuse ?? 2500) / 1000, boom: !!b.boom });
  }
  update(dt: number, t: number): void {
    for (const l of this.loot.values()) { l.mesh.position.y = FLOOR + 0.5 + Math.sin(t * 2 + l.t0) * 0.06; l.mesh.rotation.y += dt * 1.5; }
    for (const m of this.mons.values()) {
      const p = m.group.position, k = Math.min(1, dt * 10), dx = m.x - p.x, dz = m.z - p.z;
      if (Math.hypot(dx, dz) > 0.02) m.group.rotation.y = Math.atan2(dx, dz);
      p.x += dx * k; p.z += dz * k; m.flash = Math.max(0, m.flash - dt);
      for (const mat of m.mats) mat.emissiveIntensity = m.flash > 0 ? 2.5 : (mat.userData.k as number);
      m.bar.visible = m.hp < m.max; m.bar.scale.x = Math.max(0.05, m.hp / m.max) * (m.kind === 'boss' ? 1.6 : 0.9);
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i]; l.life -= dt; (l.mesh.material as THREE.LineBasicMaterial).opacity = Math.max(0, l.life / 0.14);
      if (l.life <= 0) { this.root.remove(l.mesh); l.mesh.geometry.dispose(); (l.mesh.material as THREE.Material).dispose(); this.lines.splice(i, 1); }
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i]; b.life -= dt;
      if (b.boom) { b.mesh.scale.setScalar(0.4 + (1 - b.life / 0.4) * 2.6); (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.life / 0.4) * 0.7; }
      else b.mesh.scale.setScalar(0.14 + Math.abs(Math.sin(t * (6 + (1 - b.life / b.at) * 14))) * 0.05);
      if (b.life <= 0) { this.root.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); this.bombs.splice(i, 1); }
    }
  }
  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.material && !Array.isArray(m.material)) m.material.dispose(); if (m.geometry && !Object.values(this.geo).includes(m.geometry as never)) m.geometry.dispose(); });
    for (const g of Object.values(this.geo)) g.dispose();
  }
}

/** What the session needs from the engine. */
export interface RaidHost { scene: THREE.Scene; camera: THREE.Camera; el: HTMLElement; player: { pos: THREE.Vector3; yaw: number; holder: THREE.Object3D }; ask: (m: object) => void; /** A bomb is being thrown (the hero's hand plays it in first person). */ thrown?: () => void; /** The way the hero's eyes look, when seen through them (first person), else null. */ heading?: () => number | null; /** V: first person on or off. */ toggleView?: () => void; /** The trigger pulled on an empty magazine. */ dry?: () => void }

/** One raid in the browser: the world, the state the server last sent, the controls and the sounds. The panel is the HUD's (it listens to `bb-raid-snap`). */
export class RaidSession {
  readonly world: RaidWorld;
  private self: RaidSnap | null = null;
  private aim = 0; private fired = 0; private scan = 0;
  /** Loot asked for and when, so one pick-up is not asked for twice in a second. */
  private asked = new Map<string, number>();

  constructor(seed: number, private host: RaidHost) {
    this.world = new RaidWorld(seed); host.scene.add(this.world.root);
    // The HUD draws the minimap of this arena from the seed.
    dispatchEvent(new CustomEvent<number>('bb-raid-seed', { detail: seed }));
  }
  /** The way the hero last aimed (an ability is thrown or cast that way). */
  aimYaw(): number { return this.host.heading?.() ?? (this.aim || this.host.player.yaw); }
  /** How loud something at (x, z) is for this player: full within 4 m, gone at 30 m. */
  private near(x: number, z: number): number { const p = this.host.player.pos, d = Math.hypot(x - p.x, z - p.z); return Math.max(0, Math.min(1, (30 - d) / 26)); }
  /** The body's state from the server, five times a second. */
  state(s: RaidSnap): void {
    const was = this.self;
    this.self = s; this.world.setMonsters(s.mons);
    if (was) {
      if (s.hp < was.hp && s.alive) raidSound('hurt');
      if (s.reloading && !was.reloading) raidSound('reload');
      if (s.healing && !was.healing) raidSound('heal');
      if (s.exit > 0 && was.exit === 0) raidSound('exit');
    }
    if (s.out && s.alive) raidSound('storm');
    dispatchEvent(new CustomEvent<RaidSnap>('bb-raid-snap', { detail: s }));
  }
  shot(s: RaidShotMsg): void { this.world.shot(s); raidSound(s.w === 'shotgun' ? 'shotgun' : 'shot', this.near(s.x, s.z)); }
  loot(id: string): void { const at = this.world.at(id); this.world.take(id); if (at && this.near(at.x, at.z) > 0.85) raidSound('pick'); }
  pile(p: RaidPileMsg): void { this.world.pile(p); }
  bomb(b: RaidBoomMsg): void { this.world.bomb(b); if (b.boom) raidSound('boom', this.near(b.x, b.z)); }
  /** The server's word on a pick-up: a full pack stops being asked for the same thing for a while, and the player is told. */
  note(n: RaidNote): void {
    if (n.what === 'full' && n.id) this.asked.set(n.id, performance.now() + 15000);
    dispatchEvent(new CustomEvent<RaidNote>('bb-raid-note', { detail: n }));
  }
  /** A tap or a click fires towards the point on the floor under it; walking is the keys and the stick. */
  fire(x: number, y: number): void {
    const now = performance.now(), { el, camera, player } = this.host;
    if (now - this.fired < 120 || !this.self?.alive) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / el.clientWidth) * 2 - 1, 1 - (y / el.clientHeight) * 2), camera);
    const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(MAZE_Y + 1)), new THREE.Vector3());
    if (!at) return;
    this.aim = Math.atan2(at.x - player.pos.x, at.z - player.pos.z); this.fired = now;
    player.yaw = this.aim; player.holder.rotation.y = this.aim;
    this.shoot(this.aim);
  }
  /** First person: a tap, a click or the fire button fires the way the eyes look, at once, the body turning to it. */
  fireYaw(yaw: number): void {
    const now = performance.now(), { player } = this.host;
    if (now - this.fired < 120 || !this.self?.alive) return;
    this.aim = yaw; this.fired = now; player.yaw = yaw; player.holder.rotation.y = yaw;
    this.shoot(yaw);
  }
  private shoot(yaw: number): void {
    if (this.self && this.self.mag === 0 && !this.self.reloading) { raidSound('empty'); this.host.dry?.(); }
    this.host.ask({ t: 'rf', yaw });
  }
  /** What the panel's buttons and the keys do. A bomb goes where the hero last aimed. */
  act(a: 'reload' | 'medkit' | 'bomb' | 'switch'): void {
    if (!this.self?.alive) return;
    const yaw = this.host.heading?.() ?? (this.aim || this.host.player.yaw);
    if (a === 'reload') this.host.ask({ t: 'rr' });
    else if (a === 'medkit') this.host.ask({ t: 'ru', what: 'medkit' });
    else if (a === 'bomb') { if (this.self.bombs > 0) this.host.thrown?.(); this.host.ask({ t: 'ru', what: 'bomb', yaw, d: 5 }); }
    else this.host.ask({ t: 'rv', w: this.self.w === 'pistol' ? 'shotgun' : 'pistol' });
  }
  /** R reloads, Q uses a medkit, G throws a bomb, 1 and 2 pick the weapon, Space fires where the hero last aimed. */
  key(code: string): void {
    if (!this.self?.alive) return;
    if (code === 'KeyR') this.act('reload');
    else if (code === 'KeyQ') this.act('medkit');
    else if (code === 'KeyG') this.act('bomb');
    else if (code === 'Digit1') this.host.ask({ t: 'rv', w: 'pistol' });
    else if (code === 'Digit2') this.host.ask({ t: 'rv', w: 'shotgun' });
    else if (code === 'KeyV') this.host.toggleView?.();
    else if (code === 'Space') { const h = this.host.heading?.(); if (h != null) this.fireYaw(h); else { const now = performance.now(); if (now - this.fired >= 120) { this.fired = now; this.shoot(this.aim || this.host.player.yaw); } } }
  }
  /** Every frame: the world's moving parts, and loot in reach is asked for. */
  update(dt: number, t: number): void {
    this.world.update(dt, t);
    this.scan -= dt;
    if (this.scan > 0 || !this.self?.alive) return;
    this.scan = 0.2;
    const p = this.host.player.pos, id = this.world.near(p.x, p.z, 1.3), now = performance.now();
    if (id && now - (this.asked.get(id) ?? 0) > 1000) { this.asked.set(id, now); this.host.ask({ t: 'rg', id }); }
  }
  dispose(): void { this.world.dispose(); }
}
