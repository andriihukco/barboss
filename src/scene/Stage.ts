import * as THREE from 'three';
import { BACKROOMS, BAY, DOOR_X, nearEntry, HALF_D, LOOP, MAX_STAGE, PARK_PATCH, PARK_WEST, RIGHT, SING, FAR, STAIR_HALL, WC } from '../game/layout';
import { FLOOR_HEIGHT, coilAxis, floorPlan, roomGridNow, type Flight, type InteriorFloor } from '../game/interior';
import { CELL, DOOR, WALL as WALL_T, Z0 } from '../game/floor-layout';
import { daylight, sunAt } from '../game/time';
import { MAZE_H, MAZE_Y, cellAt, lensWalls } from '../game/maze';
import { THEME } from '../game/theme';
import type { Pack } from '../models/pack';
import { personMaterial, personOutside } from '../models/Person';
import { glowMaterial, solidMaterial, streetMaterial, tintShine } from './build';
import { Room } from './room';
import { Street } from './street';

export type Mode = 'title' | 'edit' | 'play';
export type Shot = 'follow' | 'sing' | 'piano' | 'bus';
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = (k: number, dt: number) => 1 - Math.exp(-dt * k);
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const WALL = HALF_D + 0.1;
/** The top of a door frame indoors (see InteriorWorld). */
const DOOR_TOP = 2.38;

/**
 * How far along `d` from `t` the ray meets a wall block standing from `lo` to `hi` above the floor. `pad` grows the block, so the lens
 * stops short of the wall even when it comes at a slant: a lens closer than its near plane sees through the wallpaper, and the wall blinks.
 * When `t` is inside the grown block (the hero in a doorway, at a jamb) the bare block is used, and the lens stops `pad` short of it.
 */
/** A dome of stars round the lens, out of the fog: deep blue to violet, a few thousand stars, some bright with a glow. */
function starDome(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d')!, sky = g.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, '#0b0820'); sky.addColorStop(0.5, '#1b1150'); sky.addColorStop(1, '#2a0f3f');
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 1024);
  // A faint band of the Milky Way, then the stars.
  for (let i = 0; i < 260; i++) { const x = Math.random() * 2048, y = 512 + Math.sin(x / 330) * 160 + (Math.random() - 0.5) * 140; g.fillStyle = `rgba(${150 + Math.random() * 80},${130 + Math.random() * 60},255,0.05)`; g.beginPath(); g.arc(x, y, 20 + Math.random() * 40, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 2600; i++) {
    const r = Math.random() < 0.04 ? 1.8 + Math.random() * 1.6 : 0.4 + Math.random() * 1.1, x = Math.random() * 2048, y = Math.random() * 1024;
    if (r > 2) { g.fillStyle = 'rgba(255,240,200,0.12)'; g.beginPath(); g.arc(x, y, r * 4, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = `rgba(255,${235 + Math.random() * 20},${200 + Math.random() * 55},${0.5 + Math.random() * 0.5})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -1; m.visible = false; m.frustumCulled = false;
  return m;
}
function wallHit(t: THREE.Vector3, d: THREE.Vector3, wall: { x: number; z: number; w: number; d: number }, floor: number, bottom = 0, top = 2.85, pad = 0): number {
  const grown = pad && Math.abs(t.x - wall.x) < wall.w / 2 + pad && Math.abs(t.z - wall.z) < wall.d / 2 + pad ? 0 : pad;
  let near = 0, far = Infinity;
  for (const [p, v, lo, hi] of [
    [t.x, d.x, wall.x - wall.w / 2 - grown, wall.x + wall.w / 2 + grown],
    [t.z, d.z, wall.z - wall.d / 2 - grown, wall.z + wall.d / 2 + grown],
  ]) {
    if (Math.abs(v) < 1e-5) {
      if (p < lo || p > hi) return Infinity;
      continue;
    }
    const a = (lo - p) / v, b = (hi - p) / v;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  const distance = near >= 0 ? near : far, y = t.y + d.y * distance;
  // Without the grown block the margin is kept along the ray instead.
  return distance >= 0 && y >= floor + bottom - grown && y <= floor + top ? (grown === pad ? distance : Math.max(0, distance - pad)) : Infinity;
}
/** The lens keeps this far from any wall indoors upstairs and downstairs. */
const CLEAR = 0.22;

/** What lights the street: the sun's direction, colour and strength, the sky's top and its haze, and the tint of the walls at this hour. */
export interface StreetLight { sun: THREE.Vector3; sunColor: THREE.Color; sunPower: number; sky: THREE.Color; haze: THREE.Color; walls: THREE.Color; /** The sky itself, to hang over another place. */ dome: THREE.Material }
/** Light follows the real sky over Kyiv. The camera lives where people live: inside the hall or out on the street. */
export class Stage {
  readonly camera = new THREE.PerspectiveCamera(54, 1, 0.08, 140);
  readonly room: Room;
  readonly street: Street;
  private sun = new THREE.DirectionalLight('#fff', 1);
  readonly lamps: THREE.PointLight[] = [];
  private outLamp = new THREE.PointLight('#ffc67a', 0, 11, 1.5);
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private fog = new THREE.Fog('#000', 24, 62);
  private lightIn = 0;
  private shadowAt = new THREE.Vector3();
  private az = 2.6; private el = 0.32; private want = 4.6; private dist = 4.6;
  private target = new THREE.Vector3();
  private idle = 9; private time = 0;
  private off = { x: 0, y: 0 };
  /** The share of the screen height that the bottom sheet covers while the hero is dressed (phones only). The hero is framed in the part left over. */
  sheet = 0.64;
  mode: Mode = 'title';
  shot: Shot = 'follow';
  /** A TV-style push-in on the singer for the song's intro: 1 comes close, 0 is the usual shot. */
  private introZoom = 0; private introNow = 0;
  push(on: boolean): void { this.introZoom = on ? 1 : 0; }
  snap = true;
  /** A fixed shot (the staff room, a security camera): the camera stands here and looks there. `full` leaves no room for a side panel. */
  fixed: { pos: THREE.Vector3; at: THREE.Vector3; full?: boolean; fov?: number } | null = null;
  /** The flight the hero is walking: the lens stands in front of it and watches them go, so it never passes through a wall or a floor. */
  stairs: Flight | null = null;
  private stairShot = new THREE.Vector3();
  private stairCam = new THREE.Vector3();
  /** Which way along a coil the hero is going: 1 up its treads (the lens behind them), -1 down them (the lens behind the other way). */
  stairDir: 1 | -1 = 1;
  private stairsFresh = true;
  /** In Задзеркалля: the fog closes in and takes the colour of the room; the lens stops at the rooms' real walls. */
  maze: { fog: THREE.Color } | null = null;
  /** Behind the maze: space. Wherever the built rooms end, a doorway opens onto stars instead of black. */
  private stars!: THREE.Mesh;
  /** Today's maze, for the walls that stop the lens; they are worked out once per room. */
  mazeSeed = 0;
  private lens = { key: '', walls: [] as ReturnType<typeof lensWalls> };
  /** Into Задзеркалля (with its fog colour) or back: the bar, the street and the sky are not drawn down there. */
  setMaze(fog: string | null): void {
    if (fog) { if (this.maze) this.maze.fog.set(fog); else { this.maze = { fog: new THREE.Color(fog) }; this.fog.color.set(fog); } } else this.maze = null;
    this.stars.visible = !!fog && !this.heavenOn; this.showWorld();
  }
  private shift = 0;
  /** The sky's light indoors, by floor: the cellar is near dark and cold, the upper floor bright and soft (see `mood`). */
  private hemi = new THREE.HemisphereLight('#fffaf2', '#c4b59e', 2.5);
  /** The floor whose light is shown: the cellar dark (everybody in it a dark figure), upstairs light like a summer sky. */
  private moodOf: InteriorFloor = 'ground';
  private heavenOn = false;
  private hellOn = false;
  /** The maze through the cellar's mirror: a red, dim hell light, everybody a dark figure. */
  get hell(): boolean { return this.hellOn; }
  set hell(on: boolean) { if (on !== this.hellOn) { this.hellOn = on; this.light(); } }
  /** The maze through the cellar's mirror: heaven, bright and pale blue, with clouds over the open rooms (see `clouds`). */
  get heaven(): boolean { return this.heavenOn; }
  set heaven(on: boolean) { if (on !== this.heavenOn) { this.heavenOn = on; if (this.clouds) this.clouds.visible = on; this.light(); } }
  /** Clouds and a pale sky over the heavenly maze (made with the maze, see mazeworld `skyClouds`); they move with the lens, always overhead. */
  clouds: THREE.Group | null = null;
  setMood(floor: InteriorFloor): void { if (floor !== this.moodOf) { this.moodOf = floor; this.showWorld(); this.light(); } }
  /** The bar, the street and the day's sky belong to the ground floor only. Upstairs (open to its own sky) and in the cellar they are not
   *  drawn: the bar's tall outer walls and roof would otherwise stand inside those floors, seen and walked through. */
  private showWorld(): void { this.room.root.visible = this.street.root.visible = this.sky.visible = !this.maze && this.moodOf === 'ground'; }
  /** The fog's reach by floor: close and black in the cellar, a soft haze upstairs. */
  private fogReach(): [number, number] { return this.moodOf === 'basement' ? [5, 20] : this.moodOf === 'upper' ? [12, 40] : [24, 62]; }
  /** Seen through the player's own eyes. */
  first = false;
  /** In first person: the player walks by themselves, so the eyes follow the way. */
  led = false;
  private wide = 70;
  private day = 1;
  shadowDirty = true;

  /** `room` and `street` may be built beforehand, in slices of their own, so no single task is long. */
  constructor(scene: THREE.Scene, pack: Pack, room: Room = new Room(pack), street: Street = new Street(pack)) {
    this.room = room; this.street = street;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0006;
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 70 });
    const spots: [number, number][] = [[3.2, 0], [-3.2, 0], ...Array.from({ length: MAX_STAGE }, (_, i): [number, number] => [-3.5 - BAY * (i + 1), i + 1])];
    for (const [x, s] of spots) { const l = new THREE.PointLight('#ffd9ae', 5, 9, 1.3); l.position.set(x, 2.5, -0.6); l.userData.stage = s; l.visible = s === 0; this.lamps.push(l); }
    this.outLamp.position.set(DOOR_X - 1, 3.2, 7);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(110, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, stars: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low; uniform float stars;
        void main(){ vec3 c = mix(low, top, smoothstep(0.0, 0.5, d.y)); vec3 g = floor(d * 130.0); float h = fract(sin(dot(g, vec3(12.9, 78.2, 37.7))) * 43758.5);
        c += step(0.9975, h) * stars * smoothstep(0.05, 0.3, d.y) * 0.8; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        }`,
    }));
    scene.fog = this.fog;
    scene.add(this.room.root, this.street.root, this.hemi, this.sun, this.sun.target, this.outLamp, this.sky, ...this.lamps);
    this.stars = starDome(); scene.add(this.stars);
    this.light();
  }

  /** The light over the bar's street right now, for the city ride: the same hour, the same sky. */
  get outside(): StreetLight {
    const u = this.sky.material.uniforms;
    return { sun: this.sun.position.clone().normalize(), sunColor: this.sun.color, sunPower: this.sun.intensity, sky: u.top.value, haze: u.low.value, walls: streetMaterial.color, dome: this.sky.material };
  }
  /** Shows the light of another moment, so many milliseconds from now. */
  setTime(shift: number): void { this.shift = shift; this.light(); }
  private light(): void {
    const s = sunAt(new Date(Date.now() + this.shift)), day = daylight(s.height), h = Math.max(s.height, 4) * (Math.PI / 180), a = s.azimuth * (Math.PI / 180), c = (x: string, y: string, k: number) => new THREE.Color(x).lerp(new THREE.Color(y), k);
    this.day = day;
    const dusk = Math.max(0, 1 - Math.abs(s.height) / 9);
    // The street faces south; at night a faint moon keeps the shapes readable.
    this.sun.position.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    if (s.height < -2) this.sun.position.set(-0.4, 0.75, 0.55);
    this.sun.position.normalize().multiplyScalar(34); this.sun.target.position.set(-2, 0, 4);
    this.sun.color.copy(s.height < -2 ? new THREE.Color('#9db4e0') : c('#ff9d5c', '#fff3df', clamp(s.height / 18, 0, 1))); this.sun.intensity = s.height < -2 ? 0.9 : 0.5 + 2 * day;
    const u = this.sky.material.uniforms;
    u.top.value.copy(c('#0d1730', '#5f9fd6', day)); u.low.value.copy(c('#26334f', '#cfe3ee', day)).lerp(new THREE.Color('#f0a06a'), dusk * 0.6); u.stars.value = 1 - day;
    if (THEME.christmas) { u.top.value.lerp(new THREE.Color('#8794a6'), 0.55 * day + 0.15); u.low.value.lerp(new THREE.Color('#e3e9ef'), 0.6 * day + 0.1); u.stars.value *= 0.5; }
    this.fog.color.copy(u.low.value);
    streetMaterial.color.copy(c('#8d99bd', '#ffffff', day)); personOutside.color.copy(c('#a9b1cc', '#ffffff', day));
    solidMaterial.color.copy(c('#f7ecdd', '#fffaf2', day)); personMaterial.color.copy(solidMaterial.color);
    glowMaterial.color.setScalar(lerp(1, 0.62, day)); this.outLamp.intensity = (1 - day) * 42;
    for (const l of this.lamps) l.intensity = lerp(5, 3, day);
    // The floor's own mood on top of the day's light.
    if (this.moodOf === 'maze' && this.heavenOn) {
      this.hemi.color.set('#ffffff'); this.hemi.groundColor.set('#cfe6ff'); this.hemi.intensity = 3.4;
      solidMaterial.color.set('#ffffff'); personMaterial.color.set('#ffffff');
    } else if (this.moodOf === 'maze' && this.hellOn) {
      this.hemi.color.set('#ff6a48'); this.hemi.groundColor.set('#1a0303'); this.hemi.intensity = 1.7;
      solidMaterial.color.set('#e08a78'); personMaterial.color.setScalar(0.22);
    } else if (this.moodOf === 'basement') {
      this.hemi.color.set('#7a8090'); this.hemi.groundColor.set('#1a1410'); this.hemi.intensity = 1.15; this.sun.intensity *= 0.08;
      solidMaterial.color.multiplyScalar(0.72); personMaterial.color.setScalar(0.3); this.fog.color.set('#0b090c');
    } else if (this.moodOf === 'upper') {
      this.hemi.color.set('#fffdf7'); this.hemi.groundColor.set('#efe6ff'); this.hemi.intensity = 3.5;
      solidMaterial.color.lerp(new THREE.Color('#ffffff'), 0.6); personMaterial.color.copy(solidMaterial.color); this.fog.color.set('#f6f1ff');
    } else { this.hemi.color.set('#fffaf2'); this.hemi.groundColor.set('#c4b59e'); this.hemi.intensity = 2.5; }
    tintShine();
    if (this.shadowAt.distanceTo(this.sun.position) > 0.25) { this.shadowAt.copy(this.sun.position); this.shadowDirty = true; }
  }

  setStage(n: number): void { this.room.stage = n; for (const l of this.lamps) l.visible = l.userData.stage <= n; this.shadowDirty = true; }
  get facing() { return this.az; }
  get heading() { return this.az + Math.PI; }
  get dark() { return this.day < 0.5; }
  /** The player is looking round on purpose. */
  get steered() { return this.idle < 0.5; }
  /** Not on the stairs: the stairs' own camera shows the flight (the stick there is read from it), and from the eyes the open stairwell above is all there is to see. */
  get eyes() { return this.first && this.mode === 'play' && this.shot === 'follow' && !this.fixed && !this.stairs; }
  setFirst(on: boolean): void { this.first = on; this.el = on ? 0.05 : 0.32; this.snap = true; }
  drag(dx: number, dy: number): void { this.az -= dx * 0.006; this.el = clamp(this.el + dy * 0.004, this.first ? -1.1 : -0.12, this.first ? 1.2 : 0.9); this.idle = 0; }
  zoom(k: number): void { if (this.first) this.wide = clamp(this.wide * k, 38, 78); else this.want = clamp(this.want * k, 1.6, 8); }
  look(az: number): void { this.az = az; this.snap = true; }
  /** The sky is drawn round whoever looks: moved for a security camera's picture, then back. */
  skyAt(p: THREE.Vector3): void { this.sky.position.copy(p); }

  /** How far the camera can go from `t` in direction `d` before it meets a wall. */
  private reach(t: THREE.Vector3, d: THREE.Vector3, max: number, floor = 0): number {
    const out = t.z > WALL, hit = (p: number, v: number, lo: number, hi: number) => (v > 1e-5 ? (hi - p) / v : v < -1e-5 ? (lo - p) / v : Infinity);
    if (this.maze) {
      // The real walls of this room and the next ones, so the lens follows the hero through a doorway instead of jumping into their head.
      const c = cellAt(t.x, t.z), k = `${this.mazeSeed},${c.i},${c.j}`;
      if (k !== this.lens.key) this.lens = { key: k, walls: lensWalls(this.mazeSeed, c) };
      let r = Math.min(max, hit(t.y, d.y, MAZE_Y + 0.25, MAZE_Y + MAZE_H - 0.15));
      for (const w of this.lens.walls) r = Math.min(r, wallHit(t, d, w, MAZE_Y, w.y0, w.y1, CLEAR));
      return Math.max(0.3, r);
    }
    if (floor !== 0) {
      // A player's room is smaller than the bar's floors and reaches further south: its own walls bound the lens, not the floor's.
      const room = floor > 0 ? roomGridNow() : null, plan = floorPlan(floor > 0 ? 'upper' : 'basement');
      const [x0, x1, z0, z1] = room ? [room.x0, room.x0 + room.cols * CELL, room.z0, room.z0 + room.rows * CELL] : [-10.5, 10.5, -14.4, 5];
      let r = Math.min(max, hit(t.x, d.x, x0 + CLEAR, x1 - CLEAR), hit(t.y, d.y, floor + 0.25, floor + 2.55), hit(t.z, d.z, z0 + CLEAR, z1 - CLEAR));
      for (const wall of plan.walls) r = Math.min(r, wallHit(t, d, wall, floor, 0, 2.85, CLEAR));
      // In the stairwell the lens stays inside it: behind the closed door there is only the door to see.
      if (!room && t.z < Z0 && d.z > 0) r = Math.min(r, (Z0 - 0.15 - t.z) / d.z);
      // The wall over each doorway: a lens that slips over the door into the next room sees the room through the wall.
      for (const door of plan.doors) r = Math.min(r, wallHit(t, d, door.axis === 'x' ? { x: door.center, z: door.at, w: DOOR, d: WALL_T } : { x: door.at, z: door.center, w: WALL_T, d: DOOR }, floor, DOOR_TOP, 2.85, CLEAR));
      return Math.max(0.05, r);
    }
    // Behind the back wall: the room's own walls, and its doorway back into the hall.
    const at = (z: number, x: number) => t.x + d.x * ((z - t.z) / d.z) > x, gap = (b: { door: [number, number]; h: number }) => at(-WALL, b.door[0] + 0.15) && !at(-WALL, b.door[1] - 0.15) && t.y + d.y * ((-WALL - t.z) / d.z) < b.h - 0.15;
    // The rear corridor and the lounge: a plain box around the camera.
    // The stair bay off the corridor: the corridor and the bay together, the bay's back wall closing the south.
    // The stair hall behind the corridor: its own box, with the doorway back into the corridor the only gap in its south wall.
    if (t.z < STAIR_HALL.wallZ - 0.05 && t.x > STAIR_HALL.x0 && t.x < STAIR_HALL.x1) {
      const H = STAIR_HALL, cross = d.z > 1e-4 ? (H.wallZ - t.z) / d.z : Infinity, cx = t.x + d.x * cross, cy = t.y + d.y * cross, through = cx > H.door[0] + 0.2 && cx < H.door[1] - 0.2 && cy < 2.3;
      let q = Math.min(max, hit(t.x, d.x, H.x0 + 0.25, H.x1 - 0.25), hit(t.y, d.y, 0.25, 4.5), d.z < 0 ? (H.z0 + 0.25 - t.z) / d.z : Infinity);
      if (d.z > 0) q = Math.min(q, through ? (LOOP.corridor.z1 - 0.2 - t.z) / d.z : (H.wallZ - 0.3 - t.z) / d.z);
      // Out through the doorway the lens stays under the corridor's lower ceiling.
      if (through && d.y > 1e-4) q = Math.min(q, (2.45 - t.y) / d.y);
      return Math.max(0.25, q);
    }
    const zone = t.z < LOOP.corridor.z1 ? LOOP.corridor : t.x > LOOP.lounge.x0 && t.z < LOOP.lounge.z1 ? LOOP.lounge : t.x > WC.x0 && t.x < WC.x1 && t.z < WC.z1 ? WC : null;
    if (zone) return Math.max(0.25, Math.min(max, hit(t.x, d.x, zone.x0 + 0.2, zone.x1 - 0.2), hit(t.y, d.y, 0.25, 2.5), hit(t.z, d.z, zone.z0 + 0.2, zone.z1 - 0.2)));
    const back = BACKROOMS.find((b) => (t.z < -WALL ? t.x > b.x0 && t.x < b.x1 : t.z < -HALF_D + 0.4 && t.x > b.door[0] && t.x < b.door[1]));
    if (back) {
      let q = Math.min(max, hit(t.x, d.x, back.x0 + 0.2, back.x1 - 0.2), hit(t.y, d.y, 0.25, 2.5), d.z < 0 ? (back.z + 0.2 - t.z) / d.z : Infinity);
      if (d.z > 0 && t.z < -WALL && !gap(back)) q = Math.min(q, (-WALL - 0.3 - t.z) / d.z);
      return Math.max(0.25, q);
    }
    let r = Math.min(max, hit(t.x, d.x, out ? -34 : this.room.left + 0.3, out ? 34 : RIGHT - 0.3), hit(t.y, d.y, 0.25, out ? 9 : 2.75));
    // Across the road the houses stand close, except where the park opens between them.
    const left = PARK_WEST.x - PARK_WEST.w / 2, right = PARK_PATCH.x + PARK_PATCH.w / 2, park = t.x > left && t.x < right + 0.3;
    if (t.z > 16.5 + FAR) r = Math.min(r, hit(t.x, d.x, left + 0.2, right + 0.1));
    r = Math.min(r, out ? (d.z > 0 ? ((park ? 24.6 + FAR : 16.8 + FAR) - t.z) / d.z : Infinity) : d.z < 0 ? (-HALF_D + 0.3 - t.z) / d.z : Infinity);
    // The street wall has one opening: the door.
    const cross = (WALL - t.z) / d.z;
    if (cross > 0 && cross < r + 0.4 / Math.max(0.05, Math.abs(d.z))) {
      const through = nearEntry(t.x + d.x * cross, 0.5) !== null && t.y + d.y * cross < 2.2;
      if (!through) r = Math.min(r, cross - 0.35 / Math.max(0.05, Math.abs(d.z)));
    }
    return Math.max(0.25, r);
  }

  update(dt: number, p: THREE.Vector3, yaw: number, moving: boolean, seated: boolean, crossing: boolean, w: number, h: number): void {
    this.time += dt; this.idle += dt;
    if ((this.lightIn -= dt) < 0) { this.lightIn = 20; this.light(); }
    // The maze's own short, warm fog; back in the bar the day's colour returns with the next light().
    if (this.maze) { this.fog.near = 4.5; this.fog.far = 17; this.fog.color.lerp(this.maze.fog, 1 - Math.exp(-dt * 3)); } else { const [near, far] = this.fogReach(); if (this.fog.far !== far) { this.fog.near = near; this.fog.far = far; this.light(); } }
    const narrow = w < 760, snap = this.snap ? 1 : 0;
    this.sky.position.copy(this.camera.position); this.stars.position.copy(this.camera.position); if (this.clouds) { this.clouds.position.x = this.camera.position.x; this.clouds.position.z = this.camera.position.z; } this.stars.rotation.y += dt * 0.01;
    const fov = this.fixed?.fov ?? (this.eyes ? this.wide : 54);
    if (Math.abs(this.camera.fov - fov) > 0.1) { this.camera.fov += (fov - this.camera.fov) * (snap || damp(10, dt)); this.camera.updateProjectionMatrix(); }
    let ox = 0, oy = 0;
    if (this.fixed) { this.camera.position.copy(this.fixed.pos); this.camera.lookAt(this.fixed.at); if (!this.fixed.full) { ox = narrow ? 0 : Math.min(300, w * 0.28); oy = narrow ? h * 0.3 : 0; } }
    else if (this.mode === 'title') {
      const a = Math.sin(this.time * 0.14);
      // Frame the bartender and nearby guests at the counter, with a slow cinematic drift.
      this.camera.position.set(4.4 + a * 0.25, 1.8, 0.25); this.camera.lookAt(0.2 + a * 0.45, 1.2, -3.2);
    } else if (this.eyes) {
      if (this.led && this.idle > 0.5) { this.az += turn(this.az, yaw + Math.PI) * damp(6, dt); this.el += (0.05 - this.el) * damp(2, dt); }
      const t = new THREE.Vector3(p.x, p.y + (seated ? 1.2 : 1.6), p.z), a = this.heading;
      this.target.lerp(t, snap || damp(16, dt)); this.target.x = t.x; this.target.z = t.z;
      this.camera.position.copy(this.target);
      this.camera.lookAt(t.x + Math.sin(a) * Math.cos(this.el), this.target.y - Math.sin(this.el), t.z + Math.cos(a) * Math.cos(this.el));
    } else {
      const t = new THREE.Vector3(p.x, p.y + (seated ? 1.25 : 1.5), p.z);
      let az = this.az, el = this.el, want = this.want * (narrow ? 1.15 : 1);
      if (this.mode === 'edit') {
        az = p.z > WALL ? 0.12 : Math.PI + 0.72; el = 0.05; want = 2.7; t.y = 0.98; ox = narrow ? 0 : Math.min(215, w * 0.16);
        if (narrow) {
          // The hero fills the strip above the sheet: the whole body while the sheet is low, only head and chest when it is high.
          const free = Math.max(0.12, 1 - this.sheet), k = clamp((this.sheet - 0.5) / 0.3, 0, 1), span = lerp(2.15, 0.95, k);
          want = clamp(span / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * free * 0.92), 1.5, 6); t.y = lerp(0.98, 1.42, k); oy = h * this.sheet * 0.5;
        }
      }
      // At the piano: from behind and a little above the player's shoulder, so the keys, the hands and the music stand are in view.
      else if (this.shot === 'piano') { az = yaw + Math.PI + 0.5; el = 0.72; want = narrow ? 2.9 : 2.3; t.x += Math.sin(yaw) * 0.6; t.z += Math.cos(yaw) * 0.6; t.y = p.y + 0.8; oy = -h * (narrow ? 0.2 : 0.12); this.az = az; this.el = el; }
      // On the bus: from high above the street, so the whole round of the city goes by.
      else if (this.shot === 'bus') { az = 0.35; el = 1.18; want = narrow ? 34 : 28; t.y = 0; this.az = az; this.el = el; }
      else if (this.shot === 'sing') { this.introNow += (this.introZoom - this.introNow) * damp(2.2, dt); const z = this.introNow; az = SING.yaw + 0.35 * (1 - z) + 0.12 * z + Math.sin(this.time * 0.25) * 0.35 * (1 - z); el = 0.06 + 0.03 * z; want = 4.4 - 2.5 * z; t.y = 1.6 - 0.1 * z; }
      else {
        // Settle behind a walking player unless they are steering the view themselves.
        const k = crossing ? 5 : moving && this.idle > 1.6 ? 1.1 : 0, d = turn(this.az, yaw + Math.PI);
        // On the stairs the view is left looking north at the flight, so it is there when the hero comes off.
        if (this.stairs) { this.az += turn(this.az, 0) * damp(3, dt); this.el += (0.25 - this.el) * damp(3, dt); }
        else if (crossing || Math.abs(d) < 2.5) this.az += d * damp(k, dt);
        if (crossing) this.el += (0.18 - this.el) * damp(3, dt);
        az = this.az; el = this.el;
      }
      this.target.lerp(t, snap || damp(14, dt));
      const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = this.shot === 'bus' ? want : this.reach(this.target, dir, want, Math.abs(p.y) < 1.9 ? 0 : p.y); // the bus shot looks down from above the roofs; a low step (the karaoke stage, 0.3 m) is still the ground floor, not the upper one
      this.dist = r < this.dist || snap ? lerp(this.dist, r, snap || damp(30, dt)) : lerp(this.dist, r, damp(4, dt));
      const to = this.target.clone().addScaledVector(dir, Math.min(this.dist, r));
      if (this.mode === 'edit' || this.shot === 'sing' || this.shot === 'piano') this.camera.position.lerp(to, snap || damp(5, dt)); else this.camera.position.copy(to);
      // The stairs' own shot: from the bay (or the stairwell's door), watching the hero walk the flight.
      const f = this.stairs;
      if (f) {
        // A coil leaves the bay behind the wall: from there the lens hangs by the axis, above the hero, and turns with them.
        const ax = coilAxis(f), inside = !!ax;
        let to = this.stairShot;
        if (inside) {
          // Round a coil the lens follows a little behind the hero, above them and out from the pillar, so the treads and the way ahead are in view.
          const rx = p.x - ax.x, rz = p.z - ax.z, rn = Math.hypot(rx, rz) || 1, side = f.coil!.side, cx = rz / rn, sx = (side * rx) / rn, tx = side * cx, tz = -sx;
          to.set(p.x - this.stairDir * tx * 2.4 + (rx / rn) * 0.9, p.y + 1.7, p.z - this.stairDir * tz * 2.4 + (rz / rn) * 0.9);
        } else to.set(f.x * 0.55, FLOOR_HEIGHT[f.floor] + 2.2, f.floor === 'ground' ? -10.3 : -10.8);
        if (snap || this.stairsFresh) { this.stairCam.copy(to); this.stairsFresh = false; } else this.stairCam.lerp(to, damp(inside ? 14 : 20, dt));
        this.camera.position.copy(this.stairCam);
      } else this.stairsFresh = true;
      this.camera.lookAt(this.target);
    }
    this.snap = false;
    this.off.x += (ox - this.off.x) * (snap || damp(5, dt)); this.off.y += (oy - this.off.y) * (snap || damp(5, dt));
    if (Math.abs(this.off.x) + Math.abs(this.off.y) > 0.5) this.camera.setViewOffset(w, h, this.off.x, this.off.y, w, h); else if (this.camera.view?.enabled) this.camera.clearViewOffset();
  }
}

