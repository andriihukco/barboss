import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { personMaterial, personOutside } from '../models/Person';
import { Appetite, CAT_COOLDOWN, EAT_TIME, PET_COOLDOWN, fade, happier } from '../game/feeding';
import { GAP, Trail, type PetWear, type Spot } from '../models/pets';
import { petWearPieces } from '../models/petwear';
import { blob } from './textures';
import { furEye, furMaterials, shellShown } from './fur';
import { tier } from './quality';

const PARTS = ['body', 'head', 'tail', 'leg0', 'leg1', 'leg2', 'leg3'] as const;
const shadowGeo = new THREE.PlaneGeometry(0.75, 0.75).rotateX(-Math.PI / 2);
let shadowMat: THREE.MeshBasicMaterial | null = null;
const pickGeo = new THREE.BoxGeometry(0.5, 0.75, 1).translate(0, 0.37, 0), pickMat = new THREE.MeshBasicMaterial({ visible: false });
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A low-poly food bowl: an eight-sided dish, the dark food inside, and kibble on top that the pet eats away. Shared geometry, its own materials. */
const bowlGeo = new THREE.CylinderGeometry(0.11, 0.08, 0.05, 8).translate(0, 0.025, 0), foodGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.012, 8).translate(0, 0.042, 0);
const kibbleGeo = new THREE.DodecahedronGeometry(0.014, 0);
const KIBBLE = 9, BOWL_STAYS = 3, BOWL_GOES = 0.35;
function makeBowl(): THREE.Group {
  const g = new THREE.Group(), flat = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  g.add(new THREE.Mesh(bowlGeo, flat('#c0392b')), new THREE.Mesh(foodGeo, flat('#5a3a22')));
  const kib = flat('#8a5a32');
  for (let i = 0; i < KIBBLE; i++) {
    const a = i * 2.4, r = 0.02 + (i % 3) * 0.024, k = new THREE.Mesh(kibbleGeo, kib);
    k.position.set(Math.cos(a) * r, 0.052 + (i % 2) * 0.008, Math.sin(a) * r); k.rotation.set(a, a * 0.7, 0); k.name = 'kibble'; g.add(k);
  }
  return g;
}
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A dog or a cat: one mesh with seven bones. It follows its owner's footsteps and sits down when they stop. */
export class Pet {
  readonly group = new THREE.Group();
  readonly pick = new THREE.Mesh(pickGeo, pickMat);
  readonly mesh: THREE.SkinnedMesh;
  private skeleton: THREE.Skeleton;
  private bones: Record<string, THREE.Bone> = {};
  private trail = new Trail();
  private t = Math.random() * 9;
  private speed = 0;
  private sat = 0;
  private rest = 0;
  private joy = 0;
  private cat: boolean;
  /** Hungry or full; the street cat stays full much longer than a pet that is brought along. */
  readonly appetite: Appetite;
  /** 0 to 1: how pleased it is; a meal raises it, and it fades. */
  mood = 0;
  private eating = 0;
  private dip = 0;
  /** The bowl it eats from: put down by the owner, eaten empty, then taken away. */
  private bowl: { g: THREE.Group; wait: number; age: number } | null = null;

  constructor(pack: Pack, readonly kind: string, ownerId: string, readonly wear: PetWear = { hat: '', scarf: '', coat: '' }) {
    this.cat = kind.startsWith('cat'); this.appetite = new Appetite(ownerId === 'stray' ? CAT_COOLDOWN : PET_COOLDOWN);
    const a = pack.head.assets, pos: number[] = [], nor: number[] = [], col: number[] = [], joint: number[] = [], weight: number[] = [], idx: number[] = [], box = (p: string) => a[`${kind}:${p}`];
    const front = box('leg2'), head = box('head'), tail = box('tail'), top = front.min[1] + front.size[1] - 0.03;
    const at: Record<string, [number, number, number]> = {
      body: [0, top, front.min[2] + front.size[2] / 2], head: [0, head.min[1] + head.size[1] * 0.3, head.min[2] + 0.05], tail: [0, tail.min[1] + 0.02, tail.min[2] + tail.size[2]],
    };
    for (const l of ['leg0', 'leg1', 'leg2', 'leg3']) { const b = box(l); at[l] = [b.min[0] + b.size[0] / 2, b.min[1] + b.size[1] - 0.03, b.min[2] + b.size[2] / 2]; }
    const list = PARTS.map((p) => { const b = new THREE.Bone(); b.position.set(...at[p]); this.bones[p] = b; return b; });
    // Sitting tips the body over the front legs, which stay where they are.
    for (const p of ['head', 'tail', 'leg0', 'leg1'] as const) { this.bones[p].position.sub(this.bones.body.position); this.bones.body.add(this.bones[p]); }
    this.group.add(this.bones.body, this.bones.leg2, this.bones.leg3);
    PARTS.forEach((p, j) => {
      const g = pack.asset(`${kind}:${p}`), base = pos.length / 3, n = g.getAttribute('position').count;
      pos.push(...g.getAttribute('position').array); nor.push(...g.getAttribute('normal').array); col.push(...g.getAttribute('color').array);
      for (let i = 0; i < n; i++) { joint.push(j, 0, 0, 0); weight.push(1, 0, 0, 0); }
      for (const i of g.index!.array) idx.push(i + base);
      g.dispose();
    });
    const animal = idx.length;
    // Clothes are drawn to measure and skinned to the body or the head, so they move with the pet.
    const tint = new THREE.Color();
    // Where a hat's rim meets the head: the height of the skull at eight points on the rim's circle. The rim rests half-way between the lowest and the average, so it sinks into the fur where the skull is high instead of floating where it is low.
    const hg = pack.asset(`${kind}:head`), hp = hg.getAttribute('position'), cz = head.min[2] + head.size[2] * 0.42, rim = head.size[0] * 0.42 * 0.95, tops: number[] = [];
    for (let k = 0; k < 8; k++) {
      const px = Math.cos((k / 8) * Math.PI * 2) * rim, pz = cz + Math.sin((k / 8) * Math.PI * 2) * rim;
      let top = -Infinity;
      for (let i = 0; i < hp.count; i++) if (Math.hypot(hp.getX(i) - px, hp.getZ(i) - pz) < 0.07) top = Math.max(top, hp.getY(i));
      if (Number.isFinite(top)) tops.push(top);
    }
    const headPts = hp.array.slice(), bg = pack.asset(`${kind}:body`), bodyPts = bg.getAttribute('position').array.slice();
    hg.dispose(); bg.dispose();
    const crown = tops.length ? (Math.min(...tops) + tops.reduce((a, b) => a + b, 0) / tops.length) / 2 : undefined;
    // Knitted designs on the jumper and the scarf: every vertex before them is plain.
    const wuv: number[] = [], wmotif: number[] = [], plain = (to: number) => { while (wmotif.length < to) { wuv.push(0, 0); wmotif.push(0); } };
    for (const { geo, colour, bone, blend } of petWearPieces({ body: front && box('body'), head: { min: head.min, size: head.size, crown }, bodyPts, headPts }, wear)) {
      const base = pos.length / 3, n = geo.getAttribute('position').count, nrm = geo.getAttribute('normal'), gu = geo.getAttribute('wearUv'), gm = geo.getAttribute('wearMotif');
      pos.push(...geo.getAttribute('position').array); nor.push(...nrm.array); tint.set(colour);
      for (let i = 0; i < n; i++) { col.push(tint.r, tint.g, tint.b); if (blend) { joint.push(0, 1, 0, 0); weight.push(1 - blend, blend, 0, 0); } else { joint.push(bone, 0, 0, 0); weight.push(1, 0, 0, 0); } }
      plain(base);
      for (let i = 0; i < n; i++) { wuv.push(gu ? gu.getX(i) : 0, gu ? gu.getY(i) : 0); wmotif.push(gm ? gm.getX(i) : 0); }
      for (const i of geo.index ? geo.index.array : [...Array(n).keys()]) idx.push(i + base);
      geo.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joint, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4)); g.setIndex(idx);
    if (wmotif.some((m) => m > 0)) { plain(pos.length / 3); g.setAttribute('wearUv', new THREE.Float32BufferAttribute(wuv, 2)); g.setAttribute('wearMotif', new THREE.Float32BufferAttribute(wmotif, 1)); }
    this.mesh = new THREE.SkinnedMesh(g, personMaterial);
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 0.8);
    // High tier: fur, as shells over the animal's own body (not over its clothes). They share the pet's points and bones.
    if (tier() === 'high') {
      const fg = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) fg.setAttribute(n, g.getAttribute(n));
      fg.setIndex(idx.slice(0, animal)); this.furGeo = fg; this.fur = furMaterials();
      this.shells = this.fur.map((m) => { const sm = new THREE.SkinnedMesh(fg, m); sm.boundingSphere = this.mesh.boundingSphere; sm.castShadow = false; return sm; });
    }
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list);
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    for (const sm of this.shells) sm.bind(this.skeleton, new THREE.Matrix4());
    shadowMat ??= new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false });
    const s = new THREE.Mesh(shadowGeo, shadowMat); s.position.y = 0.032; s.renderOrder = 1;
    this.pick.userData.pet = ownerId;
    this.group.add(this.mesh, ...this.shells, s, this.pick);
    this.height = this.bones.body.position.y;
  }
  private height: number;
  private shells: THREE.SkinnedMesh[] = [];
  private fur: THREE.MeshLambertMaterial[] = [];
  private furGeo: THREE.BufferGeometry | null = null;
  get pos() { return this.group.position; }

  /** Puts the pet beside its owner, for example after a jump. */
  place(owner: Spot & { y?: number }, yaw: number): void {
    this.group.position.set(owner.x + Math.sin(yaw + 1.25) * 0.7, owner.y ?? 0, owner.z + Math.cos(yaw + 1.25) * 0.7);
    this.group.rotation.y = yaw; this.trail.reset(owner); this.speed = 0;
  }
  cuddle(): void { this.joy = 4; }
  /** Puts its head down to the food for a few seconds, and is happier for it. */
  eat(): void { this.eating = EAT_TIME; this.mood = happier(this.mood); }
  get isEating(): boolean { return this.eating > 0; }
  /** A bowl is put down at `at` (in `wait` seconds, while the owner bends down): the pet turns to it and eats until it is empty. */
  serve(at: Spot, wait = 0.7): void {
    this.dropBowl();
    const g = makeBowl(); g.position.set(at.x, this.group.position.y, at.z); g.visible = false;
    (this.group.parent ?? this.group).add(g);
    this.bowl = { g, wait, age: 0 };
  }
  private dropBowl(): void {
    if (!this.bowl) return;
    const g = this.bowl.g; g.removeFromParent();
    g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; m?.dispose(); });
    this.bowl = null;
  }
  /** Bowl timing: it appears, empties as the pet eats, stays a moment, then shrinks away. */
  private tend(dt: number): void {
    const b = this.bowl;
    if (!b) return;
    if (b.wait > 0) { if ((b.wait -= dt) <= 0) { b.g.visible = true; this.eat(); } return; }
    b.age += dt;
    const eaten = Math.min(1, b.age / EAT_TIME), left = Math.ceil((1 - eaten) * KIBBLE);
    let i = 0; for (const o of b.g.children) if (o.name === 'kibble') o.visible = i++ < left;
    b.g.children[1].scale.y = 1 - eaten * 0.8;
    const out = b.age - EAT_TIME - BOWL_STAYS;
    if (out > 0) { if (reduced() || out >= BOWL_GOES) return this.dropBowl(); b.g.scale.setScalar(1 - out / BOWL_GOES); }
  }

  update(dt: number, owner: Spot & { y?: number }, yaw: number, pace: number): void {
    const p = this.group.position;
    if (!this.trail.push(owner)) this.place(owner, yaw);
    const gap = this.trail.length(p) - GAP, want = gap > 0.12 ? Math.min(pace * 1.35, gap * 4 + 0.6) : 0;
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * 8));
    const moving = want > 0 && this.speed > 0.15;
    if (moving) {
      const to = this.trail.advance(p, Math.min(gap, this.speed * dt)), dx = to.x - p.x, dz = to.z - p.z;
      if (Math.hypot(dx, dz) > 0.002) this.group.rotation.y += wrap(Math.atan2(dx, dz) - this.group.rotation.y) * (1 - Math.exp(-dt * 10));
      p.set(to.x, owner.y ?? 0, to.z); this.rest = 0;
    } else if (this.bowl && this.bowl.age < EAT_TIME) {
      // Waiting for the bowl or eating from it: face the food, not the owner.
      const w = this.bowl.g.position; this.rest += dt;
      this.group.rotation.y += wrap(Math.atan2(w.x - p.x, w.z - p.z) - this.group.rotation.y) * (1 - Math.exp(-dt * 6));
    } else if ((this.rest += dt) > 0.6) this.group.rotation.y += wrap(Math.atan2(owner.x - p.x, owner.z - p.z) + (this.cat ? 0.7 : 0.25) - this.group.rotation.y) * (1 - Math.exp(-dt * 3));
    this.appetite.tick(dt); this.mood = fade(this.mood, dt); this.tend(dt);
    if (moving) this.eating = 0; // it follows its owner, the meal is over
    else if (this.eating > 0 && (this.eating -= dt) <= 0) { this.eating = 0; this.joy = 3; }
    this.joy = Math.max(0, this.joy - dt);
    this.dip += ((this.eating > 0 ? 1 : 0) - this.dip) * (1 - Math.exp(-dt * 8));
    this.sat += ((!moving && this.rest > 1.2 && !this.joy && !this.eating ? 1 : 0) - this.sat) * (1 - Math.exp(-dt * 6));
    this.pose(dt, moving);
    const tint = p.y < 0.1 && p.z > 5.1 ? personOutside : personMaterial;
    this.mesh.material = tint;
    for (const m of this.fur) m.color.copy(tint.color);
    if (this.shells.length) { const d2 = p.distanceToSquared(furEye); this.shells.forEach((sm, i) => { sm.visible = shellShown(i, d2); }); }
  }
  private pose(dt: number, moving: boolean): void {
    this.t += dt * (moving ? Math.max(1, this.speed) : 1);
    const b = this.bones, t = this.t, s = this.sat, k = 1 - Math.exp(-dt * 14), turn = (bone: string, x: number, y = 0, z = 0) => { const r = b[bone].rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
    const step = moving ? Math.sin(t * 6.5) * Math.min(0.65, 0.25 + this.speed * 0.16) : 0, tip = this.cat ? 0.62 : 0.55, hop = this.joy ? Math.abs(Math.sin(t * 9)) * 0.05 : moving ? Math.abs(Math.sin(t * 6.5)) * 0.012 : 0;
    const dip = this.dip;
    turn('body', -tip * s + dip * 0.12); turn('leg0', step - s * (1.5 - tip)); turn('leg1', -step - s * (1.5 - tip)); turn('leg2', -step); turn('leg3', step);
    // Eating: the head goes down to the food and nods now and then.
    turn('head', tip * s * 0.9 + dip * (0.95 + Math.sin(t * 9) * 0.1) + Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.5) * 0.25 * s, this.joy ? Math.sin(t * 5) * 0.15 : 0);
    turn('tail', s * (this.cat ? 0.9 : 0.3), Math.sin(t * (this.cat ? 1.6 : 11)) * ((this.cat ? 0.35 : this.joy || s > 0.5 ? 0.5 : 0.25) + this.mood * 0.25));
    b.body.position.y = this.height + hop;
  }
  dispose(): void { this.dropBowl(); this.group.removeFromParent(); this.mesh.geometry.dispose(); this.furGeo?.dispose(); for (const m of this.fur) m.dispose(); this.skeleton.dispose(); }
}
