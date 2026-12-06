import * as THREE from 'three';
import { clack, ding } from '../ui/sound';
import { color } from '../ui/tokens';

/**
 * Washing glasses from the washer's own eyes, in the game's low-poly look: flat-shaded facets, few faces, the palette of tokens.ts,
 * no transparency, no reflections. Dirt lives on the glass's own facets (each facet is clean, smudged or dirty) and foam is a cluster
 * of white puffs stuck to the glass, so scrubbing visibly cleans facet by facet and rinsing visibly takes the puffs away.
 */
export interface WashState { glass: number; glasses: number; dirt: number; foam: number; soap: number; tap: boolean; done: boolean; ready: boolean }

const BASIN = { w: 0.92, d: 0.5, z: -0.18 }, FLOOR = 0.7, TOP = 1, SEG = 10, PUFFS = 36, FULL = 24, BUBBLES = 60, DROPS = 40;
/** The tumbler's profile: bottom, three outer bands (the ones that get dirty), the rim, then down the inside. */
const PROFILE = [[0, 0], [0.022, 0], [0.03, 0.035], [0.035, 0.095], [0.039, 0.15], [0.035, 0.15], [0.031, 0.04], [0, 0.04]] as const;
const BANDS = PROFILE.length - 1, OUTER = (j: number) => j >= 1 && j <= 3;
const PAL = {
  bg: '#2b1a14', tile: color.cream, tile2: color.cream2, wood: color.wood2, wood2: '#6b4430', steel: '#9aa4ad', steel2: '#6f7a84',
  water: '#4f9fb3', stream: '#bfe6ef', glass: '#cfe8ec', glassIn: '#a9d2d9', smudge: '#d9cfae', grime: '#bba27a', dirt: '#8f6e4c',
  lip: color.cherry, lip2: '#d97a92', sponge: color.gold, pad: color.leaf, bottle: color.leaf, label: color.cream, pump: color.cream2, foam: '#ffffff',
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const flat = (c: string, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

interface Puff { p: THREE.Vector3; size: number; grow: number; dying: number }
interface Bit { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number }

export class DishwashScene {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam: THREE.PerspectiveCamera;
  private raf = 0; private clock = new THREE.Clock(); private off: (() => void)[] = []; private dead = false; private sent = 1;
  private calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Glass: one mesh, one colour per facet.
  private glass = new THREE.Group(); private spin = new THREE.Group(); private cup!: THREE.Mesh; private cupMat!: THREE.MeshLambertMaterial;
  private dirtQ = new Float32Array(SEG * BANDS); private lipQ = new Uint8Array(SEG * BANDS); private mid: THREE.Vector3[] = []; private dirt0 = 1;
  private puffs: Puff[] = []; private puffMesh!: THREE.InstancedMesh; private puffClock = 0;
  // Water and tap
  private water!: THREE.Mesh; private ripples: { x: number; z: number; t: number }[] = []; private rippleClock = 0; private level = 0.86;
  private faucet = new THREE.Group(); private stream!: THREE.Mesh; private drops: Bit[] = []; private dropMesh!: THREE.InstancedMesh;
  private bubbles: Bit[] = []; private bubbleMesh!: THREE.InstancedMesh; private suds!: THREE.InstancedMesh; private sudsSpots: THREE.Vector3[] = []; private sudsLevel = 0;
  // Sponge and soap
  private sponge = new THREE.Group(); private bottle = new THREE.Group(); private bottleHit!: THREE.Mesh; private pump!: THREE.Mesh; private pumpT = 0; private blob!: THREE.Mesh; private blobT = 1;
  private pointer: THREE.Vector2 | null = null; private pressed = false; private ray = new THREE.Raycaster(); private scrubClock = 0;
  private tap = false; private soap = 0; private dirt = 1; private count = 0; private finishedAt = 0; private shine = 0; private over = false;
  private rest = new THREE.Vector3(0.36, TOP + 0.03, 0.02); private home = new THREE.Vector3(0, 1.04, 0.1); private under = new THREE.Vector3(0, 1.02, -0.3);
  private spongeNow = new THREE.Vector3(); private spongeQ = new THREE.Quaternion(); private press = 0;

  constructor(private root: HTMLElement, private total: number, private cb: (s: WashState) => void) {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    root.appendChild(this.r.domElement);
    this.cam = new THREE.PerspectiveCamera(52, 1, 0.05, 20);
    this.scene.background = new THREE.Color(PAL.bg);
    this.light(); this.room(); this.basin(); this.makeFaucet(); this.makeWater(); this.makeGlass(); this.makeSponge(); this.makeBottle(); this.makeBits(); this.newGlass();
    this.size(); const ro = new ResizeObserver(() => this.size()); ro.observe(root); this.off.push(() => ro.disconnect());
    this.input(); this.clock.start(); this.loop();
  }

  private light(): void {
    this.scene.add(new THREE.HemisphereLight('#fff4e2', '#5a3624', 1.1));
    const sun = new THREE.DirectionalLight('#fff1d8', 1.9); sun.position.set(-0.8, 2.2, 1.2); this.scene.add(sun);
  }

  /** Tiled wall in two creams and a wooden counter cut into planks. */
  private room(): void {
    const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.19, 0.02), flat('#ffffff'), 15 * 8), m = new THREE.Matrix4(), c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < 15; i++) for (let j = 0; j < 8; j++) { m.makeTranslation(-1.4 + i * 0.2, TOP + 0.08 + j * 0.2, -0.62); tiles.setMatrixAt(k, m); tiles.setColorAt(k++, c.set((i + j) % 2 ? PAL.tile : PAL.tile2)); }
    const grout = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), flat('#cfc6b8')); grout.position.set(0, TOP + 0.75, -0.635); this.scene.add(tiles, grout);
    const hd = BASIN.d / 2, hw = BASIN.w / 2;
    const slab = (w: number, d: number, x: number, z: number, col: string) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), flat(col)); s.position.set(x, TOP - 0.025, z); this.scene.add(s); };
    slab(2.4, 0.6, 0, BASIN.z - hd - 0.3, PAL.wood2); slab(1.0, BASIN.d, -hw - 0.5, BASIN.z, PAL.wood); slab(1.0, BASIN.d, hw + 0.5, BASIN.z, PAL.wood);
    for (let i = 0; i < 4; i++) slab(2.4, 0.2, 0, BASIN.z + hd + 0.1 + i * 0.2, i % 2 ? PAL.wood2 : PAL.wood);
  }

  /** Steel basin: a floor, four walls and a rim, two greys so the facets read. */
  private basin(): void {
    const hw = BASIN.w / 2, hd = BASIN.d / 2, hgt = TOP - FLOOR, a = flat(PAL.steel), b = flat(PAL.steel2);
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); this.scene.add(m); };
    part(BASIN.w, 0.01, BASIN.d, 0, FLOOR, BASIN.z, b); part(BASIN.w, hgt, 0.01, 0, FLOOR + hgt / 2, BASIN.z - hd, b); part(BASIN.w, hgt, 0.01, 0, FLOOR + hgt / 2, BASIN.z + hd, a);
    part(0.01, hgt, BASIN.d, -hw, FLOOR + hgt / 2, BASIN.z, a); part(0.01, hgt, BASIN.d, hw, FLOOR + hgt / 2, BASIN.z, a);
    for (const [w, d, x, z] of [[BASIN.w + 0.06, 0.03, 0, BASIN.z - hd - 0.015], [BASIN.w + 0.06, 0.03, 0, BASIN.z + hd + 0.015], [0.03, BASIN.d, -hw - 0.015, BASIN.z], [0.03, BASIN.d, hw + 0.015, BASIN.z]] as const) part(w, 0.014, d, x, TOP + 0.007, z, a);
  }

  /** A gooseneck tap from a few straight pieces; the stream is a five-sided column. Tapping the tap itself opens it too. */
  private makeFaucet(): void {
    const steel = flat(PAL.steel), curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, TOP, -0.5), new THREE.Vector3(0, TOP + 0.2, -0.5), new THREE.Vector3(0, TOP + 0.3, -0.46), new THREE.Vector3(0, TOP + 0.27, -0.3), new THREE.Vector3(0, TOP + 0.2, -0.29)]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 7, 0.02, 6), steel);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.04, 6), flat(PAL.steel2)); base.position.set(0, TOP + 0.02, -0.5);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.016), flat(color.cherry)); lever.position.set(0.055, TOP + 0.08, -0.5); lever.rotation.z = 0.35; lever.name = 'lever';
    this.faucet.add(pipe, base, lever); this.scene.add(this.faucet);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, 1, 5, 3, true), flat(PAL.stream, { emissive: '#3a6f7a' }));
    this.stream.visible = false; this.scene.add(this.stream);
  }

  private makeWater(): void {
    const g = new THREE.PlaneGeometry(BASIN.w - 0.012, BASIN.d - 0.012, 9, 5); g.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(g, flat(PAL.water)); this.water.position.set(0, this.level, BASIN.z); this.scene.add(this.water);
  }

  private makeGlass(): void {
    const g = new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), SEG).toNonIndexed();
    const pos = g.attributes.position as THREE.BufferAttribute;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    // Each quad (two triangles, six corners) is one facet; keep its centre to know what the sponge touches.
    for (let q = 0; q < SEG * BANDS; q++) { const c = new THREE.Vector3(); for (let v = 0; v < 6; v++) c.add(new THREE.Vector3().fromBufferAttribute(pos, q * 6 + v)); this.mid.push(c.multiplyScalar(1 / 6)); }
    this.cupMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 });
    this.cup = new THREE.Mesh(g, this.cupMat);
    this.puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), flat(PAL.foam, { emissive: '#3a3a3a' }), PUFFS); this.puffMesh.count = 0; this.puffMesh.frustumCulled = false;
    this.spin.add(this.cup, this.puffMesh); this.spin.scale.setScalar(1.7); this.glass.add(this.spin); this.glass.rotation.x = 0.2; this.glass.position.copy(this.home); this.scene.add(this.glass);
  }

  private paint(): void {
    const col = this.cup.geometry.attributes.color as THREE.BufferAttribute, c = new THREE.Color();
    for (let q = 0; q < SEG * BANDS; q++) {
      const j = q % BANDS, d = this.dirtQ[q], i = Math.floor(q / BANDS);
      if (!OUTER(j)) c.set(j === 4 ? PAL.glass : PAL.glassIn);
      else if (this.lipQ[q]) c.set(d > 0.33 ? PAL.lip : d > 0.06 ? PAL.lip2 : PAL.glass);
      else c.set(d > 0.66 ? PAL.dirt : d > 0.33 ? PAL.grime : d > 0.06 ? PAL.smudge : PAL.glass);
      if (i % 2 && d <= 0.06) c.offsetHSL(0, 0, 0.03); // alternate clean facets so the glass still reads as cut
      for (let v = 0; v < 6; v++) col.setXYZ(q * 6 + v, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }

  private makeSponge(): void {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.075), flat(PAL.sponge));
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.075), flat(PAL.pad)); pad.position.y = -0.021; body.add(pad);
    // The face that scrubs looks along +z of the group.
    body.rotation.x = Math.PI / 2; body.position.set(0, 0, -0.012);
    this.sponge.add(body); this.sponge.position.copy(this.rest); this.spongeNow.copy(this.rest); this.scene.add(this.sponge);
  }

  private makeBottle(): void {
    this.bottleHit = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.15, 6), flat(PAL.bottle)); this.bottleHit.position.y = 0.075;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0352, 0.0352, 0.06, 6, 1, true, 0, Math.PI), flat(PAL.label)); label.position.y = 0.07;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 6), flat(PAL.pump)); neck.position.y = 0.165;
    this.pump = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 5), flat(PAL.pump)); this.pump.position.y = 0.2;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.014, 0.014), flat(PAL.pump)); head.position.set(-0.012, 0.012, 0); this.pump.add(head);
    this.bottle.add(this.bottleHit, label, neck, this.pump); this.bottle.position.set(0.5, TOP, -0.46); this.bottle.rotation.y = -0.5; this.scene.add(this.bottle);
    this.blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.013, 0), flat('#a6f08a')); this.blob.visible = false; this.scene.add(this.blob);
  }

  /** Rising bubbles, splash drops and the suds that float on the water: all instanced, all a handful of faces. */
  private makeBits(): void {
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, n: number) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; this.scene.add(m); return m; };
    this.bubbleMesh = inst(new THREE.IcosahedronGeometry(1, 0), flat(PAL.foam, { emissive: '#4a4a4a' }), BUBBLES);
    this.dropMesh = inst(new THREE.TetrahedronGeometry(1, 0), flat(PAL.stream, { emissive: '#3a6f7a' }), DROPS);
    this.suds = inst(new THREE.CylinderGeometry(1, 1, 0.3, 6), flat(PAL.foam), 90);
    for (let i = 0; i < 90; i++) this.sudsSpots.push(new THREE.Vector3(rnd(-BASIN.w / 2 + 0.05, BASIN.w / 2 - 0.05), 0, BASIN.z + rnd(-BASIN.d / 2 + 0.05, BASIN.d / 2 - 0.05)));
  }

  /** A new dirty glass is handed over: most outer facets dirty to some degree, one lipstick print near the rim. */
  private newGlass(): void {
    this.dirtQ.fill(0); this.lipQ.fill(0); let sum = 0;
    for (let q = 0; q < SEG * BANDS; q++) if (OUTER(q % BANDS) && Math.random() < 0.55) { this.dirtQ[q] = rnd(0.35, 1); sum += this.dirtQ[q]; }
    const lip = Math.floor(rnd(0, SEG)) * BANDS + 3; this.lipQ[lip] = 1; this.lipQ[(lip + BANDS) % (SEG * BANDS)] = 1;
    for (const q of [lip, (lip + BANDS) % (SEG * BANDS)]) { sum += 1 - this.dirtQ[q]; this.dirtQ[q] = 1; }
    this.dirt0 = Math.max(sum, 1); this.dirt = 1; this.puffs = []; this.finishedAt = 0; this.spin.rotation.y = rnd(0, 6); this.paint();
  }

  // Input

  private input(): void {
    const el = this.r.domElement, at = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); };
    const down = (e: PointerEvent) => {
      try { el.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
      this.pointer = at(e); this.ray.setFromCamera(this.pointer, this.cam);
      if (this.ray.intersectObject(this.bottle, true).length) return this.squeeze();
      if (this.ray.intersectObject(this.faucet, true).length) return this.setTap(!this.tap);
      this.pressed = true; this.scrubClock = 0; clack(0.12, 320); // the first touch also wakes the sound
    };
    const move = (e: PointerEvent) => { this.pointer = at(e); };
    const up = () => { this.pressed = false; };
    const leave = () => { if (!this.pressed) this.pointer = null; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', leave);
    this.off.push(() => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('pointerleave', leave); });
  }

  setTap(on: boolean): void { if (on === this.tap || this.over) return; this.tap = on; clack(0.35, on ? 1400 : 700); this.report(); }
  /** The pump: a blob of soap falls on the sponge. With reduced motion the soap is on the sponge at once. */
  squeeze(): void {
    if (this.pumpT > 0 || this.over) return;
    this.pumpT = 0.3; clack(0.45, 520);
    if (this.calm) this.soaked(); else { this.blobT = 0; this.blob.visible = true; }
  }
  private soaked(): void { this.soap = Math.min(1, this.soap + 0.55); this.sudsLevel = Math.min(1, this.sudsLevel + 0.1); clack(0.2, 260); this.report(); }

  private size(): void {
    const w = Math.max(1, this.root.clientWidth), h = Math.max(1, this.root.clientHeight), tall = w / h < 0.8;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = tall ? 62 : 50;
    // On a phone the glass sits higher, clear of the controls in the bottom third.
    this.cam.position.set(0, tall ? 1.6 : 1.5, tall ? 0.95 : 0.52); this.cam.lookAt(0, tall ? 0.96 : 1.02, -0.2); this.cam.updateProjectionMatrix();
    // Sponge and soap move in so they stay in a narrow view.
    this.rest.x = tall ? 0.2 : 0.36; this.bottle.position.x = tall ? 0.3 : 0.5;
  }

  // Frame

  private loop = (): void => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    this.stepGlass(dt, t); this.stepSponge(dt, t); this.stepFoam(dt); this.stepWater(dt, t); this.stepFaucet(dt, t); this.stepBits(dt); this.stepSoap(dt);
    this.r.render(this.scene, this.cam);
    if ((this.sent += dt) > 0.08) { this.sent = 0; this.report(); }
  };

  private report(): void {
    const foam = Math.min(1, this.puffs.filter((p) => !p.dying).length / FULL);
    this.cb({ glass: Math.min(this.count + 1, this.total), glasses: this.total, dirt: this.dirt, foam, soap: this.soap, tap: this.tap, done: this.over, ready: true });
  }

  private stepGlass(dt: number, t: number): void {
    // Under the tap the glass is held in the stream; otherwise it is held in front of the face.
    const goal = this.tap ? this.under : this.home; this.glass.position.lerp(goal, 1 - Math.exp(-8 * dt));
    if (!this.calm) this.glass.position.y += Math.sin(t * 1.4) * 0.0002;
    this.glass.rotation.x += ((this.tap ? 0.55 : 0.2) - this.glass.rotation.x) * (1 - Math.exp(-6 * dt));
    if (this.tap && !this.calm) this.spin.rotation.y += dt * 1.2; // turned in the stream
    this.shine = Math.max(0, this.shine - dt * 1.4); this.cupMat.emissiveIntensity = this.calm ? 0 : this.shine * 0.45;
    if (this.finishedAt && t - this.finishedAt > 1.2) { this.finishedAt = 0; if (++this.count >= this.total) { this.over = true; this.tap = false; this.report(); ding(); setTimeout(ding, 400); } else { this.tap = false; this.newGlass(); this.report(); } } // the next glass comes back in front of the face
    if (!this.finishedAt && !this.over && this.dirt < 0.07 && this.puffs.filter((p) => !p.dying).length <= 1) {
      this.finishedAt = t; this.shine = 1; this.dirtQ.fill(0); this.dirt = 0; this.paint(); for (const p of this.puffs) p.dying ||= 0.01; ding();
      if (!this.calm) for (let i = 0; i < 14; i++) this.bubble(this.glass.position.clone().add(new THREE.Vector3(rnd(-0.05, 0.05), rnd(0, 0.2), rnd(-0.03, 0.05))), 0.6);
      this.report();
    }
  }

  private stepSponge(dt: number, t: number): void {
    const target = new THREE.Vector3(), normal = new THREE.Vector3(0, 0, 1);
    let touching = false;
    if (this.pointer && !this.over) {
      this.ray.setFromCamera(this.pointer, this.cam);
      const hit = this.ray.intersectObject(this.cup, false)[0], q = hit?.faceIndex != null ? Math.floor(hit.faceIndex / 2) : -1;
      if (hit && hit.face && OUTER(q % BANDS)) {
        normal.copy(hit.face.normal).transformDirection(this.cup.matrixWorld);
        target.copy(hit.point).addScaledVector(normal, this.pressed ? 0.026 : 0.07); touching = this.pressed;
        if (touching) this.scrub(hit.point, normal, dt);
      } else {
        const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(this.glass.position.z + 0.1)), p = new THREE.Vector3();
        if (!this.ray.ray.intersectPlane(plane, p)) p.copy(this.rest); target.copy(p);
        if (this.pressed && p.y < this.level + 0.12 && Math.abs(p.x) < BASIN.w / 2 && (this.rippleClock += dt) > 0.15) { // dragged through the water
          this.rippleClock = 0; this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.level), p); this.ripple(p.x, p.z);
        }
        normal.set(0, 0.4, 1).normalize();
      }
    } else { target.copy(this.rest); normal.set(0, 1, 0); }
    this.spongeNow.lerp(target, 1 - Math.exp(-(touching ? 24 : 16) * dt)); this.sponge.position.copy(this.spongeNow);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); this.spongeQ.slerp(q, 1 - Math.exp(-12 * dt)); this.sponge.quaternion.copy(this.spongeQ);
    this.press += ((touching ? 1 : 0) - this.press) * (1 - Math.exp(-18 * dt)); const k = 0.78; this.sponge.scale.set(k * (1 + this.press * 0.1), k * (1 + this.press * 0.1), k * (1 - this.press * 0.25));
    if (touching && !this.calm) this.sponge.rotateZ(Math.sin(t * 22) * 0.05);
  }

  /** The sponge cleans the facets near it; with soap fast and leaving foam, without soap slowly. The other hand turns the glass. */
  private scrub(point: THREE.Vector3, normal: THREE.Vector3, dt: number): void {
    const local = this.spin.worldToLocal(point.clone()), soapy = this.soap > 0.02, R = 0.034, rate = soapy ? 2.4 : 0.45;
    let changed = false, sum = 0;
    for (let q = 0; q < SEG * BANDS; q++) {
      if (this.dirtQ[q] > 0) { const d = this.mid[q].distanceTo(local); if (d < R) { const before = this.band(this.dirtQ[q]); this.dirtQ[q] = Math.max(0, this.dirtQ[q] - rate * dt * (1 - (d / R) * 0.6)); changed ||= this.band(this.dirtQ[q]) !== before; } }
      sum += this.dirtQ[q];
    }
    if (changed) this.paint();
    this.dirt = sum / this.dirt0;
    this.spin.rotation.y += dt * 0.7;
    if ((this.scrubClock -= dt) <= 0) { this.scrubClock = 0.3; clack(soapy ? 0.14 : 0.1, soapy ? 680 : 380); }
    if (soapy) {
      this.soap = Math.max(0, this.soap - dt * 0.18);
      if ((this.puffClock += dt * 10) >= 1 && this.puffs.length < PUFFS) {
        this.puffClock = 0;
        const n = normal.clone().transformDirection(new THREE.Matrix4().copy(this.spin.matrixWorld).invert());
        this.puffs.push({ p: local.clone().addScaledVector(n, 0.004).add(new THREE.Vector3(rnd(-0.008, 0.008), rnd(-0.008, 0.008), rnd(-0.008, 0.008))), size: rnd(0.005, 0.009), grow: 0, dying: 0 });
        if (!this.calm && Math.random() < 0.5) this.bubble(point.clone().addScaledVector(normal, 0.02), 0.5);
      }
    }
  }
  private band = (d: number) => (d > 0.66 ? 3 : d > 0.33 ? 2 : d > 0.06 ? 1 : 0);

  /** Puffs grow in when made and shrink away under the stream. */
  private stepFoam(dt: number): void {
    const inStream = this.tap && this.glass.position.distanceTo(this.under) < 0.06;
    if (inStream) { let n = 0; for (const p of this.puffs) if (!p.dying && n < 1 && Math.random() < dt * 12) { p.dying = 0.01; n++; } }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let k = 0;
    this.puffs = this.puffs.filter((p) => !(p.dying && (p.dying += dt) > 0.25));
    for (const p of this.puffs) { p.grow = Math.min(1, p.grow + dt * 8); const sc = p.size * p.grow * (p.dying ? 1 - p.dying / 0.25 : 1); m.compose(p.p, q, s.setScalar(sc)); this.puffMesh.setMatrixAt(k++, m); }
    this.puffMesh.count = k; this.puffMesh.instanceMatrix.needsUpdate = true;
  }

  private bubble(p: THREE.Vector3, size: number): void {
    if (this.bubbles.length >= BUBBLES) this.bubbles.shift();
    this.bubbles.push({ p, v: new THREE.Vector3(rnd(-0.02, 0.02), rnd(0.03, 0.07), rnd(-0.01, 0.02)), life: 0, max: rnd(1, 2.2), size: rnd(0.004, 0.009) * (0.6 + size) });
  }

  private stepBits(dt: number): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    this.bubbles = this.bubbles.filter((b) => (b.life += dt) < b.max);
    for (const b of this.bubbles) { b.p.addScaledVector(b.v, dt); const pop = Math.min(1, (b.max - b.life) / 0.2, b.life * 6); m.compose(b.p, q, s.setScalar(b.size * pop)); this.bubbleMesh.setMatrixAt(n++, m); }
    this.bubbleMesh.count = n; this.bubbleMesh.instanceMatrix.needsUpdate = true;
    this.drops = this.drops.filter((d) => (d.life += dt) < d.max); n = 0;
    for (const d of this.drops) { d.v.y -= 1.6 * dt; d.p.addScaledVector(d.v, dt); q.setFromEuler(new THREE.Euler(d.life * 9, d.life * 7, 0)); m.compose(d.p, q, s.setScalar(d.size)); this.dropMesh.setMatrixAt(n++, m); }
    this.dropMesh.count = n; this.dropMesh.instanceMatrix.needsUpdate = true;
    q.identity(); const want = Math.floor(this.sudsLevel * 90); n = 0;
    for (let i = 0; i < want; i++) { const p = this.sudsSpots[i]; m.compose(new THREE.Vector3(p.x, this.level + 0.004, p.z), q, s.setScalar(0.012 + ((i * 37) % 11) * 0.0017)); this.suds.setMatrixAt(n++, m); }
    this.suds.count = n; this.suds.instanceMatrix.needsUpdate = true;
  }

  private stepSoap(dt: number): void {
    // The pump goes down at once, then a blob arcs onto the sponge and soaks in.
    if (this.pumpT > 0) { this.pumpT -= dt; this.pump.position.y = 0.2 - Math.sin(clamp(1 - this.pumpT / 0.3, 0, 1) * Math.PI) * 0.025; if (this.pumpT <= 0) this.pump.position.y = 0.2; }
    if (this.blob.visible) {
      this.blobT += dt * 2.2; const from = new THREE.Vector3(this.bottle.position.x - 0.03, TOP + 0.2, -0.46), to = this.spongeNow.clone().add(new THREE.Vector3(0, 0.02, 0));
      this.blob.position.lerpVectors(from, to, clamp(this.blobT, 0, 1)); this.blob.position.y += Math.sin(clamp(this.blobT, 0, 1) * Math.PI) * 0.08;
      if (this.blobT >= 1) { this.blob.visible = false; this.soaked(); }
    }
    this.sudsLevel = Math.max(0, this.sudsLevel - dt * 0.004);
  }

  // Water

  private ripple(x: number, z: number): void { if (this.ripples.length > 12) this.ripples.shift(); this.ripples.push({ x, z, t: 0 }); }

  /** A few faceted waves: idle swell plus rings where the stream or the sponge hits. */
  private stepWater(dt: number, t: number): void {
    const target = this.tap ? 0.9 : 0.86; this.level += (target - this.level) * (1 - Math.exp(-0.5 * dt)); this.water.position.y = this.level;
    this.ripples = this.ripples.filter((r) => (r.t += dt) < 1.6);
    const pos = this.water.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) + BASIN.z; let y = this.calm ? 0 : Math.sin(t * 1.3 + x * 9 + z * 6) * 0.003;
      for (const r of this.ripples) { const d = Math.hypot(x - r.x, z - r.z); y += Math.sin(d * 40 - r.t * 9) * 0.006 * Math.exp(-r.t * 2.2) * Math.exp(-d * 6); }
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  private stepFaucet(dt: number, t: number): void {
    const lever = this.faucet.getObjectByName('lever')!; lever.rotation.z += ((this.tap ? -0.25 : 0.35) - lever.rotation.z) * (1 - Math.exp(-20 * dt));
    this.stream.visible = this.tap;
    if (!this.tap) return;
    const top = TOP + 0.2, bottom = this.glass.position.y > TOP ? this.glass.position.y + 0.26 : this.level, len = Math.max(0.05, top - bottom);
    this.stream.scale.set(1 + (this.calm ? 0 : Math.sin(t * 30) * 0.08), len, 1); this.stream.rotation.y += this.calm ? 0 : dt * 6; this.stream.position.set(0, bottom + len / 2, -0.295);
    if (!this.calm && this.drops.length < DROPS && Math.random() < dt * 40) this.drops.push({ p: new THREE.Vector3(rnd(-0.01, 0.01), bottom + 0.005, -0.295 + rnd(-0.01, 0.01)), v: new THREE.Vector3(rnd(-0.12, 0.12), rnd(0.1, 0.3), rnd(-0.12, 0.12)), life: 0, max: rnd(0.3, 0.6), size: rnd(0.003, 0.006) });
    if ((this.rippleClock += dt) > 0.3) { this.rippleClock = 0; this.ripple(rnd(-0.03, 0.03), -0.3 + rnd(-0.02, 0.02)); }
  }

  dispose(): void {
    this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach((f) => f());
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) x.dispose(); });
    this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove();
  }
}
