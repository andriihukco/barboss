import * as THREE from 'three';
import { ATM_X, BACKROOMS, GAMES_PROPS, HALF_D, PHARMACY_X, PROPS, STATIONS, type Station } from '../game/layout';
import type { Pack } from '../models/pack';
import type { Bike } from './Bikes';
import type { Pet } from './Pet';
import type { Mover } from './room';
import type { Sim } from './Sim';

/** What the player can use right now. */
export type Focus = { station: Station } | { sim: Sim } | { pet: Pet } | { bike: Bike };
export interface Around { pos: THREE.Vector3; yaw: number; stage: number; dark: boolean; people: Sim[]; movers: Mover[]; pet: Pet | null; /** Bicycles nobody rides. */ bikes: Bike[]; width: number; height: number; scale: number }

const BLUE = new THREE.Color('#38d6ff'), YELLOW = new THREE.Color('#ffe23d');
/** Things without a model of their own that are not as large as the place one clicks. */
const SHAPE: Record<string, Station['box']> = { atm: [ATM_X, 0.88, HALF_D + 0.36, 0.82, 1.77, 0.5], pharmacy: [PHARMACY_X + 0.35, 1.75, HALF_D + 0.22, 4.2, 2.1, 0.1] };
const FAR = 3.2, NEAR = 1.25, MOST = 3;
const screen = { value: new THREE.Vector2(1, 1) };

/** Marks the shape itself, so that only the rim around it is drawn. */
const mask = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
function rim(): { mat: THREE.MeshBasicMaterial; px: { value: number } } {
  const px = { value: 2 }, mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
  mat.onBeforeCompile = (s) => {
    s.uniforms.px = px; s.uniforms.screen = screen;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float px; uniform vec2 screen;').replace('#include <project_vertex>', `#include <project_vertex>
      #ifndef USE_SKINNING
        vec3 objectNormal = normal;
      #endif
      vec2 way = (projectionMatrix * modelViewMatrix * vec4(objectNormal, 0.0)).xy * screen;
      gl_Position.xy += way / max(length(way), 1e-5) * px * 2.0 / screen * gl_Position.w;`);
  };
  mat.customProgramCacheKey = () => 'rim';
  return { mat, px };
}

/** Corners that touch share one normal: the rim stays closed around hard edges. */
export function smooth(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), p = src.getAttribute('position'), n = src.getAttribute('normal'), at = new Map<string, THREE.Vector3[]>(), key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = new THREE.Vector3().fromBufferAttribute(n, i), list = at.get(k); if (!list) at.set(k, [v]); else if (list.every((o) => o.dot(v) < 0.98)) list.push(v); }
  const sums = new Map([...at].map(([k, l]) => [k, l.reduce((a, v) => a.add(v), new THREE.Vector3()).normalize()])), out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) sums.get(key(i))!.toArray(out, i * 3);
  g.setAttribute('position', p); g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); g.setIndex(src.index);
  for (const a of ['skinIndex', 'skinWeight']) if (src.hasAttribute(a)) g.setAttribute(a, src.getAttribute(a));
  return g;
}

interface Glow { root: THREE.Group; mat: THREE.MeshBasicMaterial; px: { value: number }; mover?: Mover; on: number }
const gap = (s: Station, p: THREE.Vector3) => Math.hypot(Math.max(0, Math.abs(p.x - s.box[0]) - s.box[3] / 2), Math.max(0, Math.abs(p.z - s.box[2]) - s.box[5] / 2));
/** People see only what is in the same room. */
export const roomAt = (x: number, z: number): string => (z > HALF_D + 0.1 ? 'street' : z > -HALF_D ? 'hall' : (BACKROOMS.find((b) => x > b.x0 && x < b.x1)?.id ?? 'hall'));

/** A thin neon line around everything that can be used, and a stronger one around what the player is next to. */
export class Hints {
  private glows = new Map<string, Glow>();
  private person: { mesh: THREE.SkinnedMesh; parts: THREE.SkinnedMesh[]; mat: THREE.MeshBasicMaterial; px: { value: number }; geo: THREE.BufferGeometry } | null = null;
  private wheels = new Map<number, Glow>();
  private near: Station[] = [];
  private wait = 0; private time = 0;
  focus: Focus | null = null;
  color = BLUE;

  constructor(private scene: THREE.Scene, private pack: Pack) {}

  private make(st: Station, movers: Mover[]): Glow {
    const { mat, px } = rim(), root = new THREE.Group(), [x, y, z, w, h, d] = SHAPE[st.id] ?? st.box;
    const add = (g: THREE.BufferGeometry, at: [number, number, number], yaw = 0) => { for (const m of [mask, mat]) { const o = new THREE.Mesh(g, m); o.position.set(...at); o.rotation.y = yaw; o.renderOrder = m === mask ? 50 : 51; root.add(o); } };
    const found = st.id === 'karaoke' ? [] : [...PROPS, ...GAMES_PROPS].filter((p) => p.stage === st.stage && p.y === undefined && !p.model.startsWith('carpet') && Math.abs(p.x - x) < w / 2 + 0.05 && Math.abs(p.z - z) < d / 2 + 0.05);
    const mover = found.length === 1 ? movers.find((m) => m.hx === found[0].x && m.hz === found[0].z) : undefined;
    if (mover) add(smooth(this.pack.asset(found[0].model)), [0, 0, 0]);
    else for (const p of found) add(smooth(this.pack.asset(p.model)), [p.x, 0, p.z], p.yaw);
    if (!found.length) add(smooth(new THREE.BoxGeometry(w, h, d)), [x, y, z]);
    root.visible = false; this.scene.add(root);
    return { root, mat, px, mover, on: 0 };
  }
  private wheel(b: Bike): Glow {
    const { mat, px } = rim(), root = new THREE.Group(), geo = smooth(b.root.geometry);
    for (const m of [mask, mat]) { const o = new THREE.Mesh(geo, m); o.renderOrder = m === mask ? 50 : 51; root.add(o); }
    this.scene.add(root); return { root, mat, px, on: 0 };
  }
  private show(mesh: THREE.SkinnedMesh | undefined): void {
    const old = this.person;
    if (old?.mesh === mesh) return;
    if (old) { for (const p of old.parts) p.removeFromParent(); old.geo.dispose(); old.mat.dispose(); this.person = null; }
    if (!mesh) return;
    const { mat, px } = rim(), geo = smooth(mesh.geometry);
    const parts = [mask, mat].map((m) => { const o = new THREE.SkinnedMesh(geo, m); o.bind(mesh.skeleton, mesh.bindMatrix); o.boundingSphere = mesh.boundingSphere; o.renderOrder = m === mask ? 50 : 51; mesh.parent!.add(o); return o; });
    this.person = { mesh, parts, mat, px, geo };
  }

  /** @param a everything around the player, or null when nothing can be used now. */
  update(dt: number, a: Around | null): void {
    this.time += dt;
    if ((this.wait -= dt) < 0) { this.wait = 0.12; this.look(a); }
    if (!a) return;
    screen.value.set(a.width, a.height);
    const room = roomAt(a.pos.x, a.pos.z), color = this.color = room === 'games' || (room === 'street' && a.dark) ? YELLOW : BLUE, beat = 0.7 + Math.sin(this.time * 4) * 0.08, main = this.focus && 'station' in this.focus ? this.focus.station.id : '';
    for (const s of this.near) if (!this.glows.has(s.id)) this.glows.set(s.id, this.make(s, a.movers));
    for (const [id, g] of this.glows) {
      const st = this.near.find((s) => s.id === id), want = !st ? 0 : id === main ? 1 : 0.28 * (1 - gap(st, a.pos) / FAR);
      g.on += (want - g.on) * (1 - Math.exp(-dt * 8)); g.root.visible = g.on > 0.02;
      if (!g.root.visible) continue;
      g.mat.color.copy(color); g.mat.opacity = id === main ? g.on * beat : g.on; g.px.value = (id === main ? 2 : 1) * a.scale;
      if (g.mover) { g.root.position.copy(g.mover.mesh.position); g.root.rotation.copy(g.mover.mesh.rotation); }
    }
    for (const b of a.bikes) {
      const d = Math.hypot(b.x - a.pos.x, b.z - a.pos.z), main = !!this.focus && 'bike' in this.focus && this.focus.bike === b;
      let g = this.wheels.get(b.id);
      if (!g) { if (d > FAR || room !== 'street' || !b.root.geometry.index) continue; this.wheels.set(b.id, g = this.wheel(b)); }
      g.on = main ? 1 : room === 'street' ? Math.max(0, 0.5 * (1 - d / FAR)) : 0; g.root.visible = g.on > 0.02;
      g.root.position.copy(b.root.position); g.root.rotation.copy(b.root.rotation);
      g.mat.color.copy(color); g.mat.opacity = main ? beat : g.on; g.px.value = (main ? 3 : 1.4) * a.scale;
    }
    for (const [id, g] of this.wheels) if (!a.bikes.some((b) => b.id === id)) g.root.visible = false;
    if (this.person) { this.person.mat.color.copy(color); this.person.mat.opacity = beat; this.person.px.value = 2.4 * a.scale; }
  }
  private look(a: Around | null): void {
    if (!a) { this.focus = null; this.near = []; this.show(undefined); for (const g of [...this.glows.values(), ...this.wheels.values()]) { g.on = 0; g.root.visible = false; } return; }
    const room = roomAt(a.pos.x, a.pos.z), was = this.focus;
    this.near = STATIONS.filter((s) => s.stage <= a.stage && gap(s, a.pos) < FAR && roomAt(s.spot.x, s.spot.z) === room).sort((p, q) => gap(p, a.pos) - gap(q, a.pos)).slice(0, MOST);
    let best = 1.6, next: Focus | null = null;
    // Closest first, with a preference for what the player looks at and for what was chosen a moment ago.
    const weigh = (f: Focus, d: number, x: number, z: number, same: boolean) => { const turn = Math.cos(Math.atan2(x - a.pos.x, z - a.pos.z) - a.yaw), w = d + (1 - turn) * 0.45 - (same ? 0.2 : 0); if (w < best) { best = w; next = f; } };
    for (const s of this.near) { const d = gap(s, a.pos); if (d < NEAR) weigh({ station: s }, d, s.box[0], s.box[2], !!was && 'station' in was && was.station === s); }
    for (const s of a.people) { const d = s.pos.distanceTo(a.pos); if (d < 1.6 && roomAt(s.pos.x, s.pos.z) === room) weigh({ sim: s }, d - 0.1, s.pos.x, s.pos.z, !!was && 'sim' in was && was.sim === s); }
    if (a.pet) { const d = a.pet.pos.distanceTo(a.pos); if (d < 1.8) weigh({ pet: a.pet }, d - 0.2, a.pet.pos.x, a.pet.pos.z, !!was && 'pet' in was); }
    if (room === 'street') for (const b of a.bikes) { const d = Math.hypot(b.x - a.pos.x, b.z - a.pos.z); if (d < 1.8) weigh({ bike: b }, d - 0.3, b.x, b.z, !!was && 'bike' in was && was.bike === b); }
    this.focus = next;
    const f = next as Focus | null;
    this.show(!f ? undefined : 'sim' in f ? f.sim.person.mesh : 'pet' in f ? f.pet.mesh : undefined);
  }
  /** Where the hint hangs. */
  at(out: THREE.Vector3): THREE.Vector3 | null {
    const f = this.focus;
    if (!f) return null;
    if ('bike' in f) return out.set(f.bike.x, 1.2, f.bike.z);
    if ('pet' in f) return out.copy(f.pet.pos).setY(0.75);
    if ('sim' in f) return out.copy(f.sim.pos).setY(f.sim.seat ? f.sim.seat.h + 0.7 : 1.25);
    const [x, y, z, , h] = f.station.box;
    return out.set(x, Math.min(1.5, y + h / 2), z);
  }
}
