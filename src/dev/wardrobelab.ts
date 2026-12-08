/**
 * Wardrobe lab, for development only (not part of the build): one garment on several bodies, standing and sitting, and pets in their clothes.
 * Open /wardrobelab.html on the dev server and drive it from the console through `window.lab`.
 */
import * as THREE from 'three';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { Pack } from '../models/pack';
import { Pet } from '../scene/Pet';
import { Sim } from '../scene/Sim';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#2b2f38');
scene.add(new THREE.HemisphereLight('#ffffff', '#555566', 2.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(2, 4, 3); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: '#4a4f5c' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

/** Four different bodies: slim woman, broad man, woman in a long dress, man in a jacket. */
const BODIES: Partial<Appearance>[] = [
  { gender: 'female', outfit: 'suburban-mom', hair: 'suburban-mom', skin: '#eab38c' },
  { gender: 'male', outfit: 'shop-clerk', hair: 'commuter', skin: '#c58c64', beard: 'shop-clerk' },
  { gender: 'female', outfit: 'apres-guest-f', hair: 'metalhead-f', skin: '#96623e' },
  { gender: 'male', outfit: 'professor', hair: 'commuter', skin: '#f0c8a6' },
  { gender: 'female', outfit: 'saloon-hostess', hair: 'villager-f', skin: '#d9a07a' },
  { gender: 'male', outfit: 'gym-member', hair: 'commuter', skin: '#6e4630' },
];
const pack = await Pack.load();
const at = (i: number) => (i - (BODIES.length - 1) / 2) * 0.9;
let sims: Sim[] = [];
let pets: Pet[] = [];
let frozen = false, seated = false, base: Partial<Appearance> = {};
const build = () => {
  for (const s of sims) s.dispose();
  sims = BODIES.map((b, i) => { const s = new Sim(pack, { ...DEFAULT_APPEARANCE, ...b, ...base, gender: b.gender, outfit: base.outfit && b.gender === (base.gender ?? b.gender) ? base.outfit : b.outfit, name: `${i}`, pet: '' } as Appearance, `lab${i}`); s.place({ x: at(i), z: 0 }, 0); if (seated) s.sit({ x: at(i), z: 0, yaw: 0, h: 0.46, kind: 'table', stage: 0 }); scene.add(s.holder); s.update(1 / 60); return s; });
};
const KINDS = ['dog-corgi', 'dog-lab', 'dog-dalmatian', 'cat-ginger', 'cat-siamese'];
const dress = (hat = '', scarf = '', coat = '') => {
  for (const p of pets) p.dispose();
  pets = KINDS.map((k, i) => { const p = new Pet(pack, k, `pet${i}`, { hat, scarf, coat }); scene.add(p.group); p.place({ x: (i - 2) * 0.9 - Math.sin(1.25) * 0.7, z: 2.2 - Math.cos(1.25) * 0.7 }, 0); return p; });
};
const lab = {
  /** Every body wears this on top of its own outfit. */
  wear(look: Partial<Appearance> = {}, sit = false) { base = look; seated = sit; build(); },
  pets: dress,
  /** Camera: angle round the row (0 = from the front), height, distance, the height it looks at, and the x it looks at. */
  view(angle = 0, h = 1.4, d = 7.5, y = 1.0, x = 0, z = 0) { camera.position.set(x + Math.sin(angle) * d, h, z + Math.cos(angle) * d); camera.lookAt(x, y, z); },
  /** Stops the animation; `bind` puts every body back in its rest pose (arms out), to see the garment as it was made. */
  freeze(bind = false) { frozen = true; if (bind) for (const s of sims) s.person.mesh.skeleton.pose(); },
  run() { frozen = false; },
  shot: () => renderer.domElement.toDataURL('image/png'),
};
(window as unknown as { lab: typeof lab }).lab = lab;
lab.wear(); lab.pets(); lab.view();
let last = performance.now(), t = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!frozen) for (const s of sims) s.update(dt);
  pets.forEach((p, i) => p.update(dt, new THREE.Vector3((i - 2) * 0.9, 0, 2.2), 0, 1.4));
  renderer.render(scene, camera);
});
