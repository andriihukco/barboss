import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Washing glasses from the washer's own eyes: a steel sink with real water (a wave simulation that the stream and the sponge disturb),
 * a glass that refracts what is behind it, a sponge, a soap pump and soap bubbles.
 * Dirt and foam are painted on two canvases wrapped round the glass, so scrubbing really removes the dirt, and rinsing really removes the foam.
 */
export interface WashState { glass: number; glasses: number; dirt: number; foam: number; soap: number; tap: boolean; done: boolean; ready: boolean }

const TW = 512, TH = 256, GW = 32, GH = 16, N = 44, BASIN = { w: 0.92, d: 0.5 }, FLOOR = 0.7, TOP = 1;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}
const tex = (c: HTMLCanvasElement, colour = false): THREE.CanvasTexture => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };

/** A dirty glass: coffee rings, grease, a lipstick print and fingers. Opaque where dirty. */
function dirty(c: CanvasRenderingContext2D): void {
  c.clearRect(0, 0, TW, TH);
  const blot = (x: number, y: number, r: number, col: string, a: number) => {
    for (const o of [-TW, 0, TW]) { const g = c.createRadialGradient(x + o, y, 0, x + o, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.65, `rgba(${col},${a * 0.55})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x + o - r, y - r, r * 2, r * 2); }
  };
  for (let i = 0; i < 18; i++) blot(rnd(0, TW), rnd(30, TH - 20), rnd(18, 52), '88,58,34', rnd(0.35, 0.7));
  for (let i = 0; i < 12; i++) blot(rnd(0, TW), rnd(10, TH), rnd(10, 30), '214,196,128', rnd(0.3, 0.5));
  // A ring where the drink stood.
  c.strokeStyle = 'rgba(70,44,24,.55)'; c.lineWidth = 7; c.beginPath(); c.ellipse(rnd(120, 400), TH - 34, 150, 9, 0, 0, 7); c.stroke();
  // Lipstick near the rim.
  const lx = rnd(60, TW - 60); c.fillStyle = 'rgba(176,24,64,.78)'; c.beginPath(); c.ellipse(lx, 20, 34, 11, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(120,8,40,.6)'; c.beginPath(); c.ellipse(lx, 20, 34, 3, 0, 0, 7); c.fill();
  for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(60,50,40,.34)'; c.beginPath(); c.ellipse(rnd(0, TW), rnd(50, 190), 11, 15, rnd(0, 3), 0, 7); c.fill(); }
}

export class DishwashScene {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam: THREE.PerspectiveCamera;
  private raf = 0; private clock = new THREE.Clock(); private off: (() => void)[] = []; private dead = false; private sent = 0;
  // Glass
  private glass = new THREE.Group(); private spin = new THREE.Group(); private outer!: THREE.Mesh;
  private dirtC!: HTMLCanvasElement; private dirtX!: CanvasRenderingContext2D; private dirtT!: THREE.CanvasTexture; private grid = new Float32Array(GW * GH); private grid0 = 1;
  private foamC!: HTMLCanvasElement; private foamX!: CanvasRenderingContext2D; private foamT!: THREE.CanvasTexture;
  // Water
  private water!: THREE.Mesh; private h = new Float32Array((N + 1) * (N + 1)); private v = new Float32Array((N + 1) * (N + 1)); private level = 0.84;
  private stream!: THREE.Mesh; private streamT!: THREE.CanvasTexture; private splash!: THREE.Points; private drops: { p: THREE.Vector3; v: THREE.Vector3; life: number }[] = [];
  private suds!: THREE.InstancedMesh; private sudsSpots: THREE.Vector3[] = [];
  private bubbles!: THREE.InstancedMesh; private bub: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number }[] = [];
  // Sponge and soap
  private sponge = new THREE.Group(); private bottle = new THREE.Group(); private pump!: THREE.Mesh; private pumpT = 0; private blob!: THREE.Mesh; private blobT = 1;
  private pointer: THREE.Vector2 | null = null; private pressed = false; private lastUv: THREE.Vector2 | null = null; private ray = new THREE.Raycaster();
  private tap = false; private soap = 0; private foam = 0; private dirt = 1; private count = 0; private finishedAt = 0; private shine = 0; private over = false;
  private rest = new THREE.Vector3(0.36, TOP + 0.03, 0.02); private home = new THREE.Vector3(0, 1.04, 0.1); private under = new THREE.Vector3(0, 1.02, -0.3);
  private spongeNow = new THREE.Vector3(); private spongeQ = new THREE.Quaternion(); private press = 0;

  constructor(private root: HTMLElement, private total: number, private cb: (s: WashState) => void) {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    root.appendChild(this.r.domElement);
    this.cam = new THREE.PerspectiveCamera(52, 1, 0.05, 20); this.cam.position.set(0, 1.5, 0.52); this.cam.lookAt(0, 1.02, -0.18);
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.background = new THREE.Color('#2a2420');
    this.light(); this.room(); this.basin(); this.faucet(); this.makeWater(); this.makeGlass(); this.makeSponge(); this.makeBottle(); this.makeBubbles(); this.newGlass();
    this.size(); const ro = new ResizeObserver(() => this.size()); ro.observe(root); this.off.push(() => ro.disconnect());
    this.input(); this.clock.start(); this.loop();
  }

  private light(): void {
    this.scene.add(new THREE.HemisphereLight('#fff4e2', '#4a3a2c', 0.55));
    const sun = new THREE.DirectionalLight('#fff1d8', 2.2); sun.position.set(-0.6, 2.2, 1.1); this.scene.add(sun);
    const lamp = new THREE.PointLight('#ffd9a0', 1.4, 3, 1.6); lamp.position.set(0.5, 1.9, 0.2); this.scene.add(lamp);
  }

  /** Tiled wall and the counter. */
  private room(): void {
    const [c, x] = canvas(256, 256); x.fillStyle = '#e9e4da'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `hsl(40,12%,${88 + rnd(-3, 3)}%)`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    const t = tex(c, true); t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.32 })); wall.position.set(0, 1.62, -0.62); this.scene.add(wall);
    const [cc, cx] = canvas(256, 128); const g = cx.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, '#5a4636'); g.addColorStop(0.5, '#6b5442'); g.addColorStop(1, '#4f3d2f'); cx.fillStyle = g; cx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 40; i++) { cx.strokeStyle = `rgba(0,0,0,${rnd(0.03, 0.1)})`; cx.beginPath(); cx.moveTo(0, rnd(0, 128)); cx.lineTo(256, rnd(0, 128)); cx.stroke(); }
    const wood = new THREE.MeshStandardMaterial({ map: tex(cc, true), roughness: 0.55 }), hw = BASIN.w / 2, hd = BASIN.d / 2, cz = -0.18;
    // Four slabs round the hole for the basin.
    const slab = (w: number, d: number, px: number, pz: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), wood); m.position.set(px, TOP - 0.025, pz); this.scene.add(m); };
    slab(2.4, 0.6, 0, cz - hd - 0.3); slab(2.4, 0.8, 0, cz + hd + 0.4); slab(1.0, BASIN.d, -hw - 0.5, cz); slab(1.0, BASIN.d, hw + 0.5, cz);
  }

  /** Brushed steel basin: floor, four walls and a drain. */
  private basin(): void {
    const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.28 }), hw = BASIN.w / 2, hd = BASIN.d / 2, cz = -0.18, hgt = TOP - FLOOR;
    const part = (w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel); m.position.set(x, y, z); this.scene.add(m); };
    part(BASIN.w, 0.01, BASIN.d, 0, FLOOR, cz); part(BASIN.w, hgt, 0.01, 0, FLOOR + hgt / 2, cz - hd); part(BASIN.w, hgt, 0.01, 0, FLOOR + hgt / 2, cz + hd); part(0.01, hgt, BASIN.d, -hw, FLOOR + hgt / 2, cz); part(0.01, hgt, BASIN.d, hw, FLOOR + hgt / 2, cz);
    const rim = new THREE.MeshStandardMaterial({ color: '#dfe2e6', metalness: 1, roughness: 0.18 });
    for (const [w, d, x, z] of [[BASIN.w + 0.04, 0.02, 0, cz - hd - 0.01], [BASIN.w + 0.04, 0.02, 0, cz + hd + 0.01], [0.02, BASIN.d, -hw - 0.01, cz], [0.02, BASIN.d, hw + 0.01, cz]] as const) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), rim); m.position.set(x, TOP + 0.005, z); this.scene.add(m); }
    const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.004, 24), new THREE.MeshStandardMaterial({ color: '#2b2d30', metalness: 0.8, roughness: 0.4 })); drain.position.set(-0.2, FLOOR + 0.006, cz); this.scene.add(drain);
  }

  private faucet(): void {
    const chrome = new THREE.MeshStandardMaterial({ color: '#f2f4f7', metalness: 1, roughness: 0.08 });
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, TOP, -0.5), new THREE.Vector3(0, TOP + 0.2, -0.5), new THREE.Vector3(0, TOP + 0.3, -0.46), new THREE.Vector3(0, TOP + 0.27, -0.3), new THREE.Vector3(0, TOP + 0.2, -0.29)]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.018, 16), chrome); this.scene.add(pipe);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.04, 24), chrome); base.position.set(0, TOP + 0.02, -0.5); this.scene.add(base);
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 12), chrome); lever.position.set(0.05, TOP + 0.08, -0.5); lever.rotation.z = -1.2; this.scene.add(lever);
    // The stream: a long thin cylinder whose texture runs down.
    const [c, x] = canvas(32, 128); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.15, 0.7)})`; x.fillRect(rnd(0, 30), rnd(0, 128), rnd(1, 3), rnd(10, 40)); }
    this.streamT = tex(c); this.streamT.wrapT = THREE.RepeatWrapping; this.streamT.repeat.set(1, 3);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 1, 14, 1, true), new THREE.MeshBasicMaterial({ map: this.streamT, color: '#cfeeff', transparent: true, opacity: 0.55, depthWrite: false }));
    this.stream.visible = false; this.scene.add(this.stream);
    const pts = new THREE.BufferGeometry(); pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
    this.splash = new THREE.Points(pts, new THREE.PointsMaterial({ color: '#e8f8ff', size: 0.011, transparent: true, opacity: 0.75, depthWrite: false })); this.splash.frustumCulled = false; this.scene.add(this.splash);
  }

  private makeWater(): void {
    const g = new THREE.PlaneGeometry(BASIN.w - 0.012, BASIN.d - 0.012, N, N); g.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#b6e4f2', roughness: 0.04, metalness: 0, transmission: 0.92, thickness: 0.25, ior: 1.333, attenuationColor: new THREE.Color('#9fd6e8'), attenuationDistance: 0.5, transparent: true, opacity: 0.96, envMapIntensity: 1.6, specularIntensity: 1 }));
    this.water.position.set(0, this.level, -0.18); this.scene.add(this.water);
  }

  private makeGlass(): void {
    // Wall of a tumbler, with a thick base. Profile runs from the centre of the bottom up the outside, over the rim and down the inside.
    const out: THREE.Vector2[] = [[0, 0], [0.024, 0], [0.027, 0.004], [0.031, 0.03], [0.036, 0.11], [0.0385, 0.15]].map(([x, y]) => new THREE.Vector2(x, y));
    const inn: THREE.Vector2[] = [[0.0365, 0.15], [0.0345, 0.11], [0.0295, 0.03], [0.0255, 0.018], [0, 0.018]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry([...out, ...inn], 72), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, transmission: 1, thickness: 0.012, ior: 1.5, transparent: true, opacity: 1, envMapIntensity: 1.6, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 }));
    this.outer = new THREE.Mesh(new THREE.LatheGeometry(out, 72), new THREE.MeshBasicMaterial({ visible: false })); // for the pointer only
    [this.dirtC, this.dirtX] = canvas(TW, TH); [this.foamC, this.foamX] = canvas(TW, TH);
    this.dirtT = tex(this.dirtC, true); this.foamT = tex(this.foamC, true);
    const skin = (t: THREE.Texture, k: number, rough: number) => { const m = new THREE.Mesh(new THREE.LatheGeometry(out.map((p) => new THREE.Vector2(p.x * k, p.y)), 72), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: rough, depthWrite: false, side: THREE.FrontSide })); m.renderOrder = 3; return m; };
    this.spin.add(body, this.outer, skin(this.dirtT, 1.012, 0.8), skin(this.foamT, 1.03, 0.95));
    this.spin.scale.setScalar(1.7); this.glass.add(this.spin); this.glass.rotation.x = 0.2; this.scene.add(this.glass);
  }

  private makeSponge(): void {
    const [c, x] = canvas(128, 128); x.fillStyle = '#e8c53a'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${rnd(120, 190)},${rnd(90, 140)},0,${rnd(0.15, 0.5)})`; x.beginPath(); x.arc(rnd(0, 128), rnd(0, 128), rnd(1, 4.5), 0, 7); x.fill(); }
    const map = tex(c, true), bump = tex(c); const body = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.032, 0.075, 4, 0.008), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.5, roughness: 0.95 }));
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.012, 0.075, 3, 0.005), new THREE.MeshStandardMaterial({ color: '#2f7d45', roughness: 1 })); pad.position.y = -0.021; body.add(pad);
    body.position.y = 0.012; this.sponge.add(body); this.sponge.position.copy(this.rest); this.spongeNow.copy(this.rest); this.scene.add(this.sponge);
    // The face that scrubs looks along +z of the group.
    body.rotation.x = Math.PI / 2; body.position.set(0, 0, -0.012);
  }

  private makeBottle(): void {
    const mat = new THREE.MeshPhysicalMaterial({ color: '#3fb34f', roughness: 0.3, transmission: 0.25, thickness: 0.02, clearcoat: 1 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.15, 28), mat); body.position.y = 0.075;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0345, 0.0345, 0.06, 28, 1, true, 0, Math.PI * 1.3), new THREE.MeshStandardMaterial({ color: '#fff7dc', roughness: 0.6 })); label.position.y = 0.07;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 16), new THREE.MeshStandardMaterial({ color: '#e9e9e9', roughness: 0.3 })); neck.position.y = 0.165;
    this.pump = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 12), new THREE.MeshStandardMaterial({ color: '#f1f1f1', roughness: 0.3 })); this.pump.position.y = 0.2;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.014, 0.012), new THREE.MeshStandardMaterial({ color: '#f1f1f1', roughness: 0.3 })); head.position.set(-0.012, 0.012, 0); this.pump.add(head);
    this.bottle.add(body, label, neck, this.pump); this.bottle.position.set(0.5, TOP, -0.46); this.bottle.userData.hit = body; this.scene.add(this.bottle);
    this.blob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#a6f08a', roughness: 0.15, transmission: 0.4, thickness: 0.02 })); this.blob.visible = false; this.scene.add(this.blob);
  }

  private makeBubbles(): void {
    const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, metalness: 0, transmission: 0.9, thickness: 0.002, ior: 1.15, iridescence: 1, iridescenceIOR: 1.4, transparent: true, opacity: 0.55, envMapIntensity: 2.2, depthWrite: false });
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), mat, 160); this.bubbles.count = 0; this.bubbles.frustumCulled = false; this.scene.add(this.bubbles);
    this.suds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, envMapIntensity: 1.2 }), 140); this.suds.count = 0; this.suds.frustumCulled = false; this.scene.add(this.suds);
    for (let i = 0; i < 140; i++) this.sudsSpots.push(new THREE.Vector3(rnd(-BASIN.w / 2 + 0.05, BASIN.w / 2 - 0.05), 0, rnd(-0.18 - BASIN.d / 2 + 0.05, -0.18 + BASIN.d / 2 - 0.05)));
  }

  /** A new dirty glass is handed over. */
  private newGlass(): void {
    dirty(this.dirtX); this.dirtT.needsUpdate = true; this.foamX.clearRect(0, 0, TW, TH); this.foamT.needsUpdate = true;
    const d = this.dirtX.getImageData(0, 0, TW, TH).data, cw = TW / GW, ch = TH / GH; let sum = 0;
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) { let a = 0; for (let y = 0; y < ch; y += 2) for (let x = 0; x < cw; x += 2) a += d[((gy * ch + y) * TW + gx * cw + x) * 4 + 3]; const v = a / (255 * (ch / 2) * (cw / 2)); this.grid[gy * GW + gx] = v; sum += v; }
    this.grid0 = Math.max(sum, 1); this.dirt = 1; this.foam = 0; this.lastUv = null; this.finishedAt = 0; this.spin.rotation.y = rnd(0, 6);
  }

  // Input

  private input(): void {
    const el = this.r.domElement, at = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); };
    const down = (e: PointerEvent) => {
      try { el.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } this.pointer = at(e);
      this.ray.setFromCamera(this.pointer, this.cam);
      if (this.ray.intersectObject(this.bottle.userData.hit as THREE.Object3D, false).length || this.ray.intersectObject(this.pump, true).length) return this.squeeze();
      this.pressed = true;
    };
    const move = (e: PointerEvent) => { this.pointer = at(e); };
    const up = () => { this.pressed = false; this.lastUv = null; };
    const leave = () => { if (!this.pressed) this.pointer = null; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', leave);
    this.off.push(() => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('pointerleave', leave); });
  }

  setTap(on: boolean): void { this.tap = on; }
  /** The pump: a blob of soap falls on the sponge. */
  squeeze(): void { if (this.pumpT > 0 || this.over) return; this.pumpT = 0.35; this.blobT = 0; this.blob.visible = true; }

  private size(): void {
    const w = Math.max(1, this.root.clientWidth), h = Math.max(1, this.root.clientHeight);
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 0.8 ? 66 : 52; this.cam.updateProjectionMatrix();
  }

  // Frame

  private loop = (): void => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    this.stepGlass(dt); this.stepSponge(dt); this.stepWater(dt, t); this.stepFaucet(dt, t); this.stepBubbles(dt); this.stepSoap(dt);
    this.r.render(this.scene, this.cam);
    if ((this.sent += dt) > 0.1) { this.sent = 0; this.report(); }
  };

  private report(ready = true): void { this.cb({ glass: Math.min(this.count + 1, this.total), glasses: this.total, dirt: this.dirt, foam: this.foam, soap: this.soap, tap: this.tap, done: this.over, ready }); }

  private stepGlass(dt: number): void {
    // Under the tap the glass is held in the stream; otherwise it is held in front of the face.
    const goal = this.tap ? this.under : this.home; this.glass.position.lerp(goal, 1 - Math.exp(-6 * dt));
    this.glass.position.y += Math.sin(this.clock.elapsedTime * 1.4) * 0.0002;
    this.glass.rotation.x += ((this.tap ? 0.55 : 0.2) - this.glass.rotation.x) * (1 - Math.exp(-5 * dt));
    const m = (this.spin.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial; this.shine = Math.max(0, this.shine - dt * 1.4); m.emissiveIntensity = this.shine * 0.5;
    if (this.finishedAt && this.clock.elapsedTime - this.finishedAt > 1.3) { this.finishedAt = 0; if (++this.count >= this.total) { this.over = true; this.report(); } else this.newGlass(); }
    if (this.tap && this.foam > 0) {
      const k = Math.min(1, dt * 7); this.foamX.globalCompositeOperation = 'destination-out'; this.foamX.fillStyle = `rgba(0,0,0,${k})`; this.foamX.fillRect(0, 0, TW, TH); this.foamX.globalCompositeOperation = 'source-over'; this.foamT.needsUpdate = true;
      this.foam = Math.max(0, this.foam - dt * 0.4); if (this.foam < 0.04) { this.foam = 0; this.foamX.clearRect(0, 0, TW, TH); this.foamT.needsUpdate = true; }
    }
    if (!this.finishedAt && !this.over && this.dirt < 0.07 && this.foam < 0.08) { this.finishedAt = this.clock.elapsedTime; this.shine = 1; this.foam = 0; this.foamX.clearRect(0, 0, TW, TH); this.foamT.needsUpdate = true; this.dirtX.clearRect(0, 0, TW, TH); this.dirtT.needsUpdate = true; for (let i = 0; i < 14; i++) this.bubble(this.glass.position.clone().add(new THREE.Vector3(rnd(-0.05, 0.05), rnd(0, 0.2), rnd(-0.03, 0.05))), 0.6); }
  }

  private stepSponge(dt: number): void {
    const target = new THREE.Vector3(), normal = new THREE.Vector3(0, 0, 1);
    let touching = false;
    if (this.pointer && !this.over) {
      this.ray.setFromCamera(this.pointer, this.cam);
      const hit = this.ray.intersectObject(this.outer, false)[0];
      if (hit && hit.face) {
        normal.copy(hit.face.normal).transformDirection(this.outer.matrixWorld);
        target.copy(hit.point).addScaledVector(normal, this.pressed ? 0.026 : 0.07); touching = this.pressed;
        if (touching) this.scrub(hit.uv!, dt, hit.point);
      } else {
        const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(this.glass.position.z + 0.1)); const p = new THREE.Vector3();
        if (!this.ray.ray.intersectPlane(plane, p)) p.copy(this.rest); target.copy(p);
        if (this.pressed && p.y < this.level + 0.12 && Math.abs(p.x) < BASIN.w / 2) { // dragged through the water
          this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.level), p); this.disturb(p.x, p.z + 0.18, 0.012); if (Math.random() < 0.3) this.bubble(p.clone().setY(this.level + 0.005), 0.3);
        }
        this.lastUv = null; normal.set(0, 0.4, 1).normalize();
      }
    } else { target.copy(this.rest); normal.set(0, 1, 0); this.lastUv = null; }
    this.spongeNow.lerp(target, 1 - Math.exp(-(touching ? 22 : 12) * dt)); this.sponge.position.copy(this.spongeNow);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); this.spongeQ.slerp(q, 1 - Math.exp(-10 * dt)); this.sponge.quaternion.copy(this.spongeQ);
    this.press += ((touching ? 1 : 0) - this.press) * (1 - Math.exp(-14 * dt)); const k = 0.78; this.sponge.scale.set(k * (1 + this.press * 0.1), k * (1 + this.press * 0.1), k * (1 - this.press * 0.2));
    this.sponge.children[0].rotation.y = 0; if (touching) this.sponge.rotateZ(Math.sin(this.clock.elapsedTime * 22) * 0.04);
  }

  /** Paint along the sponge's path on the glass's own canvas. */
  private scrub(uv: THREE.Vector2, dt: number, point: THREE.Vector3): void {
    const x = uv.x * TW, y = (1 - uv.y) * TH, prev = this.lastUv; this.lastUv = uv.clone();
    const px = prev ? prev.x * TW : x, py = prev ? (1 - prev.y) * TH : y; let dx = x - px; const dy = y - py;
    if (Math.abs(dx) > TW / 2) dx -= Math.sign(dx) * TW; // crossed the seam
    const dist = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(dist / 8)), soapy = this.soap > 0.02;
    this.spin.rotation.y += dt * 0.7; // the other hand turns the glass
    for (let i = 0; i < steps; i++) {
      const sx = px + (dx * (i + 1)) / steps, sy = py + (dy * (i + 1)) / steps;
      this.erase(sx, sy, soapy ? 0.55 : 0.1);
      if (soapy) this.lather(sx, sy);
    }
    if (soapy) { this.soap = Math.max(0, this.soap - dist * 0.0016 - dt * 0.02); this.foam = Math.min(1, this.foam + (dist / TW) * 3); if (Math.random() < Math.min(1, dist / 14)) this.bubble(point.clone().add(new THREE.Vector3(rnd(-0.02, 0.02), rnd(-0.01, 0.03), 0.02)), 0.5 + this.foam * 0.5); }
    this.dirtT.needsUpdate = true; this.foamT.needsUpdate = true;
    let sum = 0; for (let i = 0; i < this.grid.length; i++) sum += this.grid[i]; this.dirt = sum / this.grid0;
  }

  private erase(x: number, y: number, a: number): void {
    const c = this.dirtX, r = 30; c.globalCompositeOperation = 'destination-out';
    for (const o of [-TW, 0, TW]) { if (x + o + r < 0 || x + o - r > TW) continue; const g = c.createRadialGradient(x + o, y, 0, x + o, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.7, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + o - r, y - r, r * 2, r * 2); }
    c.globalCompositeOperation = 'source-over';
    const cw = TW / GW, ch = TH / GH;
    for (let gy = Math.max(0, Math.floor((y - r) / ch)); gy <= Math.min(GH - 1, Math.floor((y + r) / ch)); gy++) for (let k = Math.floor((x - r) / cw); k <= Math.floor((x + r) / cw); k++) {
      const gx = ((k % GW) + GW) % GW, d = Math.hypot((gx + 0.5) * cw - ((x % TW) + TW) % TW, (gy + 0.5) * ch - y), dd = Math.min(d, Math.hypot(d, 0));
      if (dd < r + cw / 2) this.grid[gy * GW + gx] *= 1 - a * clamp(1 - dd / (r + cw / 2), 0, 1) * 0.9;
    }
  }

  private lather(x: number, y: number): void {
    const c = this.foamX;
    for (const o of [-TW, 0, TW]) { if (x + o < -40 || x + o > TW + 40) continue; for (let i = 0; i < 3; i++) { const bx = x + o + rnd(-16, 16), by = y + rnd(-16, 16), r = rnd(8, 20), g = c.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, 'rgba(255,255,255,.92)'); g.addColorStop(0.7, 'rgba(244,250,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(bx - r, by - r, r * 2, r * 2); } }
  }

  private bubble(p: THREE.Vector3, size: number): void {
    if (this.bub.length >= 150) this.bub.shift();
    this.bub.push({ p, v: new THREE.Vector3(rnd(-0.02, 0.02), rnd(0.02, 0.06), rnd(-0.01, 0.02)), life: 0, max: rnd(1.4, 3.2), size: rnd(0.004, 0.011) * (0.6 + size) });
  }

  private stepBubbles(dt: number): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    this.bub = this.bub.filter((b) => (b.life += dt) < b.max);
    for (const b of this.bub) {
      b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(b.life * 5 + b.size * 900) * 0.0004; const pop = b.life > b.max - 0.2 ? Math.max(0, (b.max - b.life) / 0.2) : 1, grow = Math.min(1, b.life * 6);
      s.setScalar(b.size * pop * grow * (1 + (b.life > b.max - 0.2 ? (1 - pop) * 0.4 : 0))); m.compose(b.p, q, s); this.bubbles.setMatrixAt(n++, m);
    }
    this.bubbles.count = n; this.bubbles.instanceMatrix.needsUpdate = true;
    // Foam floating on the water grows while soap is used and slowly settles.
    const want = Math.floor(Math.min(1, this.sudsLevel) * 140); let k = 0;
    for (let i = 0; i < want; i++) { const p = this.sudsSpots[i]; s.setScalar(0.012 + ((i * 37) % 11) * 0.0017); m.compose(new THREE.Vector3(p.x, this.level + 0.004, p.z), q, s); this.suds.setMatrixAt(k++, m); }
    this.suds.count = k; this.suds.instanceMatrix.needsUpdate = true;
  }
  private sudsLevel = 0;

  private stepSoap(dt: number): void {
    // The pump is pressed, then a blob falls on the sponge and soaks in.
    if (this.pumpT > 0) { this.pumpT -= dt; this.pump.position.y = 0.2 - Math.sin(clamp(1 - this.pumpT / 0.35, 0, 1) * Math.PI) * 0.025; if (this.pumpT <= 0) this.pump.position.y = 0.2; }
    if (this.blob.visible) {
      this.blobT += dt * 1.8; const from = new THREE.Vector3(0.5 - 0.03, TOP + 0.2, -0.46), to = this.spongeNow.clone().add(new THREE.Vector3(0, 0.02, 0));
      this.blob.position.lerpVectors(from, to, clamp(this.blobT, 0, 1)); this.blob.position.y += Math.sin(clamp(this.blobT, 0, 1) * Math.PI) * 0.08; this.blob.scale.setScalar(1 + this.blobT * 0.3);
      if (this.blobT >= 1) { this.blob.visible = false; this.soap = Math.min(1, this.soap + 0.55); this.sudsLevel = Math.min(1, this.sudsLevel + 0.08); }
    }
    this.sudsLevel = Math.max(0, this.sudsLevel - dt * 0.004);
  }

  // Water

  private idx = (i: number, j: number) => j * (N + 1) + i;
  disturb(x: number, z: number, amount: number): void {
    const i = Math.round(((x + BASIN.w / 2) / BASIN.w) * N), j = Math.round(((z + BASIN.d / 2) / BASIN.d) * N);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii > 0 && ii < N && jj > 0 && jj < N) this.h[this.idx(ii, jj)] -= amount * (a || b ? 0.5 : 1); }
  }

  private stepWater(dt: number, t: number): void {
    const target = this.tap ? 0.9 : 0.86; this.level += (target - this.level) * (1 - Math.exp(-0.5 * dt)); this.water.position.y = this.level;
    if (this.tap) this.disturb(rnd(-0.02, 0.02), -0.3 + 0.18 + rnd(-0.02, 0.02), 0.01);
    const steps = Math.max(1, Math.round(dt * 120)), h = this.h, v = this.v;
    for (let s = 0; s < steps; s++) {
      for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const k = this.idx(i, j); v[k] += ((h[k - 1] + h[k + 1] + h[k - N - 1] + h[k + N + 1]) / 4 - h[k]) * 0.9; v[k] *= 0.989; }
      for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const k = this.idx(i, j); h[k] = clamp(h[k] + v[k], -0.03, 0.03); }
    }
    const pos = this.water.geometry.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.setY(this.idx(i, j), h[this.idx(i, j)] * 0.35 + Math.sin(t * 0.8 + i * 0.5 + j * 0.3) * 0.0003);
    pos.needsUpdate = true; this.water.geometry.computeVertexNormals();
  }

  private stepFaucet(dt: number, t: number): void {
    this.stream.visible = this.tap; this.streamT.offset.y -= dt * 2.4;
    const top = TOP + 0.2, bottom = this.glass.position.y > TOP && this.tap ? this.glass.position.y + 0.26 : this.level, len = Math.max(0.05, top - bottom);
    this.stream.scale.set(1 + Math.sin(t * 30) * 0.05, len, 1); this.stream.position.set(0, bottom + len / 2, -0.295);
    if (this.tap) for (let i = 0; i < 2; i++) this.drops.push({ p: new THREE.Vector3(rnd(-0.01, 0.01), bottom + 0.005, -0.295 + rnd(-0.01, 0.01)), v: new THREE.Vector3(rnd(-0.12, 0.12), rnd(0.1, 0.32), rnd(-0.12, 0.12)), life: rnd(0.3, 0.7) });
    this.drops = this.drops.filter((d) => (d.life -= dt) > 0).slice(-90);
    const a = this.splash.geometry.attributes.position as THREE.BufferAttribute;
    this.drops.forEach((d, i) => { d.v.y -= 1.6 * dt; d.p.addScaledVector(d.v, dt); a.setXYZ(i, d.p.x, d.p.y, d.p.z); });
    for (let i = this.drops.length; i < 90; i++) a.setXYZ(i, 0, -5, 0);
    a.needsUpdate = true;
  }

  dispose(): void {
    this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach((f) => f());
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose(); } });
    this.scene.environment?.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove();
  }
}
