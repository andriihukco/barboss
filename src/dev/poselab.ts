/**
 * Pose lab, for development only (not part of the build): a row of different bodies doing the same gesture, so a gesture can be judged on
 * tall and short, men and women, standing and sitting. Open /poselab.html on the dev server; drive it from the console through `window.lab`.
 */
import * as THREE from 'three';
import { COCKTAILS } from '../game/content';
import type { Pose } from '../models/Animator';
import { facePoint } from '../models/gesture';
import { HAND, buildHand, handIndex, plainWrist, type HandShape } from '../models/hands';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { Pack } from '../models/pack';
import { Sim } from '../scene/Sim';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#2b2f38');
scene.add(new THREE.HemisphereLight('#ffffff', '#555566', 2.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(2, 4, 3); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: '#4a4f5c' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const BODIES: Partial<Appearance>[] = [
  { gender: 'female', outfit: 'suburban-mom', hair: 'suburban-mom', skin: '#eab38c' },
  { gender: 'male', outfit: 'shop-clerk', hair: 'commuter', skin: '#c58c64', beard: 'shop-clerk' },
  { gender: 'female', outfit: 'apres-guest-f', hair: 'metalhead-f', skin: '#96623e', outer: 'puffer' },
  { gender: 'male', outfit: 'professor', hair: 'commuter', skin: '#f0c8a6' },
];
const pack = await Pack.load();
const sims = BODIES.map((b, i) => { const s = new Sim(pack, { ...DEFAULT_APPEARANCE, ...b, name: `${i}` } as Appearance, `lab${i}`); s.place({ x: (i - 1.5) * 1.1, z: 0 }, 0); scene.add(s.holder); return s; });

type Hold = 'glass' | 'highball' | 'coupe' | 'cig' | 'phone' | 'snow' | null;
const held = (h: Hold) => h === 'glass' ? COCKTAILS.find((c) => c.glass === 'rocks')! : h === 'highball' ? COCKTAILS.find((c) => c.glass === 'highball')! : h === 'coupe' ? COCKTAILS.find((c) => c.glass === 'coupe')! : h;
let frozen = false, solo: THREE.Group | null = null;
const lab = {
  sims,
  /** Every body takes the pose, holding something, standing or sitting; `at` seconds into the pose freezes it there. */
  set(pose: Pose, hold: Hold = null, seated = false, at?: number) {
    for (const s of sims) {
      s.stop(); s.place({ x: s.pos.x, z: 0 }, 0); s.update(1 / 60); // the animator sees the pose change, so a gesture starts from its beginning
      if (seated) s.sit({ x: s.pos.x, z: 0, yaw: 0, h: 0.46, kind: 'table', stage: 0 });
      s.hold(held(hold) as never); s.act(pose, 9999);
    }
    frozen = false;
    if (at !== undefined) { for (let t = 0; t < at; t += 1 / 60) for (const s of sims) s.update(1 / 60); frozen = true; }
  },
  /** Every body raises a raid weapon (the third-person grip); `kick` freezes it at the recoil. */
  arm(w: 'pistol' | 'shotgun' | null = 'pistol') { for (const s of sims) { s.holdWeapon(w); s.act(w ? 'aim' : 'idle', 9999); } frozen = false; },
  /** Advances a frozen pose by `dt` seconds. */
  step(dt: number) { for (let t = 0; t < dt; t += 1 / 60) for (const s of sims) s.update(1 / 60); },
  run() { frozen = false; },
  /** Axes on both hands of every body: red the bone's x (fingers point along -x on the right hand), green y, blue z. */
  axes() { for (const s of sims) for (const h of ['RightHand', 'LeftHand']) { const a = new THREE.AxesHelper(0.15); (a.material as THREE.Material).depthTest = false; a.renderOrder = 99; s.person.bones[h].add(a); } },
  /** Camera from a point to a point. */
  look(px: number, py: number, pz: number, tx: number, ty: number, tz: number) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); },
  /** Camera: angle round the row (0 = from the front), height, distance, and the height it looks at. */
  view(angle = 0.35, h = 1.35, d = 5.2, at = 1.05, x = 0) { camera.position.set(x + Math.sin(angle) * d, h, Math.cos(angle) * d); camera.lookAt(x, at, 0); },
  /** Camera close on one body's hand (`i` from the left), from an offset in metres; `along` moves the aim from the wrist towards the fingers. */
  hand(i = 1, side: 'Right' | 'Left' = 'Right', dx = 0.1, dy = 0.04, dz = 0.28, along = 0.06) {
    const p = sims[i].person, b = p.bones[`${side}Hand`];
    p.group.updateMatrixWorld(true);
    const at = b.localToWorld(new THREE.Vector3((side === 'Right' ? -along : along) / p.fit, 0, 0));
    camera.position.set(at.x + dx, at.y + dy, at.z + dz); camera.lookAt(at);
  },
  /** One hand alone, six times life size in front of the row, turned by `rx` and `ry`: the shape itself, from any side. Null puts the row back. */
  solo(shape: HandShape | null, rx = 0, ry = 0, wire = false) {
    solo?.removeFromParent(); for (const s of sims) s.holder.visible = !shape;
    if (!shape) return;
    const body = { len: 0.171, wrist: plainWrist(0.072, 0.062), fit: 1.04 }, a = buildHand(body, shape), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a.slice(0, HAND.verts * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.slice(HAND.verts * 3), 3)); g.setIndex(new THREE.BufferAttribute(handIndex(), 1));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#d79a6e', wireframe: wire })); m.position.x = -0.07;
    solo = new THREE.Group(); solo.add(m); solo.scale.setScalar(6); solo.position.set(0, 1.2, 1.5); solo.rotation.set(rx, ry, 0); scene.add(solo);
    camera.position.set(0, 1.2, 3.2); camera.lookAt(0, 1.2, 1.5);
  },
  /** Makes every body's hands take a shape now, as a check of the shapes themselves (the next update puts back what the pose wants). */
  shape(right: HandShape, left: HandShape = right) { for (const s of sims) { s.person.hands.set('Right', right, true); s.person.hands.set('Left', left, true); } },
};
/** Small marks on the face points the hands aim for, to check them against the drawn face. */
const marks = (['mouth', 'chin', 'eyes', 'brow'] as const).map((k, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff2d55', '#ffd60a', '#0a84ff', '#30d158'][i], depthTest: false })); m.renderOrder = 99; m.visible = false; scene.add(m); return [k, m] as const; });
Object.assign(lab, { marks: (on = true) => { for (const [, m] of marks) m.visible = on; } });
const placeMarks = () => { for (const [k, m] of marks) if (m.visible) { const s = sims.find((x) => x.holder.visible) ?? sims[0]; facePoint(s.person, k, m.position); } };
(window as unknown as { lab: typeof lab }).lab = lab;
lab.view(); lab.set('idle');
let last = performance.now();
renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!frozen) for (const s of sims) s.update(dt); placeMarks(); renderer.render(scene, camera); });
