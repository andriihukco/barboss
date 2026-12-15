import * as THREE from 'three';
import type { Beverage } from '../game/content';
import { FLOOR_HEIGHT, type InteriorFloor } from '../game/interior';
import { podiumY, type Seat } from '../game/layout';
import type { NavGrid, Point } from '../game/logic';
import type { StairPoint } from '../game/interior';
import { Animator, type Pose } from '../models/Animator';
import { HELD, Hands, type GlassGrip, type Grip } from '../models/gesture';
import type { Appearance } from '../models/look';
import type { Pack } from '../models/pack';
import { nearestHand, reach, tread, type Side } from '../models/reach';
import { Person, personMaterial, personOutside } from '../models/Person';
import { GLASS_SCALE, glassMesh, glassSize, gripAt, offSaucer, vesselTilt, vesselShape } from './glass';
import { PHONE, SNOW, micMesh, phoneMesh, smokable, snowball } from './props';
import type { Smokable } from '../game/smoking';
import { levelOf, type Gear } from '../game/upgrades';
import type { HandShape } from '../models/hands';
import type { PianoKeys } from './pianokeys';
import { Pet } from './Pet';
import { isSmoking } from './smoke';
import type { WeaponId } from '../game/raid/rules';
import { VEHICLES, type Vehicle } from './vehicles';
import { blob, caption, nameTag, voiceBubble, type Av } from './textures';
import { calm, emoteMaterial } from './emotes';
/** Metres a second on the stairs: slower than a walk across a room. */
const STAIR_PACE = 1.25;

const pickGeo = new THREE.CylinderGeometry(0.34, 0.34, 1.75, 6).translate(0, 0.87, 0), pickMat = new THREE.MeshBasicMaterial({ visible: false });
const blobGeo = new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2);
let waves: THREE.SpriteMaterial[] | null = null;
let blobMat: THREE.MeshBasicMaterial | null = null;
const limb = new THREE.Vector3(), lean = new THREE.Euler(), flat = new THREE.Quaternion(), shin = new THREE.Quaternion();
/** Faster than this, people run. */
const RUNS = 2.7;
/** Nobody turns on the spot: corners of a way are cut a little. */
function round(from: Point, path: Point[], nav: NavGrid): Point[] {
  const out: Point[] = [];
  path.forEach((p, i) => {
    const a = i ? path[i - 1] : from, b = path[i + 1];
    if (!b) return void out.push(p);
    for (const o of [a, b]) { const d = Math.hypot(o.x - p.x, o.z - p.z), k = Math.min(0.22, d / 3) / (d || 1); out.push({ x: p.x + (o.x - p.x) * k, z: p.z + (o.z - p.z) * k }); }
  });
  return out.every((p, i) => nav.isLineFree(i ? out[i - 1] : from, p)) ? out : path;
}

/** One person in the bar: body, movement and current activity. */
export class Sim {
  readonly holder = new THREE.Group();
  readonly pick: THREE.Mesh;
  person!: Person;
  animator!: Animator;
  seat: Seat | null = null;
  /** While this is set and active, both hands rest on its keys. */
  keyboard: PianoKeys | null = null;
  floor: InteriorFloor = 'ground';
  yaw = 0;
  /** Metres per second this person wants to go, and goes right now. */
  speed = 1.5; pace = 0;
  pet: Pet | null = null;
  private petDress = '';
  smoking = false;
  /** Waits at the closed door. */
  held = false;
  private hand = new THREE.Vector3(); private side: Side = 'Right'; private grip = 0; private gripLeft = 0;
  private pushing = 0; private bike: THREE.Object3D | null = null; private on: Vehicle = VEHICLES.bicycle; private pedals = 0;
  private petAt: THREE.Vector3 | null = null;
  private path: Point[] = [];
  private arrive: (() => void) | null = null;
  private timer = 0;
  private done: (() => void) | null = null;
  private prop: THREE.Object3D | null = null;
  /** The microphone in the singing fist: it is there while the pose is `sing` and the right hand is free. */
  private micProp: THREE.Object3D | null = null;
  private micCheck(): void {
    const want = this.animator.pose === 'sing' && !this.holding && !this.handItem && !this.weapon;
    if (want && !this.micProp) {
      // Upright in the fist along the thumb (+z in the hand bone's frame), the grille out past the thumb, towards the mouth.
      const f = 1 / this.person.fit, m = micMesh(); m.scale.setScalar(f); m.position.set(-0.045 * f, -0.03 * f, 0);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));
      this.micProp = m; this.person.bones.RightHand.add(m);
    } else if (!want && this.micProp) { this.micProp.removeFromParent(); this.micProp = null; }
  }
  private glassProp: THREE.Object3D | null = null;
  private glassInfo: GlassGrip | null = null;
  /** Hands placed on purpose: a glass to the lips, a phone before the eyes. */
  private hands = new Hands();
  private gripInfo: Grip = null;
  private tag: THREE.Sprite | null = null;
  private tagText = '';
  private bubble: THREE.Sprite | null = null;
  private said: { sprite: THREE.Sprite; text: string; until: number } | null = null;
  private skipped = 0;
  /** The picture of the feeling shown above the head, and how far it has popped in (0 to 1). */
  private icon: THREE.Sprite | null = null; private iconK = 0; private iconT = 0;

  constructor(private pack: Pack, look: Appearance, readonly id: string) {
    blobMat ??= new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false });
    const b = new THREE.Mesh(blobGeo, blobMat); b.position.y = 0.035; b.renderOrder = 1;
    this.pick = new THREE.Mesh(pickGeo, pickMat); this.pick.userData.sim = id;
    this.holder.add(b, this.pick);
    // The glow of a lit screen on the face. It exists from the start, dark, so switching it on never recompiles the scene's shaders.
    if (id === 'me') { this.glow = new THREE.PointLight('#a8d4ff', 0, 2.4, 1.6); this.holder.add(this.glow); }
    this.setAppearance(look);
  }
  /** Light of the phone screen on the hero's face; fades in and out. */
  glow: THREE.PointLight | null = null;
  get appearance() { return this.person.look; }
  get pos() { return this.holder.position; }
  get moving() { return this.path.length > 0; }
  get dest(): Point | null { return this.path.at(-1) ?? null; }
  get busy() { return this.moving || this.timer > 0 || !!this.stairs || !!this.stair; }
  /** Walking the stairs: a way of points that each have their own height, and what to do at its end. */
  private stairs: { way: StairPoint[]; done: () => void } | null = null;
  get climbing(): boolean { return !!this.stairs || this.railed; }
  /** Set while the hero is steered along a coil of stairs by the engine. */
  railed = false;
  /** Walks up or down the stairs step by step; `done` runs on the last point. */
  climb(way: StairPoint[], done: () => void): void { this.path = []; this.arrive = null; this.stairs = { way: [...way], done }; }
  /** Stops a walk on the stairs where it is, without running its end. */
  unclimb(): void { this.stairs = null; this.stair = null; }
  /** Another player on the stairs: the spot last heard of, walked towards. */
  stair: StairPoint | null = null;
  onSteps(at: StairPoint | null): void { this.path = []; this.arrive = null; this.stairs = null; this.stair = at; }

  setAppearance(a: Appearance): void {
    const old = this.animator;
    this.person?.dispose(); this.prop = null; this.micProp = null;
    this.person = new Person(this.pack, a);
    this.hands = new Hands();
    this.animator = new Animator(this.pack, this.person);
    if (old) { this.animator.pose = old.pose; this.animator.seated = old.seated; }
    this.glassProp = null;
    if (this.holding) this.hold(this.holding);
    if (this.glass) this.holdGlass(this.glass);
    this.holder.add(this.person.group);
    const wear = { hat: a.petHat, scarf: a.petScarf, coat: a.petCoat }, dressed = `${a.pet}|${wear.hat}|${wear.scarf}|${wear.coat}`;
    if (this.petDress !== dressed) { this.petDress = dressed; this.pet?.dispose(); this.pet = a.pet ? new Pet(this.pack, a.pet, this.id, wear) : null; }
  }
  place(p: Point, yaw = this.yaw): void { this.pos.set(p.x, FLOOR_HEIGHT[this.floor], p.z); this.yaw = yaw; this.holder.rotation.y = yaw; }
  setFloor(floor: InteriorFloor): void { this.floor = floor; this.pos.y = FLOOR_HEIGHT[floor]; }

  walk(nav: NavGrid, to: Point, then?: () => void): void {
    this.stop();
    this.path = nav.path(this.pos, to);
    // The first point is the cell you already stand in.
    if (this.path.length > 1) this.path.shift();
    this.path = round(this.pos, this.path, nav);
    this.arrive = then ?? null;
    if (!this.path.length) { this.arrive = null; then?.(); }
  }
  /** Walks straight through the points whatever the grid says: into a mirror's glass and out of it. */
  stroll(to: Point[], then?: () => void): void { this.stop(); this.path = to.map((p) => ({ x: p.x, z: p.z })); this.arrive = then ?? null; }
  /** Stretches a hand to a point for a moment. */
  reach(to: THREE.Vector3, seconds: number): void {
    this.hand.copy(to);
    if (this.grip < 0.05) this.side = nearestHand(this.person, to);
    this.gripLeft = seconds;
  }
  /** Crouches and strokes something low, such as a pet, for a while; the hand moves back and forth over it. */
  stroke(to: THREE.Vector3, seconds: number, done?: () => void): void { this.petAt = to.clone(); this.act('stroke', seconds, () => { this.petAt = null; done?.(); }); }
  /** Is this person on the way to the other side of the line z? */
  /** Is on the way across the wall that runs in direction `axis` at coordinate `at` (an `x` wall is at some z, a `z` wall at some x)? */
  crosses(axis: 'x' | 'z', at: number): boolean {
    const to = this.dest, now = axis === 'x' ? this.pos.z : this.pos.x;
    if (to) return (axis === 'x' ? to.z : to.x) > at !== now > at;
    return this.pushing > 0 && (axis === 'x' ? Math.cos(this.yaw) * Math.sign(at - this.pos.z) : Math.sin(this.yaw) * Math.sign(at - this.pos.x)) > 0.4;
  }
  headsAcross(z: number): boolean { const to = this.dest; return to ? to.z > z !== this.pos.z > z : this.pushing > 0 && Math.cos(this.yaw) * Math.sign(z - this.pos.z) > 0.4; }
  /** Keyboard step in a direction; slides along walls. */
  step(nav: NavGrid, dx: number, dz: number, dist: number): void {
    if (this.path.length || this.timer > 0 || this.seat) this.stop();
    this.yaw = Math.atan2(dx, dz); this.pushing = 0.2;
    if (this.held) { this.animator.pose = 'idle'; return; }
    const x = this.pos.x + dx * dist, z = this.pos.z + dz * dist, free = nav.isFree(this.pos.x, this.pos.z);
    if (!free) { const n = nav.path(this.pos, this.pos)[0]; if (n) { this.pos.x += (n.x - this.pos.x) * 0.2; this.pos.z += (n.z - this.pos.z) * 0.2; } }
    else if (nav.isLineFree(this.pos, { x, z })) { this.pos.x = x; this.pos.z = z; }
    else if (nav.isLineFree(this.pos, { x, z: this.pos.z })) this.pos.x = x;
    else if (nav.isLineFree(this.pos, { x: this.pos.x, z })) this.pos.z = z;
    this.animator.pose = this.pace > RUNS ? 'run' : 'walk';
  }
  stop(): void {
    this.path = []; this.arrive = null; this.timer = 0; this.done = null; this.smoking = false; this.petAt = null;
    this.seat = null; this.animator.seated = false; this.animator.pose = 'idle'; this.hold(null);
  }
  /** Sits on a bicycle, or gets off; called on every frame. */
  ride(bike: THREE.Object3D | null, v: Vehicle = VEHICLES.bicycle): void {
    if (bike === this.bike) return;
    this.bike = bike; this.on = v;
    if (!bike) { this.animator.seated = !!this.seat; this.person.group.position.y = 0; this.person.group.rotation.y = 0; }
  }
  private cycle(dt: number): void {
    const bike = this.bike!, b = this.person.bones, v = this.on; this.pedals += this.pace * dt * 1.7;
    if (v.seat === null) return this.stand(bike, v);
    this.person.group.position.y = -(v.drop ?? 0);
    b.Spine.quaternion.setFromEuler(lean.set(v.lean, 0, 0)); b.Spine1.quaternion.copy(b.Spine.quaternion); b.Head.quaternion.setFromEuler(lean.set(-v.lean - 0.15, 0, 0));
    bike.updateWorldMatrix(true, false); this.holder.updateWorldMatrix(false, true);
    for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
      reach(this.person, side, bike.localToWorld(limb.set(v.grip![0] * s, v.grip![1], v.grip![2])), 1);
      const a = this.pedals + (s > 0 ? 0 : Math.PI), c = v.crank;
      tread(this.person, side, bike.localToWorld(c ? limb.set(c[0] * s, c[1] + Math.cos(a) * c[3], c[2] + Math.sin(a) * c[3]) : limb.set(v.foot[0] * s, v.foot[1], v.foot[2])));
    }
  }
  /** Riding on one's feet: knees bent, soles flat on the deck; on a board the body is turned aside, the arms keep the balance and the eyes look ahead. */
  private stand(bike: THREE.Object3D, v: Vehicle): void {
    const g = this.person.group, b = this.person.bones, turn = v.turn ?? 0, sway = Math.sin(this.pedals * 0.35) * 0.06;
    g.position.y = v.foot[1] - 0.08 - (v.drop ?? 0); g.rotation.y = turn;
    b.Spine.quaternion.setFromEuler(lean.set(v.lean, -turn * 0.2, 0)); b.Spine1.quaternion.copy(b.Spine.quaternion); b.Head.quaternion.setFromEuler(lean.set(-v.lean, -turn * 0.55, 0));
    if (!v.grip) for (const [side, s] of [['Left', -1], ['Right', 1]] as const) { b[`${side}Arm`].quaternion.setFromEuler(lean.set(0, 0, s * (0.62 + s * sway))); b[`${side}ForeArm`].quaternion.setFromEuler(lean.set(0, s * 0.35, 0)); }
    bike.updateWorldMatrix(true, false); this.holder.updateWorldMatrix(false, true); g.getWorldQuaternion(flat);
    for (const [side, s, i] of [['Left', 1, 0], ['Right', -1, 1]] as const) {
      if (v.grip) reach(this.person, side, bike.localToWorld(limb.set(v.grip[0] * s, v.grip[1], v.grip[2])), 1);
      const f = v.feet?.[i]; tread(this.person, side, bike.localToWorld(f ? limb.set(f[0], f[1], f[2]) : limb.set(v.foot[0] * s, v.foot[1], v.foot[2])));
      const foot = b[`${side}Foot`]; foot.quaternion.copy(foot.parent!.getWorldQuaternion(shin).invert().multiply(flat));
    }
  }
  sit(seat: Seat): void { this.seat = seat; this.animator.seated = true; this.animator.pose = 'idle'; this.yaw = seat.yaw; }
  /** Holds the current act where it is for `dt` more seconds: a drag kept at the lips while its button is held. */
  extend(dt: number): void { if (this.timer > 0) { this.timer += dt; this.animator.hold(dt); } }
  act(pose: Pose, seconds: number, done?: () => void): void { this.animator.pose = pose; this.timer = seconds; this.done = done ?? null; this.smoking = isSmoking(pose); }

  /** The hero's own upgrades, told by the app. Others' come with their look, filled in by the server. */
  ownGear: Gear | null = null;
  get gear(): Gear { return this.ownGear ?? this.appearance.gear ?? {}; }
  /** What is in the right hand now. */
  holding: Smokable | 'snow' | 'phone' | null = null;
  /** The glass in the left hand, so the right one stays free to smoke. */
  glass: Beverage | null = null;
  /** Puts a thing in the right hand; a glass goes to the left one. Null empties the right hand only. */
  hold(what: Beverage | Smokable | 'snow' | 'phone' | null): void {
    if (what && typeof what === 'object') { this.holdGlass(what); return; }
    this.prop?.removeFromParent(); this.prop = null; this.holding = what; this.gripInfo = null;
    if (!what) return;
    // Everything is placed in the hand bone's own frame (fingers along -x, palm towards -y, thumb towards +z), in metres divided by the body's scale.
    const f = 1 / this.person.fit;
 if (what === 'cig' || what === 'stick' || what === 'vape') {
      // Through the fingers from the palm side, the filter (or the mouthpiece) out in front of the palm.
      this.prop = smokable(what, levelOf(this.gear, what === 'stick' ? 'heater' : 'vape')); this.prop.position.set(-HELD.cig.along * f, -HELD.cig.palm * f, HELD.cig.across * f); this.prop.rotation.set(-Math.PI / 2, 0, 0); this.gripInfo = { kind: 'cig' };
    } else if (what === 'snow') { this.prop = snowball(); this.prop.position.set(-HELD.snow.along * f, -(HELD.snow.palm * f + SNOW.r), 0); this.gripInfo = { kind: 'snow' }; }
    else if (what === 'phone') {
      // Upright in the palm, its top towards the thumb, the screen away from the palm; the fingers curl round its far edge.
      this.prop = phoneMesh(); this.prop.position.set(-HELD.phone.along * f, -(HELD.phone.palm + PHONE.thick / 2) * f, 0);
      this.prop.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0))); this.gripInfo = { kind: 'phone' };
    }
    if (this.prop) this.person.bones.RightHand.add(this.prop);
  }
  /** Something small in the right hand, upright in the fingers (a lighter: its flame up). The hand bone's own frame: fingers along -x, palm towards -y, thumb towards +z. */
  private handItem: THREE.Object3D | null = null;
  holdItem(item: THREE.Object3D | null): void {
    this.handItem?.removeFromParent(); this.handItem = item;
    if (!item) { if (!this.prop) this.gripInfo = null; return; }
    // Held like a small phone: upright in the palm, the fingers curled round it, its flame or top out past the thumb. In the hand bone's frame
    // the item's up is the thumb side (+z), its front faces away from the palm (+y).
    const f = 1 / this.person.fit;
    item.scale.setScalar(1.15 * f); item.position.set(-0.07 * f, -0.034 * f, 0.03 * f);
    item.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
    this.person.bones.RightHand.add(item); this.gripInfo = { kind: 'phone' };
  }
  /** A raid weapon in the hands (third person): the grip of a fist on its handle, the barrel along the arm; null puts it away. */
  weapon: WeaponId | null = null;
  private gun: THREE.Object3D | null = null;
  private kickT = 1;
  /** A shot: the weapon kicks back for a moment. */
  kick(): void { this.kickT = 0; }
  holdWeapon(w: WeaponId | null): void {
    if (w === this.weapon && (this.gun || !w)) return;
    this.gun?.removeFromParent(); this.gun = null; this.weapon = w;
    if (!w) return;
    // Loaded on first use: the weapon models belong to the raid, not to the first screen.
    void import('./raidmodels').then(async ({ model }) => {
      const m = await model(w, w === 'pistol' ? 0.2 : 0.7);
      if (!m || this.weapon !== w) return;
      // The model's muzzle faces +z with its middle at the origin; in the hand bone's frame (fingers -x, palm -y, thumb +z) the barrel runs along -x,
      // the top of the weapon along the thumb. Its handle (below and behind the middle) goes into the palm.
      m.root.rotation.y = Math.PI;
      const g = new THREE.Group(); g.add(m.root);
      const box = new THREE.Box3().setFromObject(m.root); m.root.position.y -= box.getCenter(new THREE.Vector3()).y;
      const f = 1 / this.person.fit;
      g.scale.setScalar(f);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
      const grip = w === 'pistol' ? new THREE.Vector3(0.025, -0.04, 0.07) : new THREE.Vector3(0.01, -0.05, 0.1), palm = new THREE.Vector3(-0.05, -0.03, 0);
      g.position.copy(palm).sub(grip.applyQuaternion(g.quaternion)).multiplyScalar(1);
      g.position.multiplyScalar(f);
      this.gun = g; this.gunHome = g.position.clone(); this.person.bones.RightHand.add(g);
    });
  }
  private gunHome = new THREE.Vector3();
  /** The glass in the left hand: upright along the thumb, the palm against its side, the fingers round it (the hand shapes itself to it: hands.ts). */
  holdGlass(what: Beverage | null): void {
    this.glassProp?.removeFromParent(); this.glassProp = null; this.glass = what; this.glassInfo = null;
    if (!what) return;
    // The left hand bone's frame is the right one's mirrored: fingers along +x, palm towards -y, thumb towards +z.
    const f = 1 / this.person.fit, { at, wall } = gripAt(what), { h, y } = glassSize(what), k = GLASS_SCALE;
    this.glassProp = offSaucer(glassMesh(what));
    this.glassProp.scale.setScalar(k * f);
    this.glassProp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
    this.glassProp.position.set(HELD.glass.along * f, -(HELD.glass.palm + wall * k) * f, -at * k * f);
    this.glassInfo = { kind: 'glass', r: wall * k, top: (y + h / 2 - at) * k, tilt: vesselTilt(what.glass) };
    this.person.bones.LeftHand.add(this.glassProp);
  }
  /** Both hands empty. */
  letGo(): void { this.hold(null); this.holdGlass(null); }
  /** Shows who this is above the head; only real players have it. */
  label(talks: boolean, av?: Av): void {
    const a = this.appearance, text = `${talks} ${av?.mic} ${av?.ear} ${a.aura ?? 0} ${a.admin ? 'A' : ''}${a.vip ? 'V' : ''} ${a.name}`;
    if (text === this.tagText) return;
    this.hush(); this.tagText = text;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTag(a.name, a.aura ?? 0, talks, !!a.admin, av, !!a.vip), transparent: true, depthWrite: false, fog: false }));
    s.scale.set(1.2, 0.225, 1); s.renderOrder = 10;
    this.holder.add(s); this.tag = s;
  }
  /** A moving sound wave above the head of whoever speaks; called on every frame. */
  speak(on: boolean): void {
    if (!on) { if (this.bubble) this.bubble.visible = false; return; }
    waves ??= [0, 1, 2].map((i) => new THREE.SpriteMaterial({ map: voiceBubble(i), transparent: true, depthWrite: false, fog: false }));
    if (!this.bubble) { this.bubble = new THREE.Sprite(waves[0]); this.bubble.scale.setScalar(0.2); this.bubble.renderOrder = 11; this.holder.add(this.bubble); }
    this.bubble.visible = true; this.bubble.material = waves[Math.floor(performance.now() / 140) % waves.length];
    this.bubble.position.y = (this.seat ? this.seat.h + 1.05 : this.person.height) + (this.tag ? 0.5 : 0.26);
  }
  /** What this person just said aloud, shown under the name tag for a few seconds. */
  say(text: string, final = true): void {
    // Words still being recognised: only the latest ones fit, and they stay a little longer than a pause between two of them.
    if (text.length > 64) text = `…${text.slice(-60)}`;
    if (this.said?.text === text) { this.said.until = performance.now() + (final ? 2500 : 1800); return; }
    this.unsay();
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: caption(text), transparent: true, depthWrite: false, fog: false }));
    sprite.scale.set(1.3, 0.325, 1); sprite.renderOrder = 12; this.holder.add(sprite);
    this.said = { sprite, text, until: performance.now() + (final ? 2500 + text.length * 40 : 1800) };
  }
  private unsay(): void { if (!this.said) return; this.said.sprite.material.map?.dispose(); this.said.sprite.material.dispose(); this.said.sprite.removeFromParent(); this.said = null; }
  private hush(): void { if (this.tag) { this.tag.material.map?.dispose(); this.tag.material.dispose(); this.tag.removeFromParent(); this.tag = null; } }

  /** People far from the camera move their limbs less often. */
  update(dt: number, far = 0): void {
    if (this.said) { if (performance.now() > this.said.until) this.unsay(); else this.said.sprite.position.y = (this.seat ? this.seat.h + 1.05 : this.person.height) + (this.tag ? 0.03 : 0.3); }
    this.pushing -= dt; this.micCheck();
    if (this.glow) { const on = this.holding === 'phone' ? 1.4 : 0; this.glow.intensity += (on - this.glow.intensity) * Math.min(1, dt * 8); this.glow.position.set(0, this.person.height - 0.12, 0.38); }
    if (this.stair) {
      const s = this.stair, dx = s.x - this.pos.x, dy = s.y - this.pos.y, dz = s.z - this.pos.z, d = Math.hypot(dx, dy, dz);
      const step = Math.min(d, Math.max(STAIR_PACE, d * 3) * dt);
      if (Math.hypot(dx, dz) > 0.05) this.yaw = Math.atan2(dx, dz);
      if (d > 1e-3) { this.pos.x += (dx / d) * step; this.pos.y += (dy / d) * step; this.pos.z += (dz / d) * step; }
      this.animator.pose = d > 0.03 ? 'walk' : 'idle';
    } else if (this.stairs) {
      // On the stairs: a steady pace along the steps, the height following the way.
      const way = this.stairs.way;
      this.pace += Math.max(-16 * dt, Math.min(7 * dt, STAIR_PACE - this.pace));
      let step = this.pace * dt;
      while (step > 0 && way.length) {
        const t = way[0], dx = t.x - this.pos.x, dy = t.y - this.pos.y, dz = t.z - this.pos.z, d = Math.hypot(dx, dy, dz);
        if (Math.hypot(dx, dz) > 0.02) this.yaw = Math.atan2(dx, dz);
        if (d <= step) { this.pos.set(t.x, t.y, t.z); way.shift(); step -= d; } else { this.pos.x += (dx / d) * step; this.pos.y += (dy / d) * step; this.pos.z += (dz / d) * step; step = 0; }
      }
      this.animator.pose = 'walk';
      if (!way.length) { this.animator.pose = 'idle'; this.pace = 0; const f = this.stairs.done; this.stairs = null; f(); }
    } else if (this.railed) {
      // On a coil of stairs the engine puts the hero on the way and sets the pose.
    } else if (this.path.length && this.held) { this.animator.pose = 'idle'; this.pace = 0; }
    else if (this.path.length) {
      // Pick up speed, and slow down before the end of the way.
      let left = 0, at: Point = this.pos;
      for (const p of this.path) { left += Math.hypot(p.x - at.x, p.z - at.z); at = p; if (left > 2) break; }
      const want = Math.min(this.speed, 0.8 + left * 3.5);
      this.pace += Math.max(-16 * dt, Math.min(7 * dt, want - this.pace));
      let step = this.pace * dt;
      while (step > 0 && this.path.length) {
        const t = this.path[0], dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.02) this.yaw = Math.atan2(dx, dz);
        if (d <= step) { this.pos.set(t.x, FLOOR_HEIGHT[this.floor], t.z); this.path.shift(); step -= d; } else { this.pos.x += (dx / d) * step; this.pos.z += (dz / d) * step; step = 0; }
      }
      this.animator.pose = this.pace > RUNS ? 'run' : 'walk';
      if (!this.path.length) { this.animator.pose = 'idle'; const f = this.arrive; this.arrive = null; f?.(); }
    } else if (this.timer > 0 && (this.timer -= dt) <= 0) { this.animator.pose = 'idle'; this.smoking = false; const f = this.done; this.done = null; this.letGo(); f?.(); }
    if (!this.seat && !this.stairs && !this.stair && !this.railed && this.pos.z < 5) { const to = FLOOR_HEIGHT[this.floor] + (this.floor === 'ground' ? podiumY(this.pos.x, this.pos.z) : 0); if (this.pos.y !== to) this.pos.y += Math.abs(to - this.pos.y) < 0.004 ? to - this.pos.y : (to - this.pos.y) * (1 - Math.exp(-dt * 16)); }
    if (this.seat) { const k = 1 - Math.exp(-dt * 9); this.pos.x += (this.seat.x - this.pos.x) * k; this.pos.z += (this.seat.z - this.pos.z) * k; }
    const diff = Math.atan2(Math.sin(this.yaw - this.holder.rotation.y), Math.cos(this.yaw - this.holder.rotation.y));
    this.holder.rotation.y += diff * (1 - Math.exp(-dt * 12));
    this.skipped += dt; if (this.bike) { this.animator.seated = this.on.seat !== null; if (this.on.seat === null && (this.animator.pose === 'walk' || this.animator.pose === 'run')) this.animator.pose = 'idle'; }
    // People far away move their limbs less often (30 and 12 times a second): often enough to stay smooth at that size, and cheaper.
    if (far < 9 || this.skipped > (far > 18 ? 0.08 : 0.033)) {
      const step = this.skipped;
      this.animator.update(step, this.bike ? this.on.seat ?? undefined : this.seat?.h, this.pace / (this.pace > RUNS ? 3 : 1.45)); this.skipped = 0;
      this.hands.update(this.person, step, this.animator.pose, this.animator.time, this.animator.began, this.animator.seated, this.bike ? null : this.gripInfo, this.bike ? null : this.glassInfo);
      if (this.gun && this.kickT < 1) { this.kickT = Math.min(1, this.kickT + step / 0.18); const k = Math.sin(this.kickT * Math.PI); this.gun.position.set(this.gunHome.x + k * 0.03 / this.person.fit, this.gunHome.y, this.gunHome.z - k * 0.01 / this.person.fit); }
      const [r, l] = this.shapes();
      this.person.hands.set('Right', r); this.person.hands.set('Left', l); this.person.hands.update(step);
      if (this.petAt && this.animator.pose === 'stroke') {
        const w = Math.sin(this.animator.time * 5) * 0.13;
        this.reach(limb.set(this.petAt.x + Math.cos(this.yaw) * w, this.petAt.y, this.petAt.z - Math.sin(this.yaw) * w), 0.25);
      }
    }
    if (this.bike) this.cycle(dt);
    this.grip += ((this.gripLeft > 0 ? 1 : 0) - this.grip) * (1 - Math.exp(-dt * 12)); this.gripLeft -= dt;
    if (this.grip > 0.02) reach(this.person, this.side, this.hand, this.grip);
    if (this.keyboard?.active && this.seat) for (const s of ['Left', 'Right'] as const) reach(this.person, s, this.keyboard.hand[s], 1);
    this.person.mesh.material = this.floor === 'ground' && this.pos.z > 5.1 ? personOutside : personMaterial;
    if (this.pet && this.holder.parent) {
      if (!this.pet.group.parent) { this.holder.parent.add(this.pet.group); this.pet.place(this.pos, this.yaw); }
      this.pet.group.visible = this.holder.visible; this.pet.update(dt, this.pos, this.yaw, Math.max(1.4, this.pace));
    }
    if (this.tag) this.tag.position.y = (this.seat ? this.seat.h + 1.05 : this.person.height) + 0.3;
    this.emote(dt);
  }
  /** What each hand's fingers do now: round what it holds, or the shape of the gesture. */
  private shapes(): [HandShape, HandShape] {
    const pose = this.animator.pose, h = this.holding, glass = !!this.glass;
    let r: HandShape = h === 'cig' || h === 'stick' || h === 'vape' ? 'cig' : h === 'phone' || (!h && this.handItem) ? 'phone' : h === 'snow' ? 'ball' : 'relaxed', l: HandShape = this.glass ? vesselShape(this.glass.glass) as HandShape : 'relaxed';
    if (this.weapon && pose === 'aim') { return ['fist', glass ? l : this.weapon === 'shotgun' ? 'cup' : 'fist']; }
    const free = !h && !this.handItem;
    const both = (s: HandShape) => { if (free) r = s; if (!glass) l = s; };
    if (this.bike) both('fist');
    else if (this.keyboard?.active && this.seat) both('cup');
    else if (pose === 'wave') { if (free) r = 'open'; }
    else if (pose === 'shrug') both('open');
    else if (pose === 'clap') both('flat');
    else if (pose === 'cheer' || pose === 'mix') both('fist');
    else if (pose === 'scoop') both('cup');
    else if (pose === 'phone' && h === 'phone') l = 'cup';
    else if (pose === 'light' && !glass) l = 'fist';
    else if (pose === 'sing') { if (free) r = 'fist'; if (!glass) l = 'open'; }
    else if (pose === 'talk' && free) r = 'point';
    else if (pose === 'throw' && free) r = 'open';
    else if (pose === 'think' || pose === 'facepalm' || pose === 'salute') { const s: HandShape = pose === 'think' ? 'fist' : 'flat'; if (!free) { if (!glass) l = s; } else r = s; }
    // A hand stretched out to something: open over a pet, closed round a handle.
    if (this.grip > 0.3) { const s: HandShape = pose === 'stroke' ? 'open' : 'fist'; if (this.side === 'Left') { if (!glass) l = s; } else if (free) r = s; }
    return [r, l];
  }
  /** A gesture from the wheel pops a small picture up above the head (and the name tag) for as long as it lasts. */
  private emote(dt: number): void {
    const mat = emoteMaterial(this.animator.pose);
    if (mat && !this.icon) { this.icon = new THREE.Sprite(mat); this.icon.renderOrder = 12; this.holder.add(this.icon); }
    if (!this.icon) return;
    if (mat && this.icon.material !== mat) { this.icon.material = mat; this.iconT = 0; }
    const still = calm();
    this.iconK = still ? (mat ? 1 : 0) : Math.max(0, Math.min(1, this.iconK + (mat ? dt / 0.18 : -dt / 0.15)));
    this.iconT += dt;
    const k = this.iconK, pop = still ? 1 : k < 1 ? 1.12 * Math.sin(k * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1;
    this.icon.visible = k > 0.02;
    this.icon.scale.setScalar(0.34 * pop);
    this.icon.position.y = (this.seat ? this.seat.h + 1.05 : this.person.height) + (this.tag ? 0.55 : 0.3) + (still ? 0 : Math.sin(this.iconT * 2.4) * 0.02);
  }
  dispose(): void { this.pet?.dispose(); this.unsay(); this.hush(); this.person.dispose(); this.holder.removeFromParent(); }
}
