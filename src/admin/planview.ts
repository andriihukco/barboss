import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BACKROOMS, DOOR_X, HALF_D, LOOP, MAX_STAGE, RIGHT, SIDE_X, ZONES, leftEdge, wallRects, zoneOf, type PlanItem } from '../game/layout';
import type { Point } from '../game/logic';
import { CATALOG_BY_MODEL, type DoorMaterial } from '../game/plan-types';
import type { Pack } from '../models/pack';
import { buildDoors } from '../scene/doors';

export interface Pose { x: number; z: number; yaw: number }
export interface Hooks { onSelect: (id: string | null) => void; onMove: (id: string, pose: Pose) => void; onPlace: (pose: Pose) => void }
export type Mode = 'plan' | '3d';
const WALL_H = 1.7, SNAP = 0.1;
const snap = (v: number, fine: boolean) => (fine ? v : Math.round(v / SNAP) * SNAP);

/** The hall seen from above or at an angle, with the real furniture models: pick, drag and place things here. */
export class PlanView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  private controls: OrbitControls;
  private floor = new THREE.Group();
  private furniture = new THREE.Group();
  private marks = new THREE.Group();
  private doors = new THREE.Group();
  private ghost: THREE.Object3D | null = null;
  private geoms = new Map<string, THREE.BufferGeometry>();
  private material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private objects = new Map<string, THREE.Object3D>();
  private items: PlanItem[] = [];
  private armed: string | null = null;
  private armedYaw = 0;
  private drag: { id: string; dx: number; dz: number; moved: boolean } | null = null;
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private mode: Mode = 'plan';
  private frame = 0;
  private watch: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement, private pack: Pack, private hooks: Hooks) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.scene.background = new THREE.Color('#2a2630');
    this.scene.add(new THREE.AmbientLight('#fff4e0', 1.1), this.floor, this.furniture, this.marks, this.doors);
    const sun = new THREE.DirectionalLight('#fff0d8', 1.6); sun.position.set(-6, 14, 8); this.scene.add(sun);
    this.buildRooms();
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false; this.controls.screenSpacePanning = false;
    this.controls.addEventListener('change', () => this.draw());
    this.setMode('plan'); this.focus(-4, -2, 17);
    canvas.addEventListener('pointerdown', this.down); canvas.addEventListener('pointermove', this.move); window.addEventListener('pointerup', this.up);
    this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(canvas); this.resize();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame); this.watch.disconnect(); this.controls.dispose();
    this.canvas.removeEventListener('pointerdown', this.down); this.canvas.removeEventListener('pointermove', this.move); window.removeEventListener('pointerup', this.up);
    this.renderer.dispose(); for (const g of this.geoms.values()) g.dispose();
  }

  private draw = (): void => { if (this.frame) return; this.frame = requestAnimationFrame(() => { this.frame = 0; this.renderer.render(this.scene, this.camera); }); };
  private resize(): void {
    const w = this.canvas.clientWidth || 800, h = this.canvas.clientHeight || 500;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.draw();
  }

  private buildRooms(): void {
    const slab = (x0: number, x1: number, z0: number, z1: number, color: string, y = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0), new THREE.MeshLambertMaterial({ color })); m.position.set((x0 + x1) / 2, y - 0.05, (z0 + z1) / 2); this.floor.add(m);
    };
    const L = leftEdge(MAX_STAGE);
    slab(-40, 40, 5.2, 30, '#4a4d55', -0.01); slab(-40, 40, 5.2, 7, '#a9a39a');
    slab(L, RIGHT, -HALF_D, HALF_D, '#a0794f');
    for (let s = 1; s <= MAX_STAGE; s++) slab(leftEdge(s), leftEdge(s - 1), -HALF_D, HALF_D, s % 2 ? '#98724a' : '#a67f55');
    for (const r of BACKROOMS) slab(r.x0, r.x1, r.z, -HALF_D, r.id === 'games' ? '#3b3a5c' : r.id === 'scullery' ? '#b8bcc0' : '#55504a');
    slab(LOOP.corridor.x0, LOOP.corridor.x1, LOOP.corridor.z0, LOOP.corridor.z1, '#6a645c');
    slab(LOOP.lounge.x0, LOOP.lounge.x1, LOOP.lounge.z0, LOOP.lounge.z1, '#7a6350');
    const wall = new THREE.MeshLambertMaterial({ color: '#e9dfd0' }), cap = new THREE.MeshLambertMaterial({ color: '#fff8ec' });
    const add = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), wall); m.position.set(x, WALL_H / 2, z); this.floor.add(m);
      const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), cap); c.position.set(x, WALL_H + 0.02, z); this.floor.add(c);
    };
    for (const r of wallRects()) add(r.x, r.z, r.w, r.d);
    add((L + DOOR_X - 0.62) / 2, HALF_D + 0.1, DOOR_X - 0.62 - L, 0.2); add((DOOR_X + SIDE_X) / 2, HALF_D + 0.1, SIDE_X - DOOR_X - 1.24, 0.2); add((SIDE_X + 0.62 + 13) / 2, HALF_D + 0.1, 13 - SIDE_X - 0.62, 0.2);
    add(L, 0, 0.12, 2 * HALF_D); add(RIGHT + 0.06, 0, 0.12, 2 * HALF_D);
    // Faint outline of the places where furniture may stand.
    for (const z of ZONES) {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(z.x1 - z.x0, 0.01, z.z1 - z.z0)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18 }));
      line.position.set((z.x0 + z.x1) / 2, 0.01, (z.z0 + z.z1) / 2); this.floor.add(line);
    }
  }

  private geometry(model: string, tint?: Record<string, string>): THREE.BufferGeometry {
    const key = model + JSON.stringify(tint ?? {});
    let g = this.geoms.get(key);
    if (!g) { g = this.pack.asset(model, tint); this.geoms.set(key, g); }
    return g;
  }
  private model(model: string, tint?: Record<string, string>): THREE.Mesh | null {
    try { return new THREE.Mesh(this.geometry(model, tint), this.material); } catch { return null; }
  }

  /** Draws the furniture, the doors and the warnings again. */
  show(items: PlanItem[], doors: Record<string, DoorMaterial>, selected: string | null, blocked: Point[], outside: string[]): void {
    this.items = items;
    for (const group of [this.furniture, this.marks, this.doors]) { group.clear(); }
    this.objects.clear();
    for (const it of items) {
      if (it.group === 'street') continue;
      const mesh = this.model(it.model, it.tint);
      const holder = new THREE.Group(); holder.position.set(it.x, it.y ?? 0, it.z); holder.rotation.y = it.yaw; holder.userData = { id: it.id, locked: it.locked };
      if (mesh) { mesh.userData.id = it.id; holder.add(mesh); } else {
        const [w, d] = CATALOG_BY_MODEL.get(it.model)?.size ?? [0.5, 0.5], box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), new THREE.MeshLambertMaterial({ color: '#c26' })); box.position.y = 0.25; holder.add(box);
      }
      this.furniture.add(holder); this.objects.set(it.id, holder);
      if (it.id === selected) this.outline(it, '#ffd34d', true);
      else if (outside.includes(it.id)) this.outline(it, '#ff4d4d', false);
    }
    for (const p of blocked) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b' })); ring.position.set(p.x, 0.06, p.z); this.marks.add(ring);
    }
    this.doors.add(buildDoors(doors));
    this.draw();
  }

  private outline(it: PlanItem, color: string, arrow: boolean): void {
    const [w, d] = CATALOG_BY_MODEL.get(it.model)?.size ?? [0.6, 0.6], g = new THREE.Group();
    g.position.set(it.x, 0.05, it.z); g.rotation.y = it.yaw;
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.1, 0.02, d + 0.1)), new THREE.LineBasicMaterial({ color })));
    if (arrow) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color })); a.position.set(0, 0.03, d / 2 + 0.3); g.add(a); }
    this.marks.add(g);
  }

  setMode(mode: Mode): void {
    this.mode = mode;
    const t = this.controls.target, off = this.camera.position.clone().sub(t), r = off.length() || 17;
    this.controls.mouseButtons = { LEFT: mode === 'plan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.enableRotate = mode === '3d';
    const polar = mode === 'plan' ? 0.001 : 0.95; this.controls.minPolarAngle = mode === 'plan' ? 0.001 : 0.15; this.controls.maxPolarAngle = mode === 'plan' ? 0.001 : 1.45;
    this.controls.minDistance = 3; this.controls.maxDistance = 60;
    this.camera.position.set(t.x, t.y + r * Math.cos(polar), t.z + r * Math.sin(polar)); this.camera.lookAt(t); this.controls.update(); this.draw();
  }
  focus(x: number, z: number, distance: number): void {
    this.controls.target.set(x, 0, z);
    const polar = this.mode === 'plan' ? 0.001 : 0.95; this.camera.position.set(x, distance * Math.cos(polar), z + distance * Math.sin(polar)); this.camera.lookAt(x, 0, z); this.controls.update(); this.draw();
  }

  /** Puts a ghost of this model under the pointer; click to place. null stops placing. */
  arm(model: string | null): void {
    this.armed = model; this.armedYaw = 0;
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    if (model) {
      const mesh = this.model(model);
      if (mesh) { const g = new THREE.Group(), m = mesh.clone(); m.material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.6 }); g.add(m); g.visible = false; this.ghost = g; this.scene.add(g); }
    }
    this.canvas.style.cursor = model ? 'copy' : 'default';
  }
  turnGhost(by: number): void { this.armedYaw += by; if (this.ghost) this.ghost.rotation.y = this.armedYaw; this.draw(); }

  private ndc(e: PointerEvent): void {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
  }
  private groundPoint(e: PointerEvent): THREE.Vector3 | null { this.ndc(e); const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(this.ground, p); }
  private pick(e: PointerEvent): string | null {
    this.ndc(e);
    const hit = this.ray.intersectObjects([...this.objects.values()].filter((o) => !o.userData.locked), true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !o.userData.id) o = o.parent;
    return o ? (o.userData.id as string) : null;
  }

  private down = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (this.armed) return;
    const id = this.pick(e);
    this.hooks.onSelect(id);
    if (!id) return;
    const it = this.items.find((i) => i.id === id), p = this.groundPoint(e);
    if (!it || !p) return;
    this.drag = { id, dx: p.x - it.x, dz: p.z - it.z, moved: false }; this.controls.enabled = false;
  };
  private move = (e: PointerEvent): void => {
    const p = this.groundPoint(e);
    if (this.armed && this.ghost && p) { this.ghost.visible = true; this.ghost.position.set(snap(p.x, e.altKey), 0, snap(p.z, e.altKey)); this.ghost.rotation.y = this.armedYaw; this.canvas.style.cursor = zoneOf(p.x, p.z) ? 'copy' : 'not-allowed'; this.draw(); return; }
    if (!this.drag || !p) return;
    const obj = this.objects.get(this.drag.id);
    if (!obj) return;
    this.drag.moved = true; obj.position.x = snap(p.x - this.drag.dx, e.altKey); obj.position.z = snap(p.z - this.drag.dz, e.altKey);
    this.draw();
  };
  private up = (e: PointerEvent): void => {
    if (this.armed && e.target === this.canvas && e.button === 0) {
      const p = this.groundPoint(e);
      if (p) this.hooks.onPlace({ x: snap(p.x, e.altKey), z: snap(p.z, e.altKey), yaw: this.armedYaw });
      return;
    }
    const d = this.drag; this.drag = null; this.controls.enabled = true;
    if (!d?.moved) return;
    const obj = this.objects.get(d.id);
    if (obj) this.hooks.onMove(d.id, { x: obj.position.x, z: obj.position.z, yaw: obj.rotation.y });
  };
}

/** Small pictures of every model for the library. One throwaway renderer for all of them. */
export function thumbnails(pack: Pack, models: string[], size = 112): Record<string, string> {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100), out: Record<string, string> = {};
  scene.add(new THREE.AmbientLight('#fff4e0', 1.3)); const sun = new THREE.DirectionalLight('#fff0d8', 1.8); sun.position.set(-3, 6, 4); scene.add(sun);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const model of models) {
    try {
      const g = pack.asset(model), mesh = new THREE.Mesh(g, material); g.computeBoundingSphere();
      const s = g.boundingSphere!, r = Math.max(s.radius, 0.2); scene.add(mesh);
      camera.position.set(s.center.x + r * 2.6, s.center.y + r * 2.1, s.center.z + r * 3.2); camera.lookAt(s.center); camera.updateProjectionMatrix();
      renderer.render(scene, camera); out[model] = canvas.toDataURL('image/png'); scene.remove(mesh); g.dispose();
    } catch { /* a model the pack does not have gets no picture */ }
  }
  renderer.dispose();
  return out;
}
