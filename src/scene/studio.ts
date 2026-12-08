import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Animator } from '../models/Animator';
import type { Appearance } from '../models/look';
import type { Pack } from '../models/pack';
import { wearDesigns } from '../models/patterns';
import type { PetWear } from '../models/pets';
import { Person } from '../models/Person';
import { Pet } from './Pet';

/** Soft studio light: real reflections on glass, foil and card. */
export function lightStudio(r: THREE.WebGLRenderer, scene: THREE.Scene): void {
  const gen = new THREE.PMREMGenerator(r);
  scene.environment = gen.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75;
  gen.dispose();
  const key = new THREE.DirectionalLight('#fff1dc', 1.8); key.position.set(-2, 4, 4); scene.add(key);
  r.toneMapping = THREE.NeutralToneMapping;
}

let studio: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;
let pack: Pack | null = null;
/** Products are photographed while the game loads, so menus open with their pictures. */
export function openStudio(p: Pack): void { pack = p; void products().then(({ GOODS }) => { for (const id of Object.keys(GOODS)) shoot({ goods: id }, () => undefined); }, () => undefined); }
/** The product models are a chunk of their own: the first screen does not wait for them. */
const products = () => import('./goods');
const cloth = wearDesigns(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));

/** Where the camera looks on a person: height, visible height, turn of the body. */
const FRAMES = { outfit: [0.9, 1.95, 0.45], head: [1.56, 0.52, 0.4], face: [1.5, 0.62, 0.25] } as const;
export type Frame = keyof typeof FRAMES;

/** Draws one picture and starts encoding it; the browser finishes the encoding off the main thread, so the game does not stall. */
function draw(object: THREE.Object3D, w: number, h: number, at: THREE.Vector3, span: number, from: THREE.Vector3): Promise<string> {
  if (!studio) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true }), scene = new THREE.Scene();
    lightStudio(r, scene); studio = { r, scene, cam: new THREE.PerspectiveCamera(22, 1, 0.05, 60) };
  }
  const { r, scene, cam } = studio;
  r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.copy(at).addScaledVector(from.normalize(), span / 2 / Math.tan((11 * Math.PI) / 180)); cam.lookAt(at);
  scene.add(object); r.render(scene, cam); scene.remove(object);
  // toBlob copies the picture at once, so the next one can be drawn right after.
  return new Promise((done) => r.domElement.toBlob((blob) => done(blob ? URL.createObjectURL(blob) : ''), 'image/webp', 0.9));
}
function person(look: Appearance, frame: Frame, scale = 1): Promise<string> {
  const p = new Person(pack!, look), [y, span, yaw] = FRAMES[frame];
  new Animator(pack!, p).update(0.01);
  p.mesh.material = cloth; p.group.rotation.y = yaw;
  const url = draw(p.group, (frame === 'outfit' ? 150 : 180) * scale, (frame === 'outfit' ? 220 : 180) * scale, new THREE.Vector3(0, frame === 'outfit' ? y : p.height - 1.75 + y, 0), span, new THREE.Vector3(0, 0.04, 1));
  p.dispose();
  return url;
}
async function goods(id: string): Promise<string> {
  const g = (await products()).GOODS[id](), b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3());
  const url = draw(g, 220, 220, b.getCenter(new THREE.Vector3()), Math.max(s.y * 1.12 + s.z * 0.3, (s.x + s.z * 0.4) * 1.12), new THREE.Vector3(0.45, 0.32, 1));
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); } } });
  return url;
}

function pet(kind: string, wear?: PetWear): Promise<string> {
  const p = new Pet(pack!, kind, '', wear); p.group.remove(p.pick); p.group.rotation.y = 0.7;
  const url = draw(p.group, 180, 180, new THREE.Vector3(0.06, 0.34, 0.06), 0.95, new THREE.Vector3(0, 0.18, 1));
  p.dispose();
  return url;
}

export type Subject = { goods: string } | { pet: string; wear?: PetWear } | { look: Appearance; frame: Frame; /** A bigger picture, for a card that is shared (2 means twice the size). */ scale?: number };
const shots = new Map<string, string>(), queue: { key: string; what: Subject; done: ((url: string) => void)[] }[] = [];
export const shotKey = (s: Subject) => ('goods' in s ? s.goods : 'pet' in s ? `${s.pet}${s.wear ? JSON.stringify(s.wear) : ''}` : s.frame + (s.scale ?? 1) + JSON.stringify({ ...s.look, name: '', pet: '', petHat: '', petScarf: '', petCoat: '' }));
export const ready = (key: string) => shots.get(key);
async function work(): Promise<void> {
  const j = queue[0];
  if (!j) return;
  if (!shots.has(j.key)) {
    if (shots.size > 400) { for (const url of shots.values()) URL.revokeObjectURL(url); shots.clear(); }
    // A picture that fails stays empty; the others still get theirs.
    try { const url = await ('goods' in j.what ? goods(j.what.goods) : 'pet' in j.what ? pet(j.what.pet, j.what.wear) : person(j.what.look, j.what.frame, j.what.scale)); if (url) shots.set(j.key, url); } catch (e) { console.error('studio', j.key, e); }
  }
  queue.shift(); for (const f of j.done) f(shots.get(j.key) ?? '');
  // One picture at a time, so the game keeps moving.
  if (queue.length) setTimeout(() => void work(), 12);
}
/** Takes a picture; the returned function cancels the wish for it. */
export function shoot(what: Subject, done: (url: string) => void): () => void {
  const key = shotKey(what);
  let j = queue.find((x) => x.key === key);
  // The newest wish is what people look at now, so it goes next.
  const i = queue.findIndex((x) => x.key === key);
  if (j && i > 1) { queue.splice(i, 1); queue.splice(1, 0, j); }
  if (!j) { queue.splice(1, 0, (j = { key, what, done: [] })); if (queue.length === 1) setTimeout(() => void work()); }
  j.done.push(done);
  return () => { j.done = j.done.filter((f) => f !== done); const i = queue.indexOf(j); if (!j.done.length && i > 0) queue.splice(i, 1); };
}
