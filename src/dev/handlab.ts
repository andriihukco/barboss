/**
 * Hand lab, for development only (not part of the build): the player's own hands in first person, as the camera sees them, with any
 * smokable, lighter and glass, frozen at any moment of a pose. Open /handlab.html on the dev server; drive it through `window.lab`:
 * lab.set({ kind: 'cig', lighter: 'matches', glass: 'rocks', pose: 'light', t: 1.2 }).
 */
import * as THREE from 'three';
import { COCKTAILS } from '../game/content';
import type { Lighter, Smokable } from '../game/smoking';
import type { Pose } from '../models/Animator';
import { DEFAULT_APPEARANCE } from '../models/look';
import type { CigState, Stage } from '../scene/cigarette';
import { DrinkerHand } from '../scene/drinkHand';
import { SmokerHand, VIEW } from '../scene/hand';
import { lightSeconds } from '../game/smoking';
import { HeldHand } from '../scene/heldHand';
import { BareHands, type Stance } from '../scene/bareHands';
import { WeaponHand } from '../scene/weaponHand';
import { BombHand } from '../scene/bombHand';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#47536b');
scene.add(new THREE.HemisphereLight('#ffffff', '#555566', 2.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(2, 4, 3); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: '#7d8494' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const camera = new THREE.PerspectiveCamera(54, 1, 0.08, 60); camera.position.set(0, 1.6, 0);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

let smoker: SmokerHand | null = null, drinker: DrinkerHand | null = null, held: HeldHand | null = null, bare: BareHands | null = null, gun: WeaponHand | null = null, bomb: BombHand | null = null;
interface Opts { kind?: Smokable | null; lighter?: Lighter; bare?: Stance; reach?: boolean; weapon?: 'pistol' | 'shotgun'; fire?: boolean; bomb?: boolean; reloading?: boolean; held?: 'phone' | Lighter | null; up?: boolean; glass?: 'rocks' | 'highball' | 'coupe' | null; pose?: Pose; t?: number; skin?: string; stage?: Stage; drawing?: boolean }
const lab = {
  view: VIEW, last: {} as Opts, three: THREE,
  render(): void { renderer.render(scene, camera); },
  again(): void { this.set(this.last); },
  set(o: Opts = {}): void {
    this.last = o;
    smoker?.dispose(); drinker?.dispose(); held?.dispose(); bare?.dispose(); gun?.dispose(); bomb?.dispose(); smoker = drinker = held = bare = gun = bomb = null;
    const look = { ...DEFAULT_APPEARANCE, skin: o.skin ?? '#eab38c' }, pose = o.pose ?? 'cig', t = o.t ?? 1, kind = o.kind === undefined ? 'cig' : o.kind;
    if (kind) { smoker = new SmokerHand(look, kind, o.lighter ?? 'matches'); scene.add(smoker.group); }
    if (o.bare) { bare = new BareHands(look); scene.add(bare.group); if (o.reach) bare.reach(); for (let s = 0; s < (o.t ?? 1) * 60; s++) bare.update(1 / 60, camera, true, o.bare); }
    if (o.weapon) { gun = new WeaponHand(look, o.weapon); scene.add(gun.group); if (o.fire) gun.fire(); const st = { reloading: !!o.reloading, empty: false, walking: false }; const run = () => { for (let s = 0; s < (o.t ?? 1) * 60; s++) gun!.update(1 / 60, camera, true, st); renderer.render(scene, camera); }; setTimeout(run, 800); }
    if (o.bomb) { bomb = new BombHand(look); scene.add(bomb.group); bomb.throwIt(); setTimeout(() => { for (let s = 0; s < (o.t ?? 0.3) * 60; s++) bomb!.update(1 / 60, camera); renderer.render(scene, camera); }, 800); }
    if (o.held) { held = new HeldHand(look, o.held === 'phone' ? { kind: 'phone' } : { kind: 'lighter', fire: o.held, level: 0 }); scene.add(held.group); for (let s = 0; s < 60; s++) held.update(1 / 60, camera, true, o.up ?? true, false); }
    if (o.glass) { drinker = new DrinkerHand(look, COCKTAILS.find((c) => c.glass === o.glass)!); scene.add(drinker.group); }
    const L = kind ? lightSeconds(kind, o.lighter ?? 'matches') : 1;
    // Run the clock up to `t` in small steps, as the game does.
    for (let s = 0; s <= t; s += 1 / 60) {
      const stage: Stage = pose === 'light' ? 'lighting' : o.stage ?? 'lit', cig: CigState | null = kind ? { kind, lighter: o.lighter ?? 'matches', stage, lit: pose === 'light' ? Math.min(1, s / L) : stage === 'lit' ? 1 : 0, left: 0.8, ash: 0.1, busy: false, aim: false, target: null, drawing: !!o.drawing, held: s, cough: pose === 'cough' } : null;
      smoker?.update(1 / 60, camera, true, pose === 'sip' ? 'cig' : pose, cig, false);
      drinker?.update(1 / 60, camera, true, pose === 'sip' ? 'sip' : 'idle', s, 0.8, false, kind === 'cig' && (stage === 'fire' || stage === 'lighting'));
    }
    (this as unknown as { smoker: unknown }).smoker = smoker; renderer.render(scene, camera);
  },
};
(window as unknown as { lab: typeof lab }).lab = lab;
lab.set({ kind: 'cig', glass: 'rocks' });
