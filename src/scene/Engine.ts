import { furEye } from './fur';
import type { ActiveBoost } from '../game/cityBoosts';
import { lightScene } from './quality';
import * as THREE from 'three';
import type { Av } from './textures';
import { EFFECTS, type Ad, type Beverage } from '../game/content';
import { BAR_GATE, BOARD, TV, RIDE_Z, parkAt, outOfCity, type BikeState, CAT_HOLE_POS, CAT_ROAM, BACKROOMS, BENCH, OUTSEATS, SECURITY_DOOR, STAFF_DOOR, SEATS, SPEAKERS, DANCE, DOOR_X, MAX_STAGE, ENTRIES, nearEntry, HALF_D, KEEPER, SING, STATIONS, START_IN, zoneOf, START_OUT, WALL_H, createNav, stageFor, type Seat, type Station } from '../game/layout';
import { change, heal, overall, readBody, rest, saveBody, type Body } from '../game/body';
import { NavGrid, addNeeds, decayNeeds, type Need, type Needs } from '../game/logic';
import { ALL_FLOORS, FLOOR_HEIGHT, flightAt, flightFrom, flightLength, flightCut, coilAxis, COIL_HALF, mirrorAt, setMazeNav, landingFor, nearStairs, navForFloor, stairAt, stairEntry, stairTrip, type Flight, type InteriorFloor } from '../game/interior';
import { ROOM_GRID, roomExit } from '../game/floor-layout';
import { sanitizeInteriorConfig, type InteriorConfig } from '../game/interior-style';
import type { RoomView } from '../game/room';
import { FEED_NEEDS } from '../game/feeding';
import { SIP_SECONDS, type Pose } from '../models/Animator';
import type { Appearance } from '../models/look';
import { Pack } from '../models/pack';
import { petName } from '../models/pets';
import type { Pet } from './Pet';
import { Backrooms } from './backrooms';
import { InteriorWorld } from './InteriorWorld';
import type { MazeWorld } from './mazeworld';
import { sign } from './sign';
import type { Mirror } from './mirror';
import { LIFT_STAND, type PumpView } from '../game/pump';
import { cellAt as cellarAt } from '../game/floor-layout';
import type { PumpWorld } from './pump';
import type { RaidBoomMsg, RaidNote, RaidPileMsg, RaidShotMsg, RaidSnap } from '../game/raid/net';
import type { RaidSession } from './raid';
import { CELL as MAZE_CELL, MAZE_BOARD, MAZE_H, MAZE_MIRROR, MAZE_START, MAZE_Y, cellAt, cellCenter, nearRooms, wallsOf, type Cell as MazeCell, type FindKind, type MazeProp, type RoomKind } from '../game/maze';
import { Bikes, type Bike } from './Bikes';
import { kindOf } from './vehicles';
import { breathe, painted } from './breathe';
import { loading } from '../loading';
import { Room } from './room';
import { Street } from './street';
import { Puffs } from './puff';
import { heldOf } from './held';
import { Barrier } from './barrier';
import { Cigarette, type ButtPlace, type CigState } from './cigarette';
import type { Gear } from '../game/upgrades';
import { DRAW, coughAt, drawHurt, type Lighter, type Smokable } from '../game/smoking';
import { Drink, SIPS, type DrinkState, type GlassPlace } from './drink';
import type { DrinkerHand } from './drinkHand';
import { AimArc } from './aim';
import { glassMesh, setLevel } from './glass';
import type { SmokerHand } from './hand';
import type { HeldHand } from './heldHand';
import type { BareHands } from './bareHands';
import type { WeaponHand } from './weaponHand';
import type { BombHand } from './bombHand';
import { EMOTES } from './emotes';
import { Crowd, type Order } from './crowd';
import { Death } from './death';
import { ME } from '../net/voice';
import type { Mark, PlanState } from '../ui/plan';
import { carPass, cityBoost, cityBoostEnd, cityBoundary, cityConfirm, cityFail, clack, cough, deathScore, glassStep, hear, knock, meow, placeSpeakers, pumpSound, setRoomHere, sleighBells, streetBed } from '../ui/sound';
import type { CityMode } from './cityMode';
import { track } from '../game/stats';
import { NeonSign } from './NeonSign';
import { createStreetNeon, disposeStreetNeon, updateStreetNeon, type NeonDecoration } from './NeonDecorations';
import { Hints } from './Hints';
import { OUT_Z, WALK, RUN, RIDE, LAST } from './constants';
import { avoid } from './avoid';
import { AdWatcher } from './AdWatcher';
import { bindInput, KEYS, LIFT } from './input';
import type { BusCabin } from './busride';
import { arrivalOf, boardingOpen, busAt } from '../game/bus';
import { buildWaiting, syncRemote, type Remote, type Waiting } from './remotes';
import { Sim } from './Sim';
import { Smoke } from './smoke';
import { Stage, type Mode } from './Stage';
import { Stray } from './Stray';
import { openStudio } from './studio';
import { RoomManager } from './RoomManager';
import { PortalManager, type PortalConfig } from './RoomPortal';
import type { RoomType } from '../game/rooms';
import { OFFICE_SPOT, OFFICE_VIEW, buildOffice } from './office';
import { SECURITY_SPOT, SECURITY_VIEW, buildSecurity, frameSecurity } from './security';
import { CCTV } from '../game/cctv';
import { CctvFeed } from './cctvfeed';
import { loadInteriorConfig } from '../net/interior';
import { DISH_TABLE, FAR, ROAD, SNOW_MAX, THROW_MAX, buttPlace, currentPlanConfig, nearDishTable, onZebra } from '../game/layout';
import { redFor } from '../game/lights';
import { COP_SIGHT } from '../game/patrol';
import { serverNow } from '../net/clock';
import { behindCounter, type Counter } from '../game/barman';
import { buildDoors, type DoorSet } from './swingdoor';
import { PianoKeys } from './pianokeys';
import { STOPS } from './traffic';
import { Snowballs } from './snowball';
import { Ghost } from './ghost';
import type { Shades } from './shades';
import { THEME } from '../game/theme';

export interface Menu { x: number; y: number; title: string; actions: [string, string][]; run: (id: string) => void }
export type Game = 'ttt' | 'four' | 'pool' | 'hockey' | 'dice' | 'catch' | 'snake' | 'pinball' | 'karaoke';
/** Where a guest orders at the first counter, Пилип's. */
const BAR0 = STATIONS.find((s) => s.id === 'bar0')!.spot;
/** The player asked for less motion: transitions become cuts. */
/** What the hint in front of a flight says. */
const STAIR_HINT: Record<string, string> = { 'ground>upper': 'Піднятися в Haven', 'ground>basement': 'Спуститися в Hell', 'upper>ground': 'Спуститися з Haven', 'basement>ground': 'Піднятися з Hell' };
const CALM = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
export type GameEvent = { type: 'maze'; on: boolean } | { type: 'mazeFind'; id: string; kind: FindKind } | { type: 'mazeRoom'; i: number; j: number; kind: RoomKind } | { type: 'dishwash' | 'tablegames' | 'order' | 'shop' | 'work' | 'endWork' | 'smoke' | 'washed' | 'clean' | 'till' | 'music' | 'roommusic' | 'medicine' | 'petfood' | 'atm' | 'water' | 'mic' | 'inventory' | 'staff' | 'security' | 'tv' | 'handwash' | 'looks' | 'plan' | 'piano' | 'roomexit' | 'bell' | Game } | { type: 'aura' | 'profile'; simId: string } | { type: 'feed'; target: string } | { type: 'mute'; simId: string } | { type: 'ad'; slot: number } | { type: 'did'; what: Goal } | { type: 'door' } | { type: 'bus'; on: false } | { type: 'bus'; on: true; from: string; to: string; depart: number; arrive: number } | { type: 'timetable'; stop: number } | { type: 'butt'; place: ButtPlace; at: { x: number; z: number } | null } | { type: 'smoked'; kind: Smokable } | { type: 'glass'; place: GlassPlace } | { type: 'adseen'; slot: number } | { type: 'treat'; simId: string } | { type: 'duel' | 'games'; simId: string; name: string; real: boolean } | { type: 'room-entered'; roomType: RoomType }
  | { type: 'city'; on: boolean }
  | { type: 'cityRide'; loading: boolean; failedTiles: [number, number][]; atBoundary: boolean }
  /** What works now on the city ride, every second. */
  | { type: 'cityBoosts'; active: ActiveBoost[] };
/** Things a new player learns, in order. */
export type Goal = 'enter' | 'drink' | 'talk' | 'serve';
export interface Hud { /** The first counter when nobody keeps it: the bell shows. */ counter?: Counter | null; body: Body; cig: CigState | null; glass: DrinkState | null; needs: Needs; orders: Order[]; busy: boolean; out: boolean; people: number; over: { cause: 'car' | 'health'; done: boolean; fade: boolean } | null; last: number | null }
/** What other players need to show somebody: where they are, where they go and what they do there. */
/** `held`: what is in the hand, so the others see the same grip (see heldOf). */
export interface PlayerState { id: string; x: number; z: number; tx: number; tz: number; yaw: number; pose: Pose; h: number; floor: InteriorFloor; held?: string; /** Height on the stairs, while on them. */ st?: number; a?: Appearance }
interface Callbacks { onMenu: (m: Menu | null) => void; onEvent: (e: GameEvent) => void; onHud: (h: Hud) => void; /** What can be used right here; empty when nothing. */ onHint: (text: string) => void }


/** Turns on unfinished parts of the world. */
const DRAFTS = false;

/** Where the camera looks, reused every frame. */
const gaze = new THREE.Vector3();
const WARM_BATCH = 8; // materials prepared together while the game already runs: few enough that nobody sees a pause
/** Metres a second a hero walks a coil of stairs with their own controls. */
const STAIR_SPEED = 2;
/** Where on a flight a point stands, as the number driveRail follows: the angle round a coil (unwrapped from the start), the way along a straight one. */
function railAngle(f: Flight, x: number, z: number, from: number): number {
  const ax = coilAxis(f);
  if (!ax || !f.coil) return f.foot - z;
  return Math.atan2(f.coil.side * (x - ax.x), z - ax.z) + Math.round((from - Math.atan2(f.coil.side * (x - ax.x), z - ax.z)) / (2 * Math.PI)) * 2 * Math.PI;
}
export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private ghost = new Ghost();
  /** The cellar's shades and its drone: see scene/shades and ui/sound `cellarBed`. */
  private shades: Shades | null = null;
  private shadesLoading = false;
  private cellarIn = 0;
  /** A lighter in the hero's hand in the cellar: a small flame and a warm, flickering light round them. It is always in the scene at
   *  zero strength, so lighting it never makes the GPU rebuild its shaders. It goes out on leaving the cellar. */
  private lighter = { on: false, light: new THREE.PointLight('#ffb25e', 0, 7, 1.6), flame: new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a', fog: false })), t: 0 };
  /** The lighter the player owns (bought: matches do not light the cellar), and the model of it held in the hero's hand once it is loaded. */
  private lighterKind: Lighter | null = null;
  private lighterLevel = 0;
  private lighterModel: { kind: Lighter; group: THREE.Group; flame: THREE.Object3D | null; lid: THREE.Object3D | null } | null = null;
  setCellarLighter(kind: Lighter | null, level = 0): void {
    if (kind === this.lighterKind && level === this.lighterLevel) return;
    this.lighterKind = kind; this.lighterLevel = level;
    if (this.lighterModel) { this.player.holdItem(null); this.lighterModel = null; }
    if (!kind && this.lighter.on) this.toggleLighter();
    this.hinted = '\u0000';
  }
  /** The lighter can be taken out on every floor above or below the bar (the cellar needs it; upstairs it is just in the hand). */
  private lighterHere(): boolean { return this.currentFloor !== 'ground'; }
  private toggleLighter(): void {
    const kind = this.lighterKind;
    if (!kind && !this.lighter.on) return;
    this.lighter.on = !this.lighter.on; this.lighter.t = 0; clack(0.4, this.lighter.on ? 2600 : 1400); this.hinted = '\u0000';
    if (this.lighter.on && kind && this.lighterModel?.kind !== kind) {
      const level = this.lighterLevel;
      void import('./props').then(({ lighterMesh }) => {
        if (this.lighterKind !== kind) return;
        this.player.holdItem(null);
        const group = lighterMesh(kind, level), flame = group.getObjectByName('flame') ?? null, lid = group.getObjectByName('lid') ?? null;
        if (flame) flame.visible = true;
        this.player.holdItem(group); this.lighterModel = { kind, group, flame, lid };
      });
    }
  }
  private nav = createNav();
  private currentFloor: InteriorFloor = 'ground';
  private pack!: Pack;
  private stage!: Stage;
  private ads: Ad[] = [];
  private smoke!: Smoke;
  private barrier!: Barrier;
  /** Players appearing and vanishing in a ghostly cloud. */
  private puffs!: Puffs;
  private neonSign!: NeonSign;
  private streetNeon: NeonDecoration[] = [];
  private roomManager!: RoomManager;
  private portalManager!: PortalManager;
  private inTransition = false;
  private currentRoomType: RoomType | null = null;
  private bumpIn = 0;
  private player!: Sim;
  private crowd!: Crowd;
  private remotes = new Map<string, Remote>();
  /** Players heard from whose figures are still to be built, a few a frame. */
  private waiting: Waiting = new Map();
  private clickables: THREE.Object3D[] = [];
  private pianoKeys = new PianoKeys();
  private floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 40.4).rotateX(-Math.PI / 2).translate(-10, 0, 4.8), new THREE.MeshBasicMaterial({ visible: false }));
  private floorPickers = new Map<InteriorFloor, THREE.Mesh>();
  private marker = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true }));
  private arrow = new THREE.Mesh(new THREE.OctahedronGeometry(0.13).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({ color: '#f0c46a', depthTest: false, transparent: true, fog: false }));
  private keys = new Set<string>();
  private walkingKeys = false;
  private vel = { x: 0, z: 0 }; private walked = 0;
  /** Touch joystick: right and forward, up to 1. */
  stick = { x: 0, y: 0 };
  private goal: Goal | null = null;
  private crossing = false;
  private death: Death | null = null;
  private stopScore: (() => void) | null = null;
  /** Seconds left to heal once an organ has failed. */
  private crit: number | null = null;
  private lastPos = new THREE.Vector2(NaN, 0);
  private wasOut = true;
  private needs: Needs = { thirst: 60, energy: 80, fun: 55, social: 50, health: 80 };
  private hudIn = 0;
  private body = readBody();
  private cig: Cigarette | null = null;
  /** The smoker's own hand, seen in first person while a cigarette is lit. */
  private hand: SmokerHand | null = null;
  /** The phone or the lighter in the hero's own hand in first person (heldHand.ts); loaded the first time one is shown. */
  private held: { hand: HeldHand; key: string } | null = null;
  private heldLoading = '';
  /** The empty hands in first person (bareHands.ts): walking, running, sitting. */
  private bare: BareHands | null = null; private bareLoading = false;
  /** The raid weapon in the hero's hands in first person (weaponHand.ts); follows the weapon the server says is drawn. */
  private gun: WeaponHand | null = null; private gunLoading = ''; private gunSnap: RaidSnap | null = null;
  private bombHand: BombHand | null = null; private bombLoading = false;
  /** The player's own glass, and their hand holding it in first person. */
  private glass: Drink | null = null;
  private drinkHand: DrinkerHand | null = null;
  /** Glasses the player put down: they stand where they were left for a while. */
  private leftGlasses: { mesh: THREE.Object3D; until: number }[] = [];
  /** A cigarette or a glass switched the view to first person; it goes back to behind the player when both are over. */
  private heldEyes = false;
  /** The path of a throw being aimed. */
  private aimArc = new AimArc();
  private talking = new Set<string>();
  /** The first-visit scene: no walking or clicking, and the barman talks. */
  private locked = false;
  private keeperTalks = false;
  /** The barman's work on an order (scene/prepare, loaded after the first screen). */
  private making: typeof import('./prepare') | null = null;
  private job: { who: number; work: import('./prepare').Preparing } | null = null;
  private last = 0;
  private working = false;
  private singing = false;
  /** The song's intro on the big screen: a second camera on the singer drawn into a texture, with a card (name, song, count) over it. */
  private tvIntro: { rt: THREE.WebGLRenderTarget; cam: THREE.PerspectiveCamera; card: THREE.Mesh; tex: THREE.CanvasTexture } | null = null;
  private off = new AbortController();
  private disposed = false;
  private adWatch = new AdWatcher();
  /** A game fills the whole screen: the bar goes on, but nobody needs to draw it. */
  covered = false;
  /** City-ride mode is available (set by App after construction; default off in production). */
  cityOn = false;
  private cityMode: CityMode | null = null;
  private cityEntering = false;
  /** Where the player left the street. */
  private cityFrom = { x: 0, z: 7.9, yaw: 0 };
  private cityExiting = false;
  /** Previous failed-tile count — used to play cityFail() only on new failures. */
  private cityPrevFailed = 0;
  /** Lists refilled in place every frame, so the loop makes no garbage. */
  private all: Sim[] = []; private riders: Sim[] = []; private onGround: Sim[] = []; private onFloor: Sim[] = []; private seen: Sim[] = []; private loose: Bike[] = []; private introIn = 0;
  private hints!: Hints; private hinted = ''; private led = 0; private spot = new THREE.Vector3();
  private back!: Backrooms; private dirty = 0;
  private interior!: InteriorWorld; private doors!: DoorSet;
  private office!: THREE.Group; private guard!: THREE.Group; private cctv = new CctvFeed();
  /** Told which wall screen of the security room was tapped. */
  onWallScreen: ((camera: number) => void) | null = null;
  /** In a room nobody else sees (staff or security): where the others still see the player, and the way back out. */
  private staff: { x: number; z: number; out: { x: number; z: number; yaw: number } } | null = null;
  private slow = 0.016; private tuned = 0;
  /** People in this hall, as told by the server; the room grows with them. */
  population = 1;
  private cat!: Stray;
  private bikes!: Bikes;
  /** Asks the server for a bicycle, or tells it where one was left. */
  /** Tells the hall about a snowball thrown by the player. */
  askSnow: (m: { x: number; z: number; tx: number; tz: number; ty: number }) => void = () => undefined;
  private snow = new Snowballs();
  private armed = false;
  askBike: (m: { on: number } | { x: number; z: number; yaw: number }) => void = () => undefined;
  /** Asks the server for the number of a computer guest's order; it comes back to `orderId`. */
  askOrder: (m: { sim: string; drink: string }) => void = () => undefined;
  orderId(sim: string, id: string): void { const o = this.crowd.orders.find((x) => x.simId === sim && !x.id); if (o) o.id = id; }

  constructor(private el0: HTMLElement, private cb: Callbacks) {
    addEventListener('pagehide', () => this.rememberSpot(0, true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.rememberSpot(0, true); });
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.autoUpdate = false;
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    el0.append(canvas);
  }

  async init(appearance: Appearance): Promise<void> {
    loading.step('models');
    const [pack, interiorConfig] = await Promise.all([Pack.load(), loadInteriorConfig(), document.fonts.load('900 40px Nunito', 'Три Bar')]);
    this.pack = pack;
    if (this.disposed) return;
    openStudio(this.pack); lightScene(this.renderer, this.scene);
    loading.step('hall'); await painted();
    const room = new Room(this.pack); loading.step('street'); await painted(); const street = new Street(this.pack); await breathe();
    this.stage = new Stage(this.scene, this.pack, room, street);
    loading.step('rooms'); await painted();
    this.back = new Backrooms(this.pack); this.scene.add(this.back.root); this.scene.add(this.snow.root, this.aimArc.root); this.snow.onLand = (at) => this.splat(at);
    await breathe();
    this.interior = new InteriorWorld(this.pack, interiorConfig); this.scene.add(this.interior.root, this.lighter.light, this.lighter.flame); this.lighter.flame.visible = false; this.stage.setMood(this.currentFloor); this.doors = buildDoors(currentPlanConfig().doors); this.scene.add(this.doors.root); this.interior.setFloor(this.currentFloor);
    this.buildMirrors(); this.buildPump();
    await breathe();
    this.office = buildOffice(this.pack); this.office.visible = false; this.scene.add(this.office);
    this.guard = buildSecurity(this.pack, this.cctv.screens); this.guard.visible = false; this.scene.add(this.guard);
    this.smoke = new Smoke(this.scene); this.barrier = new Barrier(this.scene); this.puffs = new Puffs(this.scene);
    
    // Drafts: English neon signs that the awnings cover, and doors to rooms made of grey boxes.
    if (DRAFTS) {
    this.neonSign = new NeonSign({ text: 'BarBoss', fontSize: 1.2, neonColor: 0x00ffff, glowIntensity: 2.5, blink: true, position: [0, 2.8, -4.5] });
    this.neonSign.initialize().catch(e => console.error('Failed to initialize neon sign:', e)).then(() => {
      this.scene.add(this.neonSign);
    });
    
    // Initialize street neon decorations (outside the bar)
    this.streetNeon = createStreetNeon(this.scene);
    }
    placeSpeakers(SPEAKERS);
    this.floor.userData = { floorPick: true, floorLayer: 'ground' };
    this.floorPickers.set('ground', this.floor);
    for (const floor of ['upper', 'basement'] as const) {
      const picker = new THREE.Mesh(this.floor.geometry, new THREE.MeshBasicMaterial({ visible: false }));
      picker.position.y = FLOOR_HEIGHT[floor] + 0.02; picker.userData = { floorPick: true, floorLayer: floor };
      this.floorPickers.set(floor, picker);
    }
    this.scene.add(...this.floorPickers.values(), this.marker, this.arrow);
    this.marker.visible = this.arrow.visible = false; this.arrow.renderOrder = 9;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, data: object) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData = { ...data, floorLayer: 'ground' }; this.scene.add(m); this.clickables.push(m); };
    for (const s of STATIONS) { const [x, y, z, w, h, d] = s.box; box(w, h, d, x, y, z, { station: s.id }); }
    for (const s of [...SEATS, ...OUTSEATS]) box(0.55, s.h + 0.45, 0.55, s.x, (s.h + 0.45) / 2, s.z, { seat: s });
    for (const e of ENTRIES) box(1.2, 2.4, 0.3, e, 1.2, 5.1, { door: true, entry: e });
    // The street wall stops clicks on either side of the door.
    box(DOOR_X - 0.6 + 30, WALL_H, 0.1, (DOOR_X - 0.6 - 30) / 2, WALL_H / 2, 5.1, { wall: true }); box(8, WALL_H, 0.1, DOOR_X + 4.6, WALL_H / 2, 5.1, { wall: true });
    // So does the back wall, except in its doorways.
    { let from = -30; for (const [a, e] of [...BACKROOMS.map((r) => r.door), [13, 13]]) { box(a - from, WALL_H, 0.1, (a + from) / 2, WALL_H / 2, -5.1, { wall: true }); from = e; } }
    this.clickables.push(...this.floorPickers.values(), ...this.interior.clickables, ...this.stage.room.adMeshes, ...this.stage.room.movers.map((m) => m.mesh));
    loading.step('guests'); await painted();
    this.player = new Sim(this.pack, appearance, 'me');
    this.spawnAt(START_OUT, 0.3);
    this.scene.add(this.player.holder, this.pianoKeys.group); this.player.keyboard = this.pianoKeys;
    await breathe();
    this.crowd = new Crowd(this.scene, this.pack, this.nav, () => [this.player.seat, ...[...this.remotes.values()].map((r) => r.sim.seat)]);
    void import('./prepare').then((m) => { if (this.disposed) return; this.making = m; this.scene.add(m.beerTap()); });
    this.crowd.onOrder = (o) => this.askOrder({ sim: o.simId, drink: o.drink.id });
    this.crowd.gate = () => this.stage.street.traffic.gate;
    
    await breathe();
    this.cat = new Stray(this.scene, this.pack, 'cat-ginger', CAT_HOLE_POS, CAT_ROAM);

    this.bikes = new Bikes(this.scene, this.pack); this.clickables.push(...this.bikes.list.map((b) => b.pick));
    this.clickables.push(...this.stage.street.traffic.picks);

    // Initialize room system
    this.roomManager = new RoomManager(this.scene, this.pack);
    this.portalManager = new PortalManager(this.scene);
    
    // Create room portals
    const portalConfigs: PortalConfig[] = [
      { position: { x: -20.5, z: 0 }, targetRoom: 'kitchen', label: 'Кухня', yaw: 0 },
      { position: { x: -20.5, z: 9 }, targetRoom: 'playroom', label: 'Ігрова кімната', yaw: 0 },
      { position: { x: -20.5, z: 20 }, targetRoom: 'billiards', label: 'Більярдна', yaw: 0 },
      { position: { x: -20.5, z: 33 }, targetRoom: 'arcade', label: 'Аркада', yaw: 0 },
    ];
    if (DRAFTS) portalConfigs.forEach(config => this.portalManager.addPortal(config));
    
    this.hints = new Hints(this.scene, this.pack);
    this.bind(); this.resize();
    loading.step('light'); await painted();
    // Only what the first picture needs: the driver compiles it in parallel while the loading screen still moves.
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.disposed) return;
    this.chores = this.warm();
    this.renderer.setAnimationLoop((t) => this.tick(t));
  }
  /** The bar's own upper floor and cellar, kept while the player is in a room of their own. */
  private mainInterior: InteriorConfig | null = null; private inRoom = false;
  /** Is the player in a room of a player (not the bar)? */
  get inPlayerRoom(): boolean { return this.inRoom; }
  /** Puts the player in a player's room (drawn as the upper floor, with its own colours), or back in the bar with `null`. Safe to call again for the same room: the drawing is rebuilt. */
  enterRoom(room: RoomView | null): void {
    if (!this.interior || (!room && !this.inRoom)) return;
    const base = this.mainInterior ?? (this.mainInterior = this.interior.config);
    // A player's room is drawn where the bar's upper floor is, but it is deeper: the street front and the hall below would stand inside it
    // (windows and a sign poking through the walls, their shadows on the wallpaper). Nothing outside the room is seen from it, so it is hidden.
    this.stage.street.root.visible = this.stage.room.root.visible = !room;
    if (room) {
      this.inRoom = true;
      this.interior.apply({ version: 2, floors: { ...base.floors, upper: room.style }, layouts: { ...base.layouts, upper: room.layout } }, ROOM_GRID); this.placeMirrors();
      this.changeFloor('upper', true);
    } else {
      this.inRoom = false; this.interior.apply(base); this.changeFloor('ground', true); this.placeMirrors();
    }
  }
  applyInteriorConfig(value: unknown): void {
    if (!this.interior) throw new Error('Interior is not ready');
    // The admin changed the bar's floors: a player in a room of their own sees them when they come back.
    if (this.inRoom) { this.mainInterior = sanitizeInteriorConfig(value); return; }
    this.interior.apply(this.mainInterior = sanitizeInteriorConfig(value)); this.placeMirrors();
    // The floors may have been redrawn under the player: walk on the new grid, and start from the stairs if the spot is now a wall or a table.
    if (this.currentFloor !== 'ground') {
      this.nav = navForFloor(this.currentFloor, this.stage.room.stage);
      if (!this.nav.isFree(this.player.pos.x, this.player.pos.z)) { this.player.stop(); this.player.place(landingFor(this.currentFloor), this.player.yaw); this.stage.snap = true; }
    }
  }
  /** Small jobs left for after the first picture, and the moment the next one may run: see `warm`. */
  private chores: (() => void)[] = []; private choreAt = 0;
  /** Resolves when the scene has really been drawn (twice: the first picture settles the camera). A hidden page draws nothing, so it does not wait for ever. */
  async shown(): Promise<void> { for (let i = 0; i < 2; i++) await painted(); }
  /** Prepares everything that the first picture did not need (the other floors, the back rooms) a few materials at a time while the game already runs, so nothing stalls later.
   *  Each batch is first handed to the driver, which compiles in parallel, and drawn into a single pixel a little later; the frame that follows covers it. */
  private warm(): (() => void)[] {
    const out: (() => void)[] = [], draws: (() => void)[] = [], later: (() => void)[] = [], groups = new Map<THREE.Material, THREE.Mesh>();
    const mats = (o: THREE.Mesh) => (Array.isArray(o.material) ? o.material : [o.material]);
    this.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as unknown as THREE.Points).isPoints || (o as unknown as THREE.Line).isLine) for (const m of mats(o as THREE.Mesh)) if (!groups.has(m)) groups.set(m, o as THREE.Mesh); });
    const keys = [...groups.keys()];
    // A bigger room has more lamps, and that means other shader programs. They are made against a stand-in for the scene, lit as that room will be: the real one keeps its light state, so no frame has to check every material again.
    const lit = (n: number): THREE.Scene => Object.assign(Object.create(this.scene) as THREE.Scene, { traverseVisible: (cb: (o: THREE.Object3D) => void) => {
      const was = this.stage.lamps.map((l) => l.visible); for (const l of this.stage.lamps) l.visible = l.userData.stage <= n;
      this.scene.traverseVisible(cb); this.stage.lamps.forEach((l, i) => { l.visible = was[i]; });
    } });
    const bigger = Array.from({ length: MAX_STAGE }, (_, i) => lit(i + 1));
    for (let i = 0; i < keys.length; i += WARM_BATCH) {
      const some = keys.slice(i, i + WARM_BATCH), batch = new Set(some);
      out.push(() => { for (const m of some) { const o = groups.get(m)!; if (o.parent) void this.renderer.compileAsync(o, this.camera, this.scene).catch(() => undefined); } });
      for (const room of bigger) later.push(() => { for (const m of some) { const o = groups.get(m)!; if (o.parent) void this.renderer.compileAsync(o, this.camera, room).catch(() => undefined); } });
      draws.push(() => this.drawOnce((o) => mats(o).some((m) => batch.has(m))));
    }
    return [...out, ...draws, ...later];
  }
  /** Draws the chosen things into one pixel, wherever they stand, and leaves everything as it was. */
  private drawOnce(chosen: (o: THREE.Mesh) => boolean): void {
    const was: [THREE.Object3D, boolean, boolean][] = [], r = this.renderer, size = r.getSize(new THREE.Vector2()), shadows = r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate = false; // the shadows are left for the real frame
    this.scene.traverse((o) => { if (!(o as THREE.Light).isLight) { was.push([o, o.visible, o.frustumCulled]); o.visible = !(o as THREE.Mesh).material || chosen(o as THREE.Mesh); o.frustumCulled = false; } });
    r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.setViewport(0, 0, 1, 1);
    try { r.render(this.scene, this.camera); } finally {
      r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y); r.shadowMap.needsUpdate = shadows;
      for (const [o, visible, culled] of was) { o.visible = visible; o.frustumCulled = culled; }
    }
  }

  private bind(): void {
    bindInput(this.renderer.domElement, { keys: this.keys, stage: this.stage, turn: (dx) => { this.player.yaw += dx; }, act: () => this.act(), key: (code) => { if (this.cityMode?.handleKey(code)) return; this.raid?.key(code); }, click: (x, y) => this.click(x, y), resize: () => this.resize(), singing: () => this.singing, aim: (phase, x, y) => this.aim(phase, x, y) }, this.off.signal);
  }
  private get camera() { return this.stage.camera; }
  private get outside() { return this.currentFloor === 'ground' && this.player.pos.z > OUT_Z; }
  private resize(): void { const w = this.el0.clientWidth, h = this.el0.clientHeight; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.cityMode?.resize(w, h); }

  private click(x: number, y: number): void {
    if (this.raidOn) return this.stage.eyes ? this.raid?.fireYaw(this.stage.heading) : this.raid?.fire(x, y);
    this.tapWall(x, y);
    if (this.death || this.staff || this.locked || this.passing || this.ride || this.pianoKeys.active || this.climb) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.el0.clientWidth) * 2 - 1, 1 - (y / this.el0.clientHeight) * 2), this.camera);
    const all = [...this.crowd.sims.values(), ...[...this.remotes.values()].map((r) => r.sim)].filter((s) => s.holder.visible && s.floor === this.currentFloor);
    const open = this.stage.room.stage, out = this.outside, pets = [...[this.player, ...all].flatMap((s) => (s.pet ? [s.pet.pick] : [])), ...(this.currentFloor === 'ground' && this.cat.out ? [this.cat.pet.pick] : [])];
    // The sliding wall hides whatever is behind it; the street wall stops everything else.
    const hit = ray.intersectObjects([...this.clickables, ...(this.currentFloor === 'maze' && this.maze ? this.maze.pickers : []), ...pets, ...all.map((s) => s.pick)], false).find(({ object: o, point }) => {
      if (o.userData.floorLayer && o.userData.floorLayer !== this.currentFloor) return false;
      if (o.userData.floorPick) return this.currentFloor === 'ground'
        ? (out ? point.z > OUT_Z : point.z < OUT_Z && (point.x > this.stage.room.left || point.z < -HALF_D)) || nearEntry(point.x) !== null
        : this.nav.isFree(point.x, point.z);
      if (this.currentFloor !== 'ground' && (o.userData.station || o.userData.seat || o.userData.mover || o.userData.slot || o.userData.door)) return false;
      if (o.userData.mover !== undefined) return !out && o.userData.mover <= open && this.stage.room.untidy;
      if (o.userData.bus !== undefined) return out && this.stage.street.traffic.boardable(o.userData.bus);
      if (o.userData.bike !== undefined) return out && !this.bikes.list[o.userData.bike].by;
      if (o.userData.seat) return o.userData.seat.stage <= open && (out ? o.userData.seat.z > OUT_Z : o.userData.seat.z < OUT_Z);
      return !o.userData.station || STATIONS.find((s) => s.id === o.userData.station)!.stage <= open;
    });
    this.cb.onMenu(null);
    if (!hit) return;
    const d = hit.object.userData, menu = (title: string, actions: [string, string][], run: (id: string) => void) => this.cb.onMenu({ x, y, title, actions, run });
    if (d.wall) return;
    if (this.armed && THEME.christmas && out && !this.riding) { this.throwAt(hit.point, d.sim !== undefined || d.pet !== undefined); return; }
    if (d.floorPortal) { if (this.inRoom) this.useStairs(menu); else this.toStairs(d.floorPortal as InteriorFloor); }
    else if (d.pump) this.pumpMenu(d.pump as string, Number(d.part ?? 0), menu);
    else if (d.mirror) this.mirrorMenu(menu);
    else if (d.mazeProp) this.mazeMachine(d.mazeProp as MazeProp, menu);
    else if (d.door) this.go(out ? { x: d.entry, z: 3.2 } : { x: d.entry, z: 6.9 });
    else if (d.bus !== undefined) menu('Автобус', [['ride', 'Поїхати безкоштовно']], () => this.boardBus(d.bus));
    else if (d.bike !== undefined) menu(this.bikes.list[d.bike].v.name, [['ride', 'Поїхати']], () => this.takeBike(this.bikes.list[d.bike]));
    else if (d.mover !== undefined) menu('Меблі зсунуті', [['tidy', 'Повернути стіл/стільці']], () => this.stage.room.tidy());
    else if (d.seat) { const s = d.seat as Seat; if (!this.crowd.occupied(s)) menu('Вільне місце', [['sit', 'Сісти']], () => this.sitDown(s)); }
    else if (d.station) {
      const st = STATIONS.find((s) => s.id === d.station)!;
      menu(st.title, st.actions, (id) => this.use(st, id));
    } else if (d.slot) menu('Реклама', [['ad', 'Роздивитися']], () => this.cb.onEvent({ type: 'ad', slot: d.slot }));
    else if (d.pet === 'stray') this.meetCat();
    else if (d.pet) {
      const pet = [this.player, ...all].find((s) => s.id === d.pet)!.pet!, mine = d.pet === this.player.id;
      menu(petName(pet.kind), mine ? [['stroke', 'Погладити'], ['feed', 'Погодувати']] : [['stroke', 'Погладити']], (id) => id === 'feed' ? this.cb.onEvent({ type: 'feed', target: d.pet }) : this.go(pet.pos, () => { this.player.yaw = Math.atan2(pet.pos.x - this.player.pos.x, pet.pos.z - this.player.pos.z); this.player.stroke(pet.pos.clone().setY(pet.pos.y + 0.32), 2.8); pet.cuddle(); this.needs = addNeeds(this.needs, { fun: 12, social: 4 }); }));
    } else if (d.sim) this.meet(all.find((s) => s.id === d.sim)!, menu);
    else if (THEME.christmas && out && !this.riding && d.floorPick) menu('Сніг', [['go', 'Іти сюди'], ['ball', 'Зліпити сніжку']], (id) => { if (id === 'ball') this.scoop(); else this.go(hit.point); });
    else { this.marker.position.set(hit.point.x, FLOOR_HEIGHT[this.currentFloor] + 0.04, hit.point.z); (this.marker.material as THREE.MeshBasicMaterial).opacity = 1; this.marker.visible = true; const end = out && !this.riding ? this.nav.edge(hit.point.x, hit.point.z, -0.1) : null; this.go(hit.point, end === null ? undefined : () => this.bump(end)); }
  }
  private useStairs(menu = (title: string, actions: [string, string][], run: (id: string) => void) => {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.cb.onMenu({ x: r.width / 2, y: r.height / 2, title, actions, run });
  }): void {
    if (!nearStairs(this.player.pos, this.currentFloor)) return;
    // In a room of one's own the stairs lead only back to the bar.
    if (this.inRoom) return menu('Кімната', [['exit', 'Вийти до бару']], () => this.cb.onEvent({ type: 'roomexit' }));
    const f = stairAt(this.player.pos, this.currentFloor);
    if (f) this.walkStairs(f.to);
  }
  /** A tap on a flight: from in front of it straight up or down, from further off the hero walks to its first step first. */
  private toStairs(to: InteriorFloor): void {
    const f = flightFrom(this.currentFloor, to);
    if (!f) return;
    if (stairAt(this.player.pos, this.currentFloor) === f) this.walkStairs(to); else this.go({ x: f.x, z: f.foot + 0.35 }, () => this.walkStairs(to));
  }
  /** The floor the player is walking the stairs to, while they walk. Nothing else can be done meanwhile. */
  private climb: InteriorFloor | null = null;
  /** Just came off the stairs with the key or stick still held: they do not take the hero again until it is let go. */
  private stairRest = false;
  /** The height of the last footstep heard on the stairs. */
  private stepHeard = 0;
  /** The hero walks the flight, the picture fades, and they come off the matching flight on the other floor. */
  private walkStairs(to: InteriorFloor): void {
    const from = this.currentFloor, trip = this.climb ? null : stairTrip(from, to);
    if (!trip) return;
    this.endWork(); this.player.stop(); this.walkingKeys = false; this.crossing = false; this.vel = { x: 0, z: 0 }; this.marker.visible = false; this.cb.onMenu(null);
    const out = flightFrom(from, to)!, back = flightFrom(to, from)!;
    this.climb = to; this.stairRest = true; this.stage.stairs = out; this.stepHeard = this.player.pos.y; knock();
    /** At the end of the flight the floors change in the same frame, with no veil: the hero keeps walking, on the matching coil or off the stairs onto the floor. */
    const arrive = async () => {
      this.rail = null;
      if (this.climb !== to) return;
      this.currentFloor = to; this.player.floor = to; this.nav = navForFloor(to, this.stage.room.stage); this.interior.setFloor(to); this.stage.setMood(to); this.stage.shadowDirty = true;
      this.stepHeard = trip.jump.y; this.stage.snap = true;
      if (trip.onto === 'floor') {
        // Upstairs or in the cellar: out of the flight onto the floor in front of it, free at once (keys still held do not take the flight again).
        this.climb = null; this.stage.stairs = null; this.player.unclimb(); this.player.railed = false; this.stairRest = true;
        this.changeFloor(to, true, true); this.player.yaw = 0;
        return;
      }
      this.player.pos.set(trip.jump.x, trip.jump.y, trip.jump.z);
      this.stage.stairs = back; this.stage.stairDir = -1;
      this.rail = { f: back, to, a: back.coil ? railAngle(back, trip.jump.x, trip.jump.z, (flightLength(back) - back.run) / back.coil.r) : flightLength(back), arriving: true, then: arrive };
      this.player.railed = true;
    };
    this.stage.stairDir = 1;
    this.rail = { f: out, to, a: railAngle(out, this.player.pos.x, this.player.pos.z, 0), arriving: false, then: arrive };
    this.player.railed = true;
  }
  /** The hero on a flight, walking freely: the stick moves them over the treads (kept inside the flight's width), their height follows from where
   *  they stand, the far end takes them to the next floor and stepping off the near end leaves. */
  private rail: { f: Flight; to: InteriorFloor; a: number; arriving: boolean; then: () => Promise<void> } | null = null;
  private driveRail(dt: number): void {
    const r = this.rail!, f = r.f, total = flightLength(f), p = this.player, ax = coilAxis(f);
    let x = this.stick.x, z = this.stick.y;
    for (const k of this.keys) if (KEYS[k]) { x += KEYS[k][0]; z += KEYS[k][1]; }
    const n = Math.hypot(x, z), push = Math.min(1, n), speed = STAIR_SPEED * (this.keys.has('Shift') ? 0.5 : Math.max(0.5, push));
    let nx = p.pos.x, nz = p.pos.z, dx = 0, dz = 0;
    const px = nx, pz = nz, pa = r.a, sPrev = ax && f.coil ? f.run + r.a * f.coil.r : r.a;
    if (n > 0.05) {
      // Forward is away from the stairs camera, which follows the hero round the coil.
      let h = this.stage.heading;
      if (ax && f.coil) {
        const rx = p.pos.x - ax.x, rz = p.pos.z - ax.z, R = Math.hypot(rx, rz) || 1, d = r.arriving ? -1 : 1;
        h = Math.atan2(d * 2.4 * ((f.coil.side * rz) / R) - 0.9 * (rx / R), d * 2.4 * ((-f.coil.side * rx) / R) - 0.9 * (rz / R));
      }
      const fz = z / n, fx = x / n;
      dx = Math.sin(h) * fz - Math.cos(h) * fx; dz = Math.cos(h) * fz + Math.sin(h) * fx;
      nx += dx * speed * dt; nz += dz * speed * dt;
      if (ax && f.coil) {
        // Pushing straight at the pillar (or the rim) slides: the part of the push that cannot go on is not lost, it turns the hero along the treads.
        const rx = p.pos.x - ax.x, rz = p.pos.z - ax.z, R = Math.hypot(rx, rz) || 1, er = { x: rx / R, z: rz / R }, et = { x: (f.coil.side * rz) / R, z: (-f.coil.side * rx) / R };
        const mx = dx * speed * dt, mz = dz * speed * dt, lo = f.coil.r - COIL_HALF + 0.14, hi = f.coil.r + COIL_HALF - 0.14;
        let mr = mx * er.x + mz * er.z, mt = mx * et.x + mz * et.z;
        if (R + mr < lo) { const lost = lo - (R + mr); mr = lo - R; mt += (Math.abs(mt) > 0.15 * Math.hypot(mx, mz) ? Math.sign(mt) : r.arriving ? -1 : 1) * lost; }
        else if (R + mr > hi) mr = hi - R;
        nx = p.pos.x + er.x * mr + et.x * mt; nz = p.pos.z + er.z * mr + et.z * mt;
      }
    }
    let s: number;
    if (ax && f.coil) {
      // Round a coil: stay between the pillar and the outer rim; the angle is followed round, turn after turn.
      let rx = nx - ax.x, rz = nz - ax.z, R = Math.hypot(rx, rz) || 1;
      const lo = f.coil.r - COIL_HALF + 0.14, hi = f.coil.r + COIL_HALF - 0.14, c = Math.min(hi, Math.max(lo, R));
      rx *= c / R; rz *= c / R; nx = ax.x + rx; nz = ax.z + rz;
      let da = Math.atan2(f.coil.side * rx, rz) - (r.a % (2 * Math.PI));
      while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      r.a += da; s = f.run + r.a * f.coil.r;
    } else { nx = Math.min(f.x + 0.5, Math.max(f.x - 0.5, nx)); s = f.foot - nz; r.a = s; }
    // Past the far end of the flight one has just come down, there is nothing: it is a wall.
    if (r.arriving && s > total - 0.05 && s > sPrev) { nx = px; nz = pz; r.a = pa; s = sPrev; }
    const m = flightAt(f, Math.min(total, Math.max(0, s)));
    p.pos.set(nx, m.y, nz);
    if (n > 0.05 && (dx || dz)) p.yaw = Math.atan2(dx, dz);
    p.animator.pose = n > 0.05 ? 'walk' : 'idle'; p.pace = n > 0.05 ? speed : 0;
    if (!r.arriving && s >= flightCut(f) - 0.05 && s > sPrev) return void r.then();
    if (s <= 0.02 && (r.arriving ? s < sPrev : dz > 0.3)) {
      // Off the first step: the floor is the hero's again, with the controls they were using. Coming down a coil, the foot is the end of the way: no need to turn round first.
      const to = r.to; this.rail = null; p.railed = false;
      if (r.arriving) { this.changeFloor(to, true, false); this.stage.snap = false; }
      else { this.climb = null; this.stage.stairs = null; this.stairRest = true; this.stage.snap = false; p.pos.y = FLOOR_HEIGHT[f.floor]; }
      if (!this.nav.isFree(p.pos.x, p.pos.z)) {
        // The treads reach a little further than the floor one can stand on: step out to the nearest free spot in front of them.
        let z = p.pos.z; while (z < f.foot + 1.6 && !this.nav.isFree(p.pos.x, z)) z += 0.05;
        p.place(this.nav.isFree(p.pos.x, z) ? { x: p.pos.x, z } : { x: f.x, z: f.foot + 0.9 }, p.yaw);
      }
      p.animator.pose = 'idle';
    }
  }
  /** A soft wooden tick every second step on the stairs. */
  private footsteps(): void {
    if (!this.climb) return;
    const y = this.player.pos.y;
    if (Math.abs(y - this.stepHeard) >= 0.3) { this.stepHeard = y; knock(); }
  }
  /** `place` false keeps the hero where they stand (they walked there by the stairs). */
  private changeFloor(floor: InteriorFloor, force = false, place = true): void {
    if ((floor === this.currentFloor && !force && !this.climb) || !ALL_FLOORS.includes(floor)) return;
    if (floor === 'maze') this.mazeNav(cellAt(MAZE_START.x, MAZE_START.z), true);
    if (this.climb) { this.climb = null; this.stage.stairs = null; this.player.unclimb(); }
    this.endWork(); this.player.stop(); this.walkingKeys = false; this.crossing = false; this.vel = { x: 0, z: 0 };
    this.currentFloor = floor; this.nav = navForFloor(floor, this.stage.room.stage);
    this.interior.setFloor(floor); this.stage.setMood(floor); this.mazeView(floor === 'maze');
    for (const [f, m] of this.mirrors) m.mirror.root.visible = f === floor && !(f === 'upper' && this.inRoom);
    if (this.pumpWorld) this.pumpWorld.root.visible = floor === 'basement';
    if (place) { this.player.setFloor(floor); this.player.place(landingFor(floor), this.player.yaw); } else { this.player.floor = floor; this.player.pos.y = FLOOR_HEIGHT[floor]; }
    this.marker.visible = false; this.stage.snap = place; this.stage.shadowDirty = true;
    if (floor === 'maze') this.player.yaw = MAZE_START.yaw;
  }
  // ---- Задзеркалля ----
  /** The maze's rooms and finds: loaded the first time somebody goes near a mirror, so the bar's first screen stays light. */
  private maze: MazeWorld | null = null;
  private mazeLoading: Promise<MazeWorld> | null = null;
  /** Today's seed (from the server) and the finds already gone, kept until the maze is loaded. */
  private mazeDaySeed = 0;
  private mazeGoneIds = new Set<string>();
  private loadMaze(): Promise<MazeWorld> {
    this.mazeLoading ??= Promise.all([import('./mazeworld'), this.mirrorsReady]).then(([{ MazeWorld, skyClouds }]) => {
      const maze = new MazeWorld(this.pack);
      this.stage.clouds = skyClouds(MAZE_Y + MAZE_H); this.stage.clouds.visible = this.stage.heaven; this.scene.add(this.stage.clouds);
      maze.onRoom = (c, kind) => this.cb.onEvent({ type: 'mazeRoom', i: c.i, j: c.j, kind });
      maze.setSeed(this.mazeDaySeed); for (const id of this.mazeGoneIds) maze.take(id);
      maze.root.add(this.mazeMirror.root); this.scene.add(maze.root);
      return (this.maze = maze);
    });
    return this.mazeLoading;
  }
  /** The room the maze's walking grid was last built round. */
  private mazeAt = '';
  /** Finds sent to the server and not answered yet, and those it refused for the day's limit (they glow on, but are not sent again). */
  private mazeAsked = new Set<string>();
  private mirrors = new Map<'upper' | 'basement', { mirror: Mirror; at: { x: number; z: number }; yaw: number; stand: { x: number; z: number } }>();
  private mazeMirror!: Mirror;
  /** The floor whose mirror the hero came through: «Повернутися» brings them out of it. */
  private mazeFrom: 'upper' | 'basement' | null = null;
  /** Which mirror the hero goes through: upstairs to heaven (the glass flashes sky blue), in the cellar to hell (it flashes red). */
  private glassTheme: 'heaven' | 'hell' | null = null;
  /** Going through a mirror: the hero is walked, nothing else moves them. */
  private passing = false;
  private veil: HTMLDivElement | null = null;
  /** Sends a pickup to the server; the hall sets it. */
  askFind: (id: string) => void = () => undefined;
  /** The beer pump (game/pump): what to do in the cellar goes to the server; what it says comes back through `setPump`. */
  askPump: (m: { do: 'take' } | { do: 'pick'; part: number } | { do: 'load' }) => void = () => undefined;
  private pumpWorld: PumpWorld | null = null;
  private pumpView: PumpView | null = null;
  /** The hall's pump as the server describes it; null when it works. The lift and the crates load after the first screen. */
  setPump(view: PumpView | null): void {
    const was = this.pumpView?.parts.filter((p) => p.state === 'mine').length ?? 0, now = view?.parts.filter((p) => p.state === 'mine').length ?? 0;
    this.pumpView = view; this.pumpWorld?.set(view, (c, r) => this.partSpot(c, r));
    if (now > was) pumpSound('part');
    if (view?.end === 'fixed') pumpSound('fixed'); else if (view?.end === 'failed') pumpSound('failed');
  }
  /** The nearest free place to the middle of a cellar cell, within the cell. */
  private partSpot(col: number, row: number): { x: number; z: number } {
    const at = cellarAt(col, row), nav = navForFloor('basement');
    for (const r of [0, 0.45, 0.9, 1.3]) for (let k = 0; k < (r ? 8 : 1); k++) {
      const x = at.x + Math.cos((k * Math.PI) / 4) * r, z = at.z + Math.sin((k * Math.PI) / 4) * r;
      if (nav.isFree(x, z)) return { x, z };
    }
    return at;
  }
  private pumpMenu(what: string, part: number, menu: (title: string, actions: [string, string][], run: (id: string) => void) => void): void {
    const v = this.pumpView;
    if (!v?.broken) return;
    const carried = v.parts.some((p) => p.state === 'mine');
    if (!v.joined) return menu(what === 'lift' ? 'Вантажний ліфт' : 'Деталь насоса', [['take', 'Взяти замовлення']], () => this.askPump({ do: 'take' }));
    if (what === 'lift' && carried) menu('Вантажний ліфт', [['load', 'Відправити ліфтом']], () => this.go(LIFT_STAND, () => { this.askPump({ do: 'load' }); pumpSound('lift'); }));
    else if (what === 'part') { const at = this.pumpWorld?.at(part); if (at) menu('Деталь насоса', [['pick', 'Взяти деталь']], () => this.go(at, () => this.askPump({ do: 'pick', part }))); }
  }
  private buildPump(): void {
    void import('./pump').then(({ PumpWorld }) => {
      const w = new PumpWorld(); this.pumpWorld = w; this.scene.add(w.root); this.clickables.push(...w.pickers);
      w.root.visible = this.currentFloor === 'basement'; w.set(this.pumpView, (c, r) => this.partSpot(c, r));
    });
  }
  get inMaze(): boolean { return this.currentFloor === 'maze'; }
  // ---- Рейд: the maze as a closed arena with a seed of its own ----
  private raidOn = false;
  private raidDoor = false;
  private legendNick: string | null = null;
  get inRaid(): boolean { return this.raidOn; }
  /** The raid seen through the hero's eyes (first person) instead of from above; kept between raids. */
  private raidEyes = (() => { try { return localStorage.getItem('bb-raid-eyes') === '1'; } catch { return false; } })();
  get raidEyesOn(): boolean { return this.raidEyes; }
  setRaidEyes(on: boolean): void {
    this.raidEyes = on;
    try { localStorage.setItem('bb-raid-eyes', on ? '1' : '0'); } catch { /* private mode */ }
    if (this.raidOn) this.stage.setFirst(on);
    dispatchEvent(new CustomEvent<boolean>('bb-raid-eyes', { detail: on }));
  }
  /** The fire button of the first-person panel: the way the eyes look. */
  raidFire(): void { if (this.raidOn && this.stage.eyes) this.raid?.fireYaw(this.stage.heading); }
  /** Into a raid's arena at the place the server gave (no mirror: the server moved the hero). */
  async enterRaid(r: { seed: number; x: number; z: number; yaw: number }): Promise<void> {
    this.raidOn = true;
    this.mazeDaySeed = r.seed; this.mazeGoneIds.clear(); this.mazeAsked.clear(); this.mazeAt = '';
    const maze = await this.loadMaze();
    if (!this.raidOn) return;
    maze.setBounded(true); maze.setSeed(r.seed); this.mazeMirror.root.visible = false;
    const [{ RaidSession }, { raidWalls }] = await Promise.all([import('./raid'), import('../game/raid/arena')]);
    this.raidWalls = raidWalls;
    if (!this.raidOn) return;
    this.raid?.dispose();
    this.raid = new RaidSession(r.seed, { scene: this.scene, camera: this.camera, el: this.el0, player: this.player, ask: (m) => this.askRaid(m), thrown: () => this.throwBombHand(), heading: () => (this.stage.eyes ? this.stage.heading : null), toggleView: () => this.setRaidEyes(!this.raidEyes), dry: () => this.gun?.dryFire() });
    this.cb.onMenu(null); this.changeFloor('maze', true);
    this.mazeNav(cellAt(r.x, r.z), true); this.spawnAt({ x: r.x, z: r.z }, r.yaw); this.stage.look(r.yaw); this.stage.snap = true;
    this.setRaidEyes(this.raidEyes);
  }
  /** Sends a raid request to the server; the hall sets it. */
  askRaid: (m: object) => void = () => undefined;
  /** What a raid adds to the scene and the controls: loaded when the first raid begins, so the first screen does not carry it. */
  private raid: RaidSession | null = null;
  /** The arena's walls (its rim shut); from the raid's own chunk, so the first screen does not carry them. */
  private raidWalls: ((seed: number, c: MazeCell) => ReturnType<typeof wallsOf>) | null = null;
  raidState(s: RaidSnap): void { this.raid?.state(s); this.gunSnap = s; }
  raidShot(s: RaidShotMsg): void {
    this.raid?.shot(s);
    if (Math.hypot(s.x - this.player.pos.x, s.z - this.player.pos.z) < 0.8) { this.gun?.fire(); this.player.kick(); return; }
    // Whoever fired is seen with the weapon for a few seconds: the nearest other body to where the shot began.
    let best: Sim | null = null, d = 0.8;
    for (const m of this.remotes.values()) { const e = Math.hypot(m.sim.pos.x - s.x, m.sim.pos.z - s.z); if (e < d) { d = e; best = m.sim; } }
    for (const g of this.crowd.sims.values()) { const e = Math.hypot(g.pos.x - s.x, g.pos.z - s.z); if (e < d) { d = e; best = g; } }
    if (best) { best.holdWeapon(s.w); best.kick(); this.gunned.set(best, performance.now() + 4000); }
  }
  /** Other bodies seen with a raid weapon, and until when. */
  private gunned = new Map<Sim, number>();
  raidLoot(id: string): void { this.raid?.loot(id); }
  raidPile(p: RaidPileMsg): void { this.raid?.pile(p); }
  /** A round match's ability button: the server casts it where the hero last aimed. */
  raidAbility(slot: 0 | 1): void { this.askRaid({ t: 'ra', slot, yaw: this.raid?.aimYaw() ?? this.player.yaw, d: 5 }); }
  /** Holding the plant or defuse button, or letting go (null). */
  raidHold(what: 'plant' | 'defuse' | null): void { this.askRaid({ t: 'rh', what }); }
  /** A panel button: reload, medkit, bomb or the other weapon. */
  raidAct(a: 'reload' | 'medkit' | 'bomb' | 'switch'): void { this.raid?.act(a); }
  raidNote(n: RaidNote): void { this.raid?.note(n); }
  raidBoom(b: RaidBoomMsg): void { this.raid?.bomb(b); }
  /** Out of the arena, back to the bar's floor; the bar's own maze seed follows from the server. */
  exitRaid(): void {
    if (!this.raidOn) return;
    this.raidOn = false;
    this.maze?.setBounded(false); this.mazeMirror.root.visible = true; this.mazeAt = '';
    this.raid?.dispose(); this.raid = null;
    if (this.raidEyes && !this.heldEyes) this.stage.setFirst(false);
    if (this.inMaze) this.changeFloor('ground', true);
  }
  /** Today's maze, as the server says (it changes at 06:00 Kyiv for everybody). */
  mazeSeed(seed: number): void {
    if (seed === this.mazeDaySeed) return;
    this.mazeDaySeed = seed; this.mazeGoneIds.clear(); this.maze?.setSeed(seed); this.mazeAsked.clear(); this.mazeAt = '';
    if (this.inMaze) this.leaveMaze();
  }
  /** Straight in, without a mirror (tests and the admin): the hero stands in the first room. */
  async enterMaze(): Promise<void> {
    if (!this.mazeDaySeed || this.inMaze) return;
    await this.loadMaze();
    this.cb.onMenu(null); this.changeFloor('maze', true); this.mazeMirror.reset();
    this.spawnAt(MAZE_START, MAZE_START.yaw); this.stage.look(0);
    this.cb.onEvent({ type: 'maze', on: true });
  }
  /** «Повернутися»: out of the mirror the hero came in by (a flash, they step out of the glass), or at the stairs if there is none. */
  async leaveMaze(): Promise<void> {
    if (!this.inMaze || this.passing) return;
    const from = this.mazeFrom, m = from ? this.mirrors.get(from) : null;
    if (!from || !m) { this.changeFloor('ground', true); this.cb.onEvent({ type: 'maze', on: false }); return; }
    this.passing = true; this.player.stop(); glassStep(false);
    await this.flash(true, 320);
    this.setTheme(null); this.changeFloor(from, true); this.mazeFrom = null;
    this.player.place({ x: m.at.x + Math.sin(m.yaw) * 0.05, z: m.at.z + Math.cos(m.yaw) * 0.05 }, m.yaw); this.stage.look(m.yaw);
    m.mirror.ripple(); this.cb.onEvent({ type: 'maze', on: false });
    await this.wait(60); void this.flash(false, 480); this.glassTheme = null;
    this.player.stroll([m.stand], () => { this.passing = false; });
  }
  /** Next to a friend in the maze (the server checked the friendship and sent where they stand). */
  mazeJump(x: number, z: number): void {
    if (!this.inMaze) return;
    this.player.stop(); this.maze?.recentre(); this.mazeNav(cellAt(x, z), true); this.spawnAt({ x, z }, this.player.yaw); this.stage.snap = true;
  }
  /** The server's answer to a pickup: kept, refused (it comes back, and may be tried again) or over the day's limit (it stays, and is not sent again). */
  mazeAnswer(id: string, state: 'ok' | 'no' | 'limit'): void {
    if (state === 'ok') return;
    this.maze?.back(id);
    if (state === 'no') setTimeout(() => this.mazeAsked.delete(id), 4000);
  }
  /** Where the hero is in the maze, and which way the camera looks (radians, 0 = +z), for the friends' arrows. */
  mazeWhere(): { i: number; j: number; yaw: number } | null {
    if (!this.inMaze) return null;
    const c = cellAt(this.player.pos.x, this.player.pos.z), d = this.stage.camera.getWorldDirection(new THREE.Vector3());
    return { i: c.i, j: c.j, yaw: Math.atan2(d.x, d.z) };
  }
  /** Somebody in the hall took a rare find: gone for everybody. */
  mazeGone(id: string): void { this.mazeGoneIds.add(id); this.maze?.take(id); }
  private mazeView(on: boolean): void {
    this.maze?.show(on); this.back.root.visible = this.interior.root.visible = this.doors.root.visible = !on;
    this.stage.mazeSeed = this.mazeDaySeed;
    this.stage.setMaze(on && this.maze ? this.maze.fogColor(cellAt(MAZE_START.x, MAZE_START.z)) : null);
    if (on) this.mazeAt = '';
  }
  /** The walking grid round room `c`, as far as people are seen: walls and furniture come from the seed. */
  private mazeNav(c: MazeCell, now = false): void {
    const k = `${c.i},${c.j}`, [ai, aj] = this.mazeAt ? this.mazeAt.split(',').map(Number) : [NaN, NaN];
    // It reaches 3.5 rooms each way, so it is built again only two rooms on (a tap lands at most about 3 rooms away, in the fog).
    if (k === this.mazeAt || (!now && Math.max(Math.abs(c.i - ai), Math.abs(c.j - aj)) < 2)) return;
    this.mazeAt = k;
    const r = 3.5 * MAZE_CELL, { x, z } = cellCenter(c), seed = this.mazeDaySeed, walls = new Map<string, ReturnType<typeof wallsOf>>();
    // Each room's walls are worked out once for the whole grid, not once for every one of its cells.
    const blocked = (px: number, pz: number) => {
      const at = cellAt(px, pz), key = `${at.i},${at.j}`;
      let w = walls.get(key);
      if (!w) { w = this.raidOn && this.raidWalls ? this.raidWalls(seed, at) : wallsOf(seed, at); walls.set(key, w); }
      return w.some((q) => Math.abs(px - q.x) < q.w / 2 + 0.2 && Math.abs(pz - q.z) < q.d / 2 + 0.2);
    };
    const nav = new NavGrid(x - r, x + r, z - r, z + r, [], 0.2, { wall: blocked, pockets: false });
    setMazeNav(nav);
    if (this.inMaze) this.nav = nav;
  }
  /** Per frame in the maze: rooms round the hero, the grid, the fog's colour, finds underfoot, and only nearby people. */
  private mazeFrame(dt: number, t: number): void {
    const p = this.player.pos, c = cellAt(p.x, p.z);
    const maze = this.maze;
    if (!maze) return;
    const building = maze.update(dt, p, t);
    // The mirror the hero stepped out of fades once they have walked away from it.
    if (!this.passing && !this.mazeMirror.gone && Math.hypot(p.x - MAZE_MIRROR.x, p.z - MAZE_MIRROR.z) > 1.4) this.mazeMirror.vanish();
    this.mazeMirror.update(dt, p, CALM());
    if (this.climb) return;
    // The walking grid covers 3.5 rooms each way, so it can wait a frame or two for the rooms: never both in one frame.
    if (!building) this.mazeNav(c);
    if (this.stage.maze) this.stage.setMaze(maze.fogColor(c));
    const f = maze.near(p);
    this.raid?.update(dt, t);
    if (f && !maze.taken.has(f.id) && !this.mazeAsked.has(f.id)) { this.mazeAsked.add(f.id); maze.take(f.id); this.askFind(f.id); this.cb.onEvent({ type: 'mazeFind', id: f.id, kind: f.kind }); }
    for (const r of this.remotes.values()) if (r.sim.floor === 'maze') r.sim.holder.visible = !r.away && nearRooms(cellAt(r.sim.pos.x, r.sim.pos.z), c);
  }
  /** The mirrors into Задзеркалля: upstairs and in the cellar, backs to a wall near the stairs; and the one in the maze's first room. */
  /** The mirrors load after the first screen (none is on the ground floor); the maze waits for them. */
  private mirrorsReady: Promise<void> = Promise.resolve();
  private buildMirrors(): void {
    this.mirrorsReady = import('./mirror').then(({ Mirror }) => this.makeMirrors(Mirror));
  }
  private makeMirrors(Mirror: typeof import('./mirror').Mirror): void {
    for (const floor of ['upper', 'basement'] as const) {
      const mirror = new Mirror();
      const label = sign('ЗАДЗЕРКАЛЛЯ', 1.2, 0.26); label.position.set(0, 2.5, 0.03); mirror.root.add(label);
      const pick = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.set(0, 1.15, 0.1); pick.userData = { mirror: floor, floorLayer: floor }; mirror.root.add(pick);
      mirror.root.visible = floor === this.currentFloor;
      this.scene.add(mirror.root); this.clickables.push(pick);
      this.mirrors.set(floor, { mirror, at: { x: 0, z: 0 }, yaw: 0, stand: { x: 0, z: 0 } });
    }
    this.placeMirrors();
    this.mazeMirror = new Mirror(false);
    this.mazeMirror.root.position.set(MAZE_MIRROR.x, MAZE_Y, MAZE_MIRROR.z);
  }
  /** Stands each mirror at its wall; again whenever the floors' layout changes (an admin's plan, a player's room upstairs). */
  private placeMirrors(): void {
    for (const [floor, m] of this.mirrors) {
      const { yaw, ...at } = mirrorAt(floor);
      m.at = at; m.yaw = yaw; m.stand = { x: at.x + Math.sin(yaw) * 1.1, z: at.z + Math.cos(yaw) * 1.1 };
      m.mirror.root.position.set(at.x, FLOOR_HEIGHT[floor], at.z); m.mirror.root.rotation.y = yaw;
    }
  }
  private nearMirror(): boolean {
    const f = this.currentFloor, m = f === 'upper' || f === 'basement' ? this.mirrors.get(f) : null;
    return !!m && m.mirror.root.visible && Math.hypot(this.player.pos.x - m.stand.x, this.player.pos.z - m.stand.z) < 1.8;
  }
  private mirrorMenu(menu: (title: string, actions: [string, string][], run: (id: string) => void) => void): void {
    const f = this.currentFloor, m = f === 'upper' || f === 'basement' ? this.mirrors.get(f) : null;
    if (!m || !m.mirror.root.visible || f === 'ground' || f === 'maze') return;
    void this.loadMaze().catch(() => { this.mazeLoading = null; });
    menu('Дзеркало', [['go', 'Увійти в Задзеркалля']], () => this.go(m.stand, () => void this.stepIn(f)));
  }
  /** A white flash over the scene while the hero goes through the glass; with reduced motion it is a cut. */
  private flash(on: boolean, ms: number, dark = false): Promise<void> {
    const calm = CALM();
    if (!this.veil) {
      this.veil = document.createElement('div');
      Object.assign(this.veil.style, { position: 'absolute', inset: '0', opacity: '0', pointerEvents: 'none', zIndex: '5' });
      this.el0.append(this.veil);
    }
    if (on) this.veil.style.background = dark ? '#000' : this.glassTheme === 'hell' ? 'radial-gradient(circle, #ff5a2a 0%, #6a0d08 60%, #140202 100%)' : this.glassTheme === 'heaven' ? 'radial-gradient(circle, #ffffff 0%, #d8eeff 55%, #9fcdf5 100%)' : 'radial-gradient(circle, #ffffff 0%, #e8f6ff 60%, #cfe6f5 100%)';
    this.veil.style.transition = calm ? 'none' : `opacity ${ms}ms ease-in-out`;
    this.veil.style.opacity = on ? '1' : '0';
    return new Promise((r) => setTimeout(r, calm ? 0 : ms));
  }
  /** Into the mirror: the hero walks into the glass, it ripples, a flash, and they step out of the mirror in the maze's first room. */
  private async stepIn(from: 'upper' | 'basement'): Promise<void> {
    const m = this.mirrors.get(from);
    if (!m || this.passing || !this.mazeDaySeed || this.inMaze) return;
    const loading = this.loadMaze();
    this.passing = true; this.cb.onMenu(null); this.player.stop();
    this.player.place(m.stand, m.yaw + Math.PI);
    this.glassTheme = from === 'basement' ? 'hell' : 'heaven';
    m.mirror.ripple(); glassStep(true);
    this.player.stroll([{ x: m.at.x + Math.sin(m.yaw) * 0.05, z: m.at.z + Math.cos(m.yaw) * 0.05 }]);
    await this.wait(500); await this.flash(true, 380);
    // The maze's code is usually here already (it starts loading when the mirror's menu opens); a failed load leaves the hero at the mirror.
    if (!(await loading.then(() => true, () => false))) { this.mazeLoading = null; void this.flash(false, 300); this.player.place(m.stand, m.yaw); this.passing = false; return; }
    this.mazeFrom = from;
    this.setTheme(from === 'basement' ? 'hell' : 'heaven'); this.changeFloor('maze', true);
    this.mazeMirror.reset(); this.mazeMirror.ripple();
    this.player.place({ x: MAZE_MIRROR.x, z: MAZE_MIRROR.z + 0.1 }, 0); this.stage.look(0);
    this.cb.onEvent({ type: 'maze', on: true });
    await this.wait(60); void this.flash(false, 520);
    this.player.stroll([{ x: MAZE_START.x, z: MAZE_START.z }], () => { this.passing = false; });
  }
  /** The maze as heaven or hell (or neither, on leaving): the rooms are built again in its colours, and the light, the sky and the shades follow. */
  private setTheme(t: 'heaven' | 'hell' | null): void { if (this.maze && t) this.maze.theme = t; this.stage.heaven = t === 'heaven'; this.stage.hell = t === 'hell'; }
  private wait(ms: number): Promise<void> { return new Promise((r) => setTimeout(r, ms)); }
  /** A machine in a maze room: the same game as in the bar. */
  private mazeMachine(p: MazeProp, menu: (title: string, actions: [string, string][], run: (id: string) => void) => void): void {
    if (!p.act || !p.spot) return;
    const name: Record<NonNullable<MazeProp['act']>, [string, string]> = { catch: ['Автомат «Вишнепад»', 'Грати'], snake: ['Автомат «Змійка»', 'Грати'], pinball: ['Пінбол', 'Грати'], dice: ['Кості', 'Кинути кості'], piano: ['Рояль', 'Грати на роялі'] };
    const spot = p.spot, act = p.act;
    menu(name[act][0], [[act, name[act][1]]], () => this.go(spot, () => { this.player.yaw = spot.yaw; this.doStation(act, spot); }));
  }
  // ---- the bus ----
  /** On the bus: the stop it left from, and when it leaves and arrives by the timetable (server ms). Nobody controls anything until it ends. */
  private ride: { from: number; depart: number; arrive: number } | null = null;
  /** The inside of the bus, drawn instead of the street during a ride; built on the first ride. */
  private cabin: BusCabin | null = null;
  /** Tapped the bus: walk to its doors, then get on. */
  private boardBus(stop: number): void {
    this.go({ x: STOPS[stop].doors.x, z: STOPS[stop].doors.z }, () => {
      if (!this.stage.street.traffic.boardable(stop)) return this.cb.onHint('Автобус уже поїхав. Зачекайте наступний');
      this.startRide(stop);
    });
  }
  /** Walked through the open doors of a waiting bus: that is getting on too. */
  private stepOnBus(): void {
    if (this.ride || !this.outside || !(this.player.moving || this.walkingKeys)) return;
    const traffic = this.stage.street.traffic, p = this.player.pos;
    STOPS.forEach((st, stop) => {
      if (this.ride || !traffic.boardable(stop) || Math.hypot(p.x - st.doors.x, p.z - st.doors.z) > 0.55) return;
      // Facing the road (the bus), not walking past the stop or away from it.
      const toBus = st.dir < 0 ? 1 : -1;
      if (Math.cos(this.player.yaw) * toBus > 0.3) this.startRide(stop);
    });
  }
  private startRide(stop: number): void {
    const traffic = this.stage.street.traffic;
    this.player.stop(); this.walkingKeys = false; this.crossing = false; this.vel = { x: 0, z: 0 }; this.cb.onMenu(null); this.marker.visible = false;
    const { depart } = busAt(serverNow());
    traffic.board(stop); this.ride = { from: stop, depart, arrive: arrivalOf(depart) }; this.player.holder.visible = false; this.stage.shot = 'bus'; this.stage.snap = true;
    // The cabin's code loads on the first ride; until then (a moment) the street is shown from the bus shot.
    if (this.cabin) this.cabin.open(); else void import('./busride').then(({ BusCabin: C }) => { if (this.disposed) return; this.cabin ??= new C(this.pack); if (this.ride) this.cabin.open(); });
    this.cb.onEvent({ type: 'bus', on: true, from: STOPS[stop].name, to: STOPS[1 - stop].name, depart: this.ride.depart, arrive: this.ride.arrive });
  }
  /** Step off while the doors are still open: back onto the same stop. Once the bus has left, it goes to the end of the ride. */
  leaveBus(): void {
    const r = this.ride;
    if (!r || serverNow() >= r.depart || !boardingOpen(serverNow())) return;
    this.stage.street.traffic.alight();
    this.stepOut(r.from);
  }
  /** The bus has arrived at the other stop by the timetable: step out of it. */
  private endRide(): void {
    const r = this.ride;
    if (!r) return;
    this.stage.street.traffic.arrive(1 - r.from);
    this.stepOut(1 - r.from);
  }
  private stepOut(stop: number): void {
    const st = STOPS[stop];
    this.ride = null;
    this.player.place({ x: st.doors.x, z: st.doors.z }, st.dir > 0 ? Math.PI : 0); this.player.holder.visible = true; this.player.stop();
    this.stage.shot = 'follow'; this.stage.snap = true; this.prevPos.copy(this.player.pos);
    this.cb.onEvent({ type: 'bus', on: false });
  }
  // ---- bicycles ----
  private get riding(): Bike | undefined { return this.bikes?.of('me'); }
  /** What the server says about a bicycle. */
  bike(b: BikeState): void { this.bikes?.set(b); }
  private takeBike(b: Bike): void {
    this.getOff();
    const side = Math.cos(b.yaw) * (this.player.pos.x - b.x) - Math.sin(b.yaw) * (this.player.pos.z - b.z) < 0 ? -0.5 : 0.5;
    this.go({ x: b.x + Math.cos(b.yaw) * side, z: b.z - Math.sin(b.yaw) * side }, () => { if (!b.by) { this.cig?.toss('street'); this.player.yaw = b.yaw; this.askBike({ on: b.id }); } });
  }
  /** Leaves the bicycle right here, for whoever wants it next. */
  private getOff(): void {
    const b = this.riding, p = this.player;
    if (!b) return;
    const at = { x: p.pos.x, z: p.pos.z, yaw: p.yaw };
    this.askBike(at); Object.assign(b, parkAt(this.nav, at), { yaw: at.yaw, by: null });
    p.ride(null); p.stop(); p.pace = 0; this.vel = { x: 0, z: 0 };
    for (const s of [0.55, -0.55]) { const x = at.x + Math.cos(at.yaw) * s, z = at.z - Math.sin(at.yaw) * s; if (this.nav.isFree(x, z) && z > RIDE_Z) { p.place({ x, z }, at.yaw); break; } }
  }
  /** Public exit hook used by CityRideHud's exit button. */
  exitCity(): void { void this.doExitCity(); }
  /** Retry a failed city tile (called from CityRideHud). */
  retryTile(tz: number, tx: number): void { this.cityMode?.retry(tz, tx); }

  // ---- perf-harness helpers (staging / dev builds only) ----------------------

  /** Enter city-ride mode without riding to the barrier.  For the perf harness. */
  enterCityDev(): void { if (!this.cityOn) this.cityOn = true; if (!this.cityMode && !this.cityEntering) void this.enterCity(false); }
  /** Teleport the city rider to world-space (x, z).  For the perf harness. */
  teleportRider(x: number, z: number): void { this.cityMode?.setRiderPos(x, z); }
  /** Number of fully-loaded city tiles.  For the perf harness. */
  cityLoadedTileCount(): number { return this.cityMode?.loadedTileCount ?? 0; }
  /** Number of city tiles still loading.  For the perf harness. */
  cityInflightTileCount(): number { return this.cityMode?.inflightTileCount ?? 0; }

  /** What the ride's instruments need, every frame; null outside the city. */
  get city(): CityMode['ride'] | null { return this.cityMode?.ride ?? null; }
  /** The speed-up button of the ride. */
  dashHeld = false;
  /** The buttons for the height of the flight: 1 up, -1 down. */
  lift = 0;

  private async enterCity(intro = true): Promise<void> {
    if (this.cityEntering || this.cityMode) return;
    this.cityEntering = true;
    this.cityFrom = { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw };
    // Clear any stale bar hint immediately (100 ms local response).
    this.cb.onHint('');
    // Barrier ripple + sound first (100 ms response), then veil.
    this.bump(this.player.yaw);
    cityConfirm();
    await this.flash(true, 300);
    if (this.disposed) { this.cityEntering = false; return; }
    // The city code (tiles, ride, meshes) loads only when a player breaks the barrier, so the first screen does not carry it.
    const { CityMode } = await import('./cityMode');
    if (this.disposed) { this.cityEntering = false; return; }
    const { clientWidth: w, clientHeight: h } = this.el0;
    this.cityMode = new CityMode(w / h, this.stage.outside, this.pack, this.riding && kindOf(this.riding.id)); this.dashHeld = false; this.lift = 0; if (intro) this.cityMode.ride.startIntro();
    // Reparent the player's holder into the city scene so the real hero appears on the bike.
    this.cityMode.attachHero(this.player.holder, this.scene);
    this.cityMode.onExit(() => void this.doExitCity());
    this.cityMode.onState((s) => {
      const failed = s.failedTiles.length;
      if (failed > this.cityPrevFailed) cityFail();
      this.cityPrevFailed = failed;
      this.cb.onEvent({ type: 'cityRide', ...s });
    });
    let working = 0;
    this.cityMode.onBoost((active, taken) => {
      if (taken) cityBoost(); else if (active.length < working) cityBoostEnd();
      working = active.length;
      this.cb.onEvent({ type: 'cityBoosts', active });
    });
    this.cityMode.onBoundary(() => {
      cityBoundary();
      if (this.cityMode) this.cb.onEvent({ type: 'cityRide', ...this.cityMode.rideState, atBoundary: true });
    });
    this.cityMode.resize(w, h);
    this.cb.onEvent({ type: 'city', on: true });
    void this.flash(false, 500);
    this.cityEntering = false;
  }

  private async doExitCity(): Promise<void> {
    if (!this.cityMode || this.cityExiting) return;
    this.cityExiting = true;
    cityConfirm();
    await this.flash(true, 300, true);
    const mode = this.cityMode;
    this.cityMode = null;
    // Restore hero to bar scene before dispose() clears the city scene.
    mode.detachHero(this.scene);
    mode.dispose();
    this.cityPrevFailed = 0;
    // Back where the wall was broken through, a step inside and facing the bar.
    this.player.stop(); this.player.pace = 0;
    const back = outOfCity(this.nav, this.cityFrom); this.player.pos.set(back.x, 0, back.z); this.player.yaw = back.yaw; // y is managed by Sim.update floor snap
    this.stage.look(back.yaw + Math.PI);
    this.wasOut = true; // prevent spurious bar-enter event from city coordinate mismatch
    this.cb.onEvent({ type: 'city', on: false });
    if (!this.disposed) void this.flash(false, 300, true);
    this.cityExiting = false;
  }

  /** A bicycle turns in an arc and rolls on for a moment. `push` is how hard the player pedals. */
  private pedal(dt: number, dx: number, dz: number, push: number): void {
    const p = this.player, x = p.pos.x, z = p.pos.z, off = push ? Math.atan2(Math.sin(Math.atan2(dx, dz) - p.yaw), Math.cos(Math.atan2(dx, dz) - p.yaw)) : 0, turn = 3.4 * dt;
    const yaw = p.yaw + Math.max(-turn, Math.min(turn, off)), want = (this.riding?.v.top ?? RIDE) * push * (Math.abs(off) > 1.2 ? 0.35 : 1);
    let v = p.pace + Math.max(-9 * dt, Math.min(5 * dt, want - p.pace));
    p.step(this.nav, Math.sin(yaw), Math.cos(yaw), v * dt);
    if (p.pos.z < RIDE_Z) p.pos.z = Math.max(z, RIDE_Z);
    // The invisible wall at the end of the street: a rider who rides into it at speed breaks through into the city.
    if (this.cityOn && !this.cityMode && !this.cityEntering && this.outside && v > 3) {
      const e = this.nav.edge(p.pos.x + Math.sin(yaw) * 0.3, p.pos.z + Math.cos(yaw) * 0.3);
      if (e !== null && Math.sin(yaw) * Math.sin(e) + Math.cos(yaw) * Math.cos(e) > 0.6) void this.enterCity();
    }
    // Against a wall or a tree the bicycle stops.
    if (dt > 0) v = Math.min(v, Math.hypot(p.pos.x - x, p.pos.z - z) / dt + 0.6);
    p.yaw = yaw; p.speed = p.pace = v;
  }
  private meetCat(): void {
    const r = this.el0, cat = this.cat;
    this.cb.onMenu({ x: r.clientWidth / 2, y: r.clientHeight / 2, title: petName(cat.pet.kind), actions: [['stroke', 'Погладити'], ['feed', 'Погодувати']], run: (id) => (id === 'feed' ? this.cb.onEvent({ type: 'feed', target: 'stray' }) : this.strokeCat()) });
  }
  private petOf(target: string): Pet | null { return target === 'stray' ? (this.cat.out ? this.cat.pet : null) : target === this.player.id ? this.player.pet : null; }
  /** Seconds before this pet will eat again: 0 when it may, -1 when it is not around. */
  feedWait(target: string): number { const pet = this.petOf(target); return pet ? pet.appetite.wait : -1; }
  /** The server has taken a portion of food: walk up to the pet and let it eat. */
  feedPet(target: string): void {
    const pet = this.petOf(target);
    if (!pet || !pet.appetite.feed()) return;
    if (target === 'stray') this.cat.cuddle();
    const c = pet.pos, d = Math.hypot(this.player.pos.x - c.x, this.player.pos.z - c.z) || 1, k = 0.6 / d;
    this.go({ x: c.x + (this.player.pos.x - c.x) * k, z: c.z + (this.player.pos.z - c.z) * k }, () => {
      // Bend down and put the bowl in front of the pet's nose, between it and the player; it eats once the bowl is down.
      const me = this.player.pos, dd = Math.hypot(me.x - c.x, me.z - c.z) || 1, bowl = { x: c.x + ((me.x - c.x) / dd) * 0.3, z: c.z + ((me.z - c.z) / dd) * 0.3 };
      this.player.yaw = Math.atan2(bowl.x - me.x, bowl.z - me.z); this.player.stroke(new THREE.Vector3(bowl.x, c.y + 0.06, bowl.z), 1.4);
      pet.serve(bowl, 0.7); this.needs = addNeeds(this.needs, FEED_NEEDS);
    });
  }
  private strokeCat(): void {
    const c = this.cat.pet.pos, d = Math.hypot(this.player.pos.x - c.x, this.player.pos.z - c.z) || 1, k = 0.6 / d;
    this.cat.cuddle();
    this.go({ x: c.x + (this.player.pos.x - c.x) * k, z: c.z + (this.player.pos.z - c.z) * k }, () => {
      this.player.yaw = Math.atan2(c.x - this.player.pos.x, c.z - this.player.pos.z); this.player.stroke(c.clone().setY(0.28), 2.8);
      this.cat.cuddle(); this.needs = addNeeds(this.needs, { fun: 15, social: 5 });
    });
  }
  private meet(sim: Sim, menu: (title: string, actions: [string, string][], run: (id: string) => void) => void): void {
    const i = this.crowd.keepers.indexOf(sim), real = this.remotes.has(sim.id);
    if (i === 0 && this.crowd.barman.duty !== 'duty') return menu(sim.appearance.name, [['talk', 'Побалакати'], ['wave', 'Помахати']], (id) => { if (id === 'wave') { this.player.yaw = this.facing(sim); this.player.act('wave', 2.5); } else this.approach(sim, () => this.talk(sim)); });
    if (i >= 0) { const s = STATIONS.find((x) => x.id === `bar${i}`)!.spot; return menu(`За стійкою ${sim.appearance.name}`, [['order', 'Замовити напій'], ['talk', 'Побалакати']], (id) => this.go(s, () => { this.player.yaw = s.yaw; if (id === 'order') this.doStation('order'); else this.talk(sim); })); }
    const acts: [string, string][] = real ? [['profile', 'Профіль'], ['aura', '+1 аура'], ['wave', 'Помахати'], ['games', 'Грати разом'], ['mute', 'Вимкнути або ввімкнути голос']] : [['talk', 'Поговорити'], ['games', 'Грати разом'], ['wave', 'Помахати']];
    if (!real) acts.push(['treat', 'Пригостити']);
    menu(sim.appearance.name, acts, (id) => {
      if (id === 'wave') { this.player.yaw = this.facing(sim); this.player.act('wave', 2.5); this.needs = addNeeds(this.needs, { social: 4 }); return; }
      if (id === 'aura' || id === 'mute' || id === 'profile') return this.cb.onEvent({ type: id, simId: sim.id });
      // Every game for two is under one button; a computer guest is walked up to first.
      if (id === 'games' && real) return this.cb.onEvent({ type: 'games', simId: sim.id, name: sim.appearance.name, real });
      this.approach(sim, () => {
        if (id === 'treat') this.cb.onEvent({ type: 'treat', simId: sim.id }); else if (id === 'games') this.cb.onEvent({ type: 'games', simId: sim.id, name: sim.appearance.name, real }); else this.talk(sim);
      });
    });
  }
  /** Uses what the hint points at: at once when there is one thing to do, otherwise through the wheel. */
  act(): void {
    if (this.cityMode) return this.cityMode.ride.use();
    if (this.pianoKeys.active || this.climb || this.passing) return;
    if (this.riding) return this.getOff();
    if (this.hints?.focus || nearStairs(this.player.pos, this.currentFloor) || this.nearMirror()) this.bare?.reach();
    const f = this.hints?.focus, r = this.renderer.domElement.getBoundingClientRect(), x = r.width / 2, y = r.height / 2;
    if (nearStairs(this.player.pos, this.currentFloor)) return this.useStairs((title, actions, run) => this.cb.onMenu({ x, y, title, actions, run }));
    if (this.nearMirror()) return this.mirrorMenu((title, actions, run) => this.cb.onMenu({ x, y, title, actions, run }));
    if (!f && this.lighterHere()) return this.toggleLighter();
    if (!f) return;
    const menu = (title: string, actions: [string, string][], run: (id: string) => void) => this.cb.onMenu({ x, y, title, actions, run });
    if ('pet' in f) this.strokeCat();
    else if ('bike' in f) this.takeBike(f.bike);
    else if ('sim' in f) this.meet(f.sim, menu);
    else if (f.station.actions.length === 1) this.use(f.station, f.station.actions[0][0]);
    else menu(f.station.title, f.station.actions, (id) => this.use(f.station, id));
  }
  /** First person: the phone (while the call or the app is open) or the lighter (while it is lit) in the right hand, seen through the hero's eyes. */
  private heldHandUpdate(dt: number): void {
    const pose = this.player.animator.pose, free = this.stage.eyes && !this.ride && !this.cig && !this.glass;
    const want = !free ? '' : pose === 'phone' ? 'phone' : this.lighter.on && this.lighterKind ? `lighter:${this.lighterKind}:${this.lighterLevel}` : '';
    if (want && this.held?.key !== want && this.heldLoading !== want) {
      this.heldLoading = want;
      void import('./heldHand').then(({ HeldHand: H }) => {
        if (this.heldLoading !== want) return;
        this.held?.hand.dispose();
        const [kind, fire, level] = want.split(':');
        this.held = { key: want, hand: new H(this.player.appearance, kind === 'phone' ? { kind: 'phone' } : { kind: 'lighter', fire: fire as Lighter, level: Number(level) }) };
        this.scene.add(this.held.hand.group);
      });
    }
    if (!want) this.heldLoading = '';
    this.bareHandsUpdate(dt, free && !want && !this.held?.hand.group.visible);
    const h = this.held;
    if (!h) return;
    const on = h.key === want && !!want;
    h.hand.update(dt, this.camera, on, true, this.player.moving || this.walkingKeys);
    // The lit lighter's light follows the flame in the hand.
    if (on && h.hand.flame && h.hand.flame.visible) { h.hand.flame.getWorldPosition(this.spot); this.lighter.flame.position.copy(this.spot); this.lighter.light.position.copy(this.spot).y += 0.15; this.lighter.flame.visible = false; }
    if (!on && !want) { h.hand.dispose(); this.held = null; }
  }
  /** The bomb's throw in the hero's own hand (first person only): loaded the first time, played once per throw. */
  private throwBombHand(): void {
    if (!this.stage.eyes) return;
    if (this.bombHand) { if (!this.bombHand.busy) this.bombHand.throwIt(); return; }
    if (this.bombLoading) return;
    this.bombLoading = true;
    void import('./bombHand').then(({ BombHand: B }) => { this.bombLoading = false; if (!this.raidOn || this.bombHand) return; this.bombHand = new B(this.player.appearance); this.scene.add(this.bombHand.group); this.bombHand.throwIt(); });
  }
  /** In a raid, through the hero's eyes: the drawn weapon in both hands, kicking on a shot and working on a reload. */
  private weaponHandUpdate(dt: number): void {
    const snap = this.gunSnap, on = this.raidOn && this.stage.eyes && !!snap?.alive, w = snap?.w ?? 'pistol';
    if (on && this.gun?.weapon !== w && this.gunLoading !== w) {
      this.gunLoading = w;
      void import('./weaponHand').then(({ WeaponHand: W }) => {
        if (this.gunLoading !== w) return;
        this.gun?.dispose(); this.gun = new W(this.player.appearance, w); this.scene.add(this.gun.group); this.gunLoading = '';
      });
    }
    this.bombHand?.update(dt, this.camera);
    // The body in third person: the weapon in the hands, raised while it stands (the others for a few seconds after a shot).
    const me = this.player, anim = me.animator;
    if (this.raidOn && snap?.alive) { me.holdWeapon(w); if (anim.pose === 'idle' && me.weapon) anim.pose = 'aim'; }
    else if (me.weapon) { me.holdWeapon(null); if (anim.pose === 'aim') anim.pose = 'idle'; }
    const now = performance.now();
    for (const [sim, until] of this.gunned) {
      if (until < now || !this.raidOn) { sim.holdWeapon(null); if (sim.animator.pose === 'aim') sim.animator.pose = 'idle'; this.gunned.delete(sim); }
      else if (sim.animator.pose === 'idle') sim.animator.pose = 'aim';
    }
    if (!this.gun) { if (!this.raidOn && this.bombHand) { this.bombHand.dispose(); this.bombHand = null; } return; }
    this.gun.update(dt, this.camera, on && this.gun.weapon === w && !this.bombHand?.busy, { reloading: !!snap?.reloading, empty: snap?.mag === 0, walking: this.player.moving || this.walkingKeys, running: this.player.animator.pose === 'run' });
    if (!this.raidOn) { this.gun.dispose(); this.gun = null; this.gunSnap = null; this.bombHand?.dispose(); this.bombHand = null; }
  }
  /** First person with nothing in the hands: they hang, swing, pump or rest as the body walks, runs or sits. */
  private bareHandsUpdate(dt: number, free: boolean): void {
    const p = this.player, pose = p.animator.pose, easy = pose === 'idle' || pose === 'walk' || pose === 'run';
    const on = free && easy && !this.raidOn;
    if (on && !this.bare && !this.bareLoading) {
      this.bareLoading = true;
      void import('./bareHands').then(({ BareHands: B }) => { this.bareLoading = false; if (this.bare) return; this.bare = new B(p.appearance); this.scene.add(this.bare.group); });
    }
    if (!this.bare) return;
    const moving = p.moving || this.walkingKeys;
    this.bare.update(dt, this.camera, on, p.seat ? 'sit' : !moving ? 'idle' : pose === 'run' ? 'run' : 'walk');
  }
  /** The lighter's flame at the hero's right hand, its light a little above it, flickering; out when `here` is false. */
  private updateLighter(dt: number, here: boolean): void {
    const l = this.lighter, m = this.lighterModel;
    if (!here && l.on) { l.on = false; this.hinted = '\u0000'; }
    l.t += dt; l.flame.visible = l.on;
    if (m) m.group.visible = l.on;
    // Standing still with it lit: the right hand comes up with the flame (walking keeps the arm swinging).
    if (l.on && m && this.player.animator.pose === 'idle') this.player.animator.pose = 'light';
    if (!l.on) { l.light.intensity = 0; return; }
    const p = this.player.pos, a = this.player.yaw, fx = p.x + Math.sin(a) * 0.3 - Math.cos(a) * 0.22, fz = p.z + Math.cos(a) * 0.3 + Math.sin(a) * 0.22;
    // The flame catches on the strike: it grows over a third of a second, and a lid on a hinge swings open first.
    const grow = Math.min(1, l.t / 0.35), flicker = CALM() ? 1 : 1 + Math.sin(l.t * 19) * 0.15;
    if (m) {
      if (m.lid) m.lid.rotation.z = -2.1 * Math.min(1, l.t / 0.2);
      if (m.flame) { m.flame.visible = l.t > 0.12; m.flame.scale.set(2.4 * grow, 2.4 * grow * flicker, 2.4 * grow); m.flame.getWorldPosition(this.spot); l.flame.position.copy(this.spot); l.flame.scale.set(0.5 * grow, 0.5 * grow * flicker, 0.5 * grow); l.light.position.set(this.spot.x, this.spot.y + 0.2, this.spot.z); }
    } else l.flame.scale.y = flicker;
    if (!m) { l.flame.position.set(fx, p.y + 1.18, fz); l.light.position.set(fx, p.y + 1.4, fz); }
    // Reduced motion: a steady flame.
    l.light.intensity = (CALM() ? 5 : 5 + Math.sin(l.t * 23) * 0.6 + Math.sin(l.t * 7.3) * 0.9) * (0.3 + 0.7 * grow);
  }
  /** Fills `into` with what passes `keep`, reusing the array. */
  private pick<T>(into: T[], from: readonly T[], keep: (x: T) => boolean): T[] { into.length = 0; for (const x of from) if (keep(x)) into.push(x); return into; }
  private hint(dt: number, play: boolean, everyone: Sim[]): void {
    const c = this.renderer.domElement, free = play && this.currentFloor === 'ground' && !this.death && !this.staff && !this.singing && !this.working && !this.covered && !this.locked;
    this.hints.update(dt, free && !this.riding && !this.pianoKeys.active ? { pos: this.player.pos, yaw: this.stage.eyes ? this.stage.heading : this.player.yaw, stage: this.stage.room.stage, dark: this.stage.dark, people: this.pick(this.seen, everyone, (s) => s !== this.player && s.floor === this.currentFloor && s.holder.visible), movers: this.stage.room.movers, pet: this.currentFloor === 'ground' && this.cat.out ? this.cat.pet : null, bikes: this.pick(this.loose, this.bikes.list, (b) => this.currentFloor === 'ground' && !b.by), width: c.width, height: c.height, scale: this.renderer.getPixelRatio() } : null);
    // In front of a flight, on any floor: the stairs are the thing to use, and the hint says where they lead.
    const stairs = play && !this.riding && !this.death && !this.staff && !this.singing && !this.working && !this.covered && !this.locked && !this.pianoKeys.active && !this.armed && !this.climb && nearStairs(this.player.pos, this.currentFloor);
    const glass = !stairs && play && !this.riding && !this.death && !this.climb && !this.passing && this.nearMirror(), mirror = glass ? this.mirrors.get(this.currentFloor as 'upper' | 'basement') : undefined;
    const f = this.hints.focus, dark = this.currentFloor === 'basement' && play && !stairs && !mirror && !this.climb && !f, flight = stairs ? stairAt(this.player.pos, this.currentFloor) : null, text = stairs ? (flight ? STAIR_HINT[`${flight.floor}>${flight.to}`] : 'Сходи') : mirror ? 'Увійти в дзеркало' : dark ? (this.lighter.on ? 'Загасити запальничку' : this.lighterKind ? 'Запалити запальничку' : 'Темно: потрібна запальничка') : this.cig?.aim ? 'Потягніть, куди кинути бичок' : this.armed ? 'Потягніть, куди кинути сніжку' : free && this.riding ? this.riding.v.off : !f ? '' : 'bike' in f ? f.bike.v.ride : 'pet' in f ? 'Погладити' : 'sim' in f ? f.sim.appearance.name : f.station.actions.length === 1 ? f.station.actions[0][1] : f.station.title;
    // The matches are entered from the board in the first room behind the mirror; the page shows its button while the hero stands in front of it.
    const pp = this.player.pos, atDoor = play && this.currentFloor === 'maze' && !this.riding && !this.climb && !this.passing && !this.raidOn && !this.death && Math.hypot(pp.x - MAZE_BOARD.x, pp.z - (MAZE_BOARD.z + 1.1)) < 1.7;
    // In front of a portrait in the hall of fame the page offers that player's profile.
    const legend = free && this.currentFloor === 'ground' && !this.riding && !this.climb && !this.passing && pp.z <= -15.5 ? this.interior.legendNear(pp.x, pp.z)?.nick ?? null : null;
    if (legend !== this.legendNick) { this.legendNick = legend; dispatchEvent(new CustomEvent('bb-hall-near', { detail: legend })); }
    if (atDoor !== this.raidDoor) { this.raidDoor = atDoor; dispatchEvent(new CustomEvent('bb-raid-door', { detail: atDoor })); }
    if (text !== this.hinted) { this.hinted = text; this.cb.onHint(text); }
    const p = dark ? this.spot.set(this.player.pos.x, this.player.pos.y + 2.1, this.player.pos.z) : mirror ? this.spot.set(mirror.at.x, FLOOR_HEIGHT[this.currentFloor] + 1.6, mirror.at.z) : stairs ? (this.inRoom ? this.spot.set(roomExit().x, FLOOR_HEIGHT[this.currentFloor] + 1.5, roomExit().z) : this.spot.set(flight?.x ?? 0, FLOOR_HEIGHT[this.currentFloor] + 1.5, flight?.foot ?? 0)) : free && this.riding ? this.spot.copy(this.player.pos).setY(0.1) : this.hints.at(this.spot);
    if (!p) return;
    p.project(this.camera);
    const w = this.el0.clientWidth, h = this.el0.clientHeight, behind = p.z > 1, keep = THREE.MathUtils.clamp;
    this.el0.parentElement?.style.setProperty('--neon', `#${this.hints.color.getHexString()}`);
    this.el0.parentElement?.style.setProperty('--hint', `translate(${Math.round(behind ? w / 2 : keep((p.x + 1) * w / 2, 90, w - 90))}px, ${Math.round(behind ? h * 0.6 : keep((1 - p.y) * h / 2, 90, h - 120))}px)`);
  }
  /** Through the player's eyes, or from behind. */
  view(first: boolean): void { this.stage?.setFirst(first); }
  /** Winter, street only: bend down, scoop snow, and hold the ball until it is thrown. */
  private scoop(): void {
    if (!THEME.christmas || this.armed || this.riding) return;
    this.player.stop(); this.armed = true;
    this.player.act('scoop', 1.1, () => { if (this.armed) this.player.hold('snow'); });
  }
  private throwAt(to: THREE.Vector3, high: boolean): void {
    this.armed = false; this.player.hold(null);
    const p = this.player.pos, tx = to.x, tz = Math.max(OUT_Z + 0.2, to.z), ty = high ? 1.1 : 0.1;
    this.player.yaw = Math.atan2(tx - p.x, tz - p.z);
    this.player.act('throw', 0.45);
    this.launch(p.x, p.z, tx, tz, ty);
    this.askSnow({ x: p.x, z: p.z, tx, tz, ty });
  }
  private launch(x: number, z: number, tx: number, tz: number, ty: number): void {
    this.snow.throwBall(new THREE.Vector3(x, 1.35, z), new THREE.Vector3(tx, ty, tz));
  }
  /** What a drag on the scene would throw now: the butt once «Кинути бичок» was pressed, a snowball once it is in the hand. */
  private aimKind(): 'butt' | 'snow' | null {
    if (this.death || this.ride || this.locked) return null;
    if (this.cig?.aim && !this.cig.state.busy) return 'butt';
    return this.armed && THEME.christmas && this.outside && !this.riding && this.player.holding === 'snow' ? 'snow' : null;
  }
  /** Where the throw starts: the hand, a little in front of the face. */
  private handAt(): THREE.Vector3 {
    const p = this.player.pos, y = this.player.yaw;
    return new THREE.Vector3(p.x + Math.sin(y) * 0.3, p.y + 1.35, p.z + Math.cos(y) * 0.3);
  }
  /** Where a throw aimed at a point of the screen comes down: on a person or pet (a snowball), else on the ground, no further than the arm can throw. */
  private aimPoint(x: number, y: number, kind: 'butt' | 'snow'): { to: THREE.Vector3; high: boolean } {
    const ray = new THREE.Raycaster(), p = this.player.pos, max = kind === 'snow' ? SNOW_MAX : THROW_MAX;
    ray.setFromCamera(new THREE.Vector2((x / this.el0.clientWidth) * 2 - 1, 1 - (y / this.el0.clientHeight) * 2), this.camera);
    if (kind === 'snow') {
      const people = [...this.crowd.sims.values(), ...[...this.remotes.values()].map((r) => r.sim)].filter((s) => s.holder.visible && s.floor === this.currentFloor);
      const pets = [...[this.player, ...people].flatMap((s) => (s !== this.player && s.pet ? [s.pet.pick] : [])), ...(this.cat.out ? [this.cat.pet.pick] : [])];
      const hit = ray.intersectObjects([...people.map((s) => s.pick), ...pets], false)[0];
      if (hit && Math.hypot(hit.point.x - p.x, hit.point.z - p.z) <= max) return { to: new THREE.Vector3(hit.point.x, p.y + 1.1, hit.point.z), high: true };
    }
    const d = ray.ray.direction, o = ray.ray.origin, k = d.y < -0.01 ? (p.y - o.y) / d.y : Infinity;
    // Looking at the sky: the throw goes as far as it can, straight ahead.
    const gx = Number.isFinite(k) ? o.x + d.x * k : p.x + d.x * 1e3, gz = Number.isFinite(k) ? o.z + d.z * k : p.z + d.z * 1e3, dist = Math.hypot(gx - p.x, gz - p.z), f = dist > max ? max / dist : 1;
    const to = new THREE.Vector3(p.x + (gx - p.x) * f, p.y, p.z + (gz - p.z) * f);
    if (kind === 'snow') to.z = Math.max(OUT_Z + 0.2, to.z);
    return { to, high: false };
  }
  /** A drag aims, letting go throws; a tap throws at once. */
  private aim(phase: 'down' | 'move' | 'up' | 'cancel', x: number, y: number): boolean {
    const kind = this.aimKind();
    if (!kind) { this.aimArc.hide(); return false; }
    if (phase === 'cancel') { this.aimArc.hide(); if (this.cig) this.cig.target = null; return true; }
    const a = this.aimPoint(x, y, kind), from = this.handAt(), place = kind === 'butt' ? buttPlace(a.to) : null;
    this.player.yaw = Math.atan2(a.to.x - this.player.pos.x, a.to.z - this.player.pos.z);
    if (phase !== 'up') { this.aimArc.show(from, a.to, place ? place === 'bin' : null); if (this.cig && place !== this.cig.target) { this.cig.target = place; this.pushHud(); } return true; }
    this.aimArc.hide();
    if (kind === 'snow') { this.throwAt(a.to, a.high); return true; }
    const c = this.cig!, at = { x: Math.round(a.to.x * 100) / 100, z: Math.round(a.to.z * 100) / 100 }, butt = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), new THREE.MeshBasicMaterial({ color: '#d39a54' })), ember = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff6a1f' }));
    ember.position.y = 0.028; butt.add(paper, ember);
    c.toss(place!, at);
    this.snow.fly(butt, from, a.to, () => { paper.geometry.dispose(); ember.geometry.dispose(); });
    this.pushHud();
    return true;
  }
  /** Somebody else in the hall threw a snowball. */
  snowball(m: { x: number; z: number; tx: number; tz: number; ty: number }): void { if (THEME.christmas) this.launch(m.x, m.z, m.tx, m.tz, m.ty); }
  /** A ball landed: whoever stands close shrugs for a moment. */
  private splat(at: THREE.Vector3): void {
    for (const s of [this.player, ...this.crowd.sims.values(), ...[...this.remotes.values()].map((r) => r.sim)]) {
      if (!s.holder.visible || s.seat || s.pos.z <= OUT_Z || Math.hypot(s.pos.x - at.x, s.pos.z - at.z) > 0.8) continue;
      if (s === this.player && this.player.moving) continue;
      s.act('shrug', 1.2);
    }
  }
  private approach(sim: Sim, then: () => void): void {
    const a = Math.atan2(this.player.pos.x - sim.pos.x, this.player.pos.z - sim.pos.z);
    this.go({ x: sim.pos.x + Math.sin(a) * 0.95, z: sim.pos.z + Math.cos(a) * 0.95 }, () => { this.player.yaw = this.facing(sim); then(); });
  }
  /** Walk to any free seat, inside or out, and rest there. */
  private sitDown(seat: Seat): void {
    this.go(seat, () => { this.player.place(seat, seat.yaw); this.player.sit(seat); this.player.act('idle', 10, () => { this.needs = addNeeds(this.needs, { energy: 20, fun: 5 }); }); });
  }
  private use(st: Station, id: string): void {
    // Washing happens in the scullery, at whichever sink is free.
    if (id === 'wash') { const free = STATIONS.filter((s) => s.id.startsWith('sink')); st = (st.id.startsWith('sink') ? st : free.find((s) => ![...this.remotes.values()].some((r) => Math.hypot(r.sim.pos.x - s.spot.x, r.sim.pos.z - s.spot.z) < 0.6))) ?? free[0]; }
    // Two people play at one table: the second stands across from the first.
    const b = st.box, far = { x: 2 * b[0] - st.spot.x, z: 2 * b[2] - st.spot.z, yaw: st.spot.yaw + Math.PI }, taken = (id === 'pool' || id === 'hockey') && [...this.remotes.values()].some((r) => Math.hypot(r.sim.pos.x - st.spot.x, r.sim.pos.z - st.spot.z) < 0.6), spot = taken ? far : st.spot;
    if (id === 'sit') { const seat = this.seatAt(st); if (seat) this.sitDown(seat); else this.cb.onHint('Усі місця зайняті'); return; }
    // Coming to work the first counter: Пилип nods and makes room before the player gets there.
    if (id === 'work') this.crowd.barman.handOver(this.player.pos);
    this.go(id === 'dance' ? DANCE : spot, () => { this.player.yaw = spot.yaw; this.doStation(id, spot); }, id === 'work');
  }
  /** The nearest free seat to a table or bench (within reach of it), if there is one. */
  private seatAt(st: Station): Seat | undefined {
    const free = (q: Seat) => !this.crowd.occupied(q) && ![...this.remotes.values()].some((r) => Math.hypot(r.sim.pos.x - q.x, r.sim.pos.z - q.z) < 0.4);
    const out = [...SEATS, ...OUTSEATS, ...BENCH], c = st.box, d = (q: Seat) => Math.hypot(q.x - c[0], q.z - c[2]);
    return out.filter((q) => q.stage <= this.stage.room.stage && Math.abs(q.z - c[2]) < 2.2 && d(q) < 2.2 && free(q)).sort((a, b) => d(a) - d(b))[0];
  }
  /** A hand on the invisible wall. */
  private bump(yaw: number): void {
    if (this.bumpIn > 0) return;
    this.bumpIn = 0.9; this.player.yaw = yaw;
    const at = this.ahead(yaw, 0.45, 1.3);
    this.player.reach(at, 0.55); this.barrier.touch(at, yaw);
  }
  private ahead(yaw: number, far: number, y: number) { return new THREE.Vector3(this.player.pos.x + Math.sin(yaw) * far, y, this.player.pos.z + Math.cos(yaw) * far); }
  private facing(s: Sim) { return Math.atan2(s.pos.x - this.player.pos.x, s.pos.z - this.player.pos.z); }

  private go(to: { x: number; z: number }, then?: () => void, toWork = false): void {
    if (this.working && !toWork) this.endWork();
    const end = toWork ? KEEPER : to;
    if (then || end.z < RIDE_Z) this.getOff();
    this.crossing = end.z > OUT_Z !== this.outside;
    this.player.speed = this.riding ? this.riding.v.top : Math.hypot(end.x - this.player.pos.x, end.z - this.player.pos.z) > 3.5 ? RUN : WALK;
    this.player.walk(this.nav, end, then);
  }
  /** Walking with the keyboard, relative to the camera. */
  private drive(dt: number): void {
    if (this.rail) return this.driveRail(dt);
    if (this.cityMode) {
      let ix = this.stick.x, iz = this.stick.y;
      for (const k of this.keys) if (KEYS[k]) { ix += KEYS[k][0]; iz += KEYS[k][1]; }
      // Gas and wheel do not take from each other: a full turn of the thumb still rides on.
      const one = (n: number) => Math.max(-1, Math.min(1, n));
      this.cityMode.update(dt, { forward: one(iz * 1.3), turn: one(ix), dash: this.dashHeld || this.keys.has('Shift'), lift: one([...this.keys].reduce((n, k) => n + (LIFT[k] ?? 0), this.lift)) });
      return;
    }
    if (this.staff || this.locked || this.passing || this.pianoKeys.active || this.climb) return;
    let x = this.stick.x, z = this.stick.y;
    for (const k of this.keys) if (KEYS[k]) { x += KEYS[k][0]; z += KEYS[k][1]; }
    const on = (x !== 0 || z !== 0) && !this.singing;
    if (!on) this.stairRest = false;
    if (this.riding) {
      const a = this.stage.heading, n = Math.hypot(x, z) || 1, f = z / n, r = x / n, p = this.player;
      if (on && !this.walkingKeys) this.cb.onMenu(null);
      if (on || (!p.moving && p.pace > 0.05)) this.pedal(dt, Math.sin(a) * f - Math.cos(a) * r, Math.cos(a) * f + Math.sin(a) * r, on ? Math.min(1, n) * (this.keys.has('Shift') ? 0.5 : 1) : 0);
      this.walkingKeys = on || (!p.moving && p.pace > 0.3); this.crossing = false;
      return;
    }
    if (on) {
      if (this.working) this.endWork();
      if (!this.walkingKeys) this.cb.onMenu(null);
      if (!this.walkingKeys) { const p = this.player; this.vel = { x: Math.sin(p.yaw) * p.pace, z: Math.cos(p.yaw) * p.pace }; if (!p.moving) this.vel = { x: 0, z: 0 }; this.walked = 0; }
      // A few steps at a walk, then a light run; Shift keeps to a walk, and so does half a push of the joystick.
      const a = this.stage.heading, n = Math.hypot(x, z), f = z / n, r = x / n, push = Math.min(1, n);
      this.walked += dt;
      const speed = this.keys.has('Shift') || push < 0.75 ? WALK * Math.max(0.5, push) : this.walked > 0.45 ? RUN : WALK;
      const dx = Math.sin(a) * f - Math.cos(a) * r, dz = Math.cos(a) * f + Math.sin(a) * r, p = this.player.pos;
      // Walking into the foot of a flight takes it.
      const onto = this.inRoom || this.player.seat || this.stairRest ? null : stairEntry(p, this.currentFloor, dx, dz);
      if (onto) return this.walkStairs(onto);
      this.glide(dt, dx * speed, dz * speed);
      const end = this.outside ? this.nav.edge(p.x + dx * 0.15, p.z + dz * 0.15) : null;
      if (end !== null && dx * Math.sin(end) + dz * Math.cos(end) > 0.6) this.bump(end);
      this.crossing = nearEntry(this.player.pos.x, 0.7) !== null && Math.abs(this.player.pos.z - OUT_Z) < 0.9;
    } else if (!this.player.moving && Math.hypot(this.vel.x, this.vel.z) > 0.5 && !this.singing) { this.glide(dt, 0, 0); return; }
    else if (this.walkingKeys && !this.player.moving) { this.player.animator.pose = 'idle'; this.player.pace = 0; this.vel = { x: 0, z: 0 }; }
    this.walkingKeys = on;
  }
  /** Changes speed and direction smoothly instead of at once. */
  private glide(dt: number, x: number, z: number): void {
    const v = this.vel, k = 1 - Math.exp(-dt * (x || z ? 18 : 22));
    v.x += (x - v.x) * k; v.z += (z - v.z) * k;
    const p = this.player, n = Math.hypot(v.x, v.z) || 1;
    p.speed = p.pace = n; p.step(this.nav, v.x / n, v.z / n, n * dt);
  }
  private prevPos = new THREE.Vector3();
  /** Appears at the nearest free spot that no one stands on, a little different for everybody. */
  private spawnAt(base: { x: number; z: number }, yaw: number): void {
    const others = [...(this.crowd?.sims.values() ?? []), ...[...this.remotes.values()].map((r) => r.sim)], a0 = Math.random() * 6.28;
    for (let i = 0; i < 60; i++) {
      const r = i ? 0.4 + i * 0.05 : 0, x = base.x + Math.cos(a0 + i * 2.4) * r, z = base.z + Math.sin(a0 + i * 2.4) * r;
      if (this.nav.isFree(x, z) && others.every((s) => Math.hypot(s.pos.x - x, s.pos.z - z) > 0.8)) return this.player.place({ x, z }, yaw);
    }
    this.player.place(base, yaw);
  }
  private talk(sim: Sim): void {
    if (!sim.busy && !sim.seat) sim.yaw = Math.atan2(this.player.pos.x - sim.pos.x, this.player.pos.z - sim.pos.z);
    this.player.act('talk', 5, () => { this.needs = addNeeds(this.needs, { social: 24 }); this.did('talk'); });
  }
  private doStation(id: string, spot?: { x: number; z: number; yaw: number }): void {
    if (id === 'dance') this.player.act('dance', 14, () => { this.needs = addNeeds(this.needs, { fun: 38, energy: -10 }); });
    else if (id === 'sit') { /* handled in use(): the player walks to a real seat */
    } else if (id === 'wash') { if (!this.dirty) return this.cb.onEvent({ type: 'clean' }); this.player.act('wash', 9999); this.cb.onEvent({ type: 'dishwash' }); }
    else if (id === 'piano' && spot) { this.player.sit({ x: spot.x, z: spot.z, yaw: spot.yaw, h: 0.46, kind: 'table', stage: STATIONS.find((s) => s.spot === spot)?.stage ?? 0 }); this.player.act('play', 9999); this.pianoKeys.place(spot, spot.yaw, this.player.pos.y); this.cb.onEvent({ type: 'piano' }); }
    else if (['catch', 'snake', 'pinball', 'pool', 'hockey'].includes(id)) { this.player.act('play', 9999); this.cb.onEvent({ type: id } as GameEvent); }
    else if (id === 'handwash') { this.player.act('wash', 3); this.cb.onEvent({ type: 'handwash' }); }
    else if (id === 'work') { this.working = true; this.player.yaw = 0; this.cb.onEvent({ type: 'work' }); }
    // Nobody behind the first counter: ordering there rings the bell for Пилип instead.
    else if (id === 'order' && this.counterEmpty() && spot === BAR0) { this.ringBell(); this.cb.onEvent({ type: 'bell' }); }
    else if (id.startsWith('timetable')) this.cb.onEvent({ type: 'timetable', stop: Number(id.slice(9)) });
    else this.cb.onEvent({ type: id } as GameEvent);
  }

  private did(what: Goal): void { this.cb.onEvent({ type: 'did', what }); }

  // ---- commands from the UI ----
  endWork(): void { if (this.working) { this.working = false; this.cb.onEvent({ type: 'endWork' }); } }
  /** Nobody keeps the first counter: Пилип is out and no player stands behind it. */
  private counterEmpty(): boolean { return this.crowd.barman.counter(this.crowd.counterTaken) !== null; }
  /** Another player stands behind the first counter: orders go to them. */
  playerBehindBar(): boolean { return [...this.remotes.values()].some((r) => r.sim.holder.visible && r.sim.floor === 'ground' && behindCounter(r.sim.pos)); }
  /** The bell on the first counter: Пилип comes back. */
  ringBell(): void { this.crowd.barman.call(); }
  /**
   * The barman at the counter the player stands by makes the order, then `then` hands it over. With nobody there to make it, it is handed
   * over at once. @returns the barman's name while it is being made, else null.
   */
  prepare(c: Beverage, then: () => void): string | null {
    this.job?.work.finish(false); this.job = null;
    const i = this.crowd.keepers.findIndex((k, n) => k.holder.visible && k.pos.distanceTo(this.player.pos) < 4.5 && (n > 0 || (this.crowd.barman.duty === 'duty' && !this.crowd.counterTaken)));
    if (!this.making || i < 0) { then(); return null; }
    const who = this.crowd.keepers[i];
    this.job = { who: i, work: new this.making.Preparing(this.scene, who, this.nav, c, i === 0, then) };
    return who.appearance.name;
  }
  /** Every frame: the order in the making. A player stepping behind the first counter gets the glass handed over at once. */
  private brew(dt: number): void {
    const j = this.job;
    if (j && j.who === 0 && (this.crowd.barman.duty !== 'duty' || this.crowd.counterTaken)) { this.job = null; j.work.finish(false); }
    else if (j?.work.update(dt) && this.job === j) this.job = null;
    this.crowd.preparing = this.job?.who === 0;
  }
  /** The bought glass goes into the hand, seen through the player's own eyes; it is sipped with «Відпити» and carried anywhere. */
  drink(c: Beverage): void {
    this.getOff();
    this.did('drink');
    // The glass goes in the left hand: a cigarette in the right one stays lit.
    this.dropGlass();
    this.glass = new Drink(this.player, c, () => this.currentFloor === 'ground' && nearDishTable(this.player.pos), () => this.cig?.resume());
    const g = this.glass;
    void import('./drinkHand').then(({ DrinkerHand: H }) => { if (this.glass !== g) return; this.drinkHand?.dispose(); this.drinkHand = new H(this.player.appearance, c); this.scene.add(this.drinkHand.group); });
    this.eyesOn(); this.pushHud();
  }
  /** One sip: a fifth of what a whole glass of this kind gives (EFFECTS). */
  sip(): void {
    if (this.cig?.state.busy || !this.glass?.sip()) return;
    const { gives, liver } = EFFECTS[this.glass.c.kind];
    this.needs = addNeeds(this.needs, Object.fromEntries(Object.entries(gives).map(([k, v]) => [k, v / SIPS]))); if (liver) this.hurt({ liver: liver / SIPS }); this.pushHud();
  }
  putGlass(): void { this.glass?.put(); }
  /** The glass leaves the hand without anybody being told (a reset). */
  private dropGlass(): void { if (this.glass) { this.glass = null; this.player.holdGlass(null); } }
  /** A glass that was put down stands there for two minutes: on the dish table, or at the player's feet. */
  private leaveGlass(g: Drink): void {
    const m = glassMesh(g.c), p = this.player.pos; setLevel(m, g.left);
    if (g.placed === 'tray') m.position.set(DISH_TABLE.x + 0.05, 0.885, Math.max(DISH_TABLE.z - 0.8, Math.min(DISH_TABLE.z + 0.8, p.z + (Math.random() - 0.5) * 0.3)));
    else m.position.set(p.x + Math.sin(this.player.yaw) * 0.35, p.y, p.z + Math.cos(this.player.yaw) * 0.35);
    this.scene.add(m); this.leftGlasses.push({ mesh: m, until: performance.now() + 120000 });
    while (this.leftGlasses.length > 8) this.leftGlasses.shift()!.mesh.removeFromParent();
  }
  private eyesOn(): void { if (!this.stage.first) { this.heldEyes = true; this.stage.setFirst(true); } }
  // ---- smoking and health ----
  private hurt(d: Partial<Body>): void { this.body = change(this.body, d); saveBody(this.body); }
  /**
   * Starts smoking. A cigarette's pack comes out and the player goes on step by step (`takeCig`, `takeLighter`, `strike`); a heated stick
   * or the vape warms up by itself, the server having already taken one out of the pocket.
   */
  smokeCigarette(kind: Smokable = 'cig', lighter: Lighter = 'matches'): void {
    if (this.cig) return;
    this.getOff(); this.cig = new Cigarette(this.player, kind, lighter); track.cig();
    // It is smoked through the player's own eyes: the hand brings it to the lips.
    this.eyesOn();
    // The first-person hands load the first time they are needed, so they cost the first screen nothing.
    const c = this.cig;
    void import('./hand').then(({ SmokerHand: H }) => { if (this.cig !== c) return; this.hand?.dispose(); this.hand = new H(this.player.appearance, kind, lighter, this.player.gear); this.scene.add(this.hand.group); });
  }
  /** Something is already lit: a second one waits. */
  get smoking(): boolean { return !!this.cig; }
  /** What is smoked now, if anything: switching to something else puts it out first. */
  get smokingKind(): Smokable | null { return this.cig?.kind ?? null; }
  /** Puts out whatever is smoked, at once and without a word (the player picked something else to smoke). */
  putOut(): void { const c = this.cig; if (!c) return; c.toss(null); this.cig = null; this.aimArc.hide(); this.hand?.dispose(); this.hand = null; this.pushHud(); }
  /** One cigarette out of the pack into the fingers: the server has counted it. */
  takeCig(): void { if (this.cig?.take()) this.pushHud(); }
  /** The hero's upgraded things: a device already in the hand is redrawn at once. */
  setGear(gear: Gear): void { const p = this.player; if (!p) return; p.ownGear = gear; if (p.holding) p.hold(p.holding); }
  /** The lighter or the matches into the other hand. */
  takeLighter(): void { if (this.cig?.fire()) this.pushHud(); }
  /** The flame to the tip. */
  strike(): void { if (this.cig?.strike()) this.pushHud(); }
  /** The puff button pressed (`on`) or let go. A tap is a short puff; held, every second costs the lungs more, until the cough. */
  draw(on: boolean): void {
    const c = this.cig;
    if (!c) return;
    if (!on) { const s = c.state; if (s.drawing) { c.draw(false); this.hurt({ lungs: -drawHurt(s.held) }); this.pushHud(); } return; }
    if (this.glass?.state.busy) return;
    c.coughAt = coughAt(this.body.lungs);
    if (c.draw(true)) { this.hurt({ lungs: -DRAW.tapHurts }); this.needs = addNeeds(this.needs, { fun: 2, social: 1, energy: -1 }); this.pushHud(); }
  }
  tapAsh(): void { this.cig?.tap(); }
  /** The vape goes back into the pocket, and so does a pack nothing was taken from (then it does not count as smoked). */
  putAway(): void { if (this.cig && !this.cig.state.busy) this.cig.putAway(!this.cig.unopened); }
  /** «Кинути бичок»: the next drag on the scene aims the throw; pressed again, it is put off. */
  aimButt(on: boolean): void {
    const c = this.cig;
    if (!c || c.state.busy) return;
    c.aim = on; c.target = null; if (!on) this.aimArc.hide();
    this.pushHud();
  }
  /** What the player can do right where they stand. */
  gestures(x: number, y: number): void {
    // Only what has no key of its own: the inventory and the microphone are on the screen already.
    const acts: [string, string][] = [['emote', 'Емоції'], ['dance', 'Танцювати']];
    if (this.outside) acts.push(['smoke', 'Закурити']);
    this.cb.onMenu({ x, y, title: 'Дії', actions: acts, run: (id) => {
      if (id === 'emote') return this.emotes(x, y);
      this.endWork(); if (this.player.moving) this.player.stop();
      if (id === 'smoke') this.cb.onEvent({ type: 'smoke' });
      else if (id === 'dance') this.doStation('dance'); else this.player.act(id as Pose, 3);
    } });
  }
  /** The feelings a person can show; the others in the hall see them too. */
  emotes(x: number, y: number): void {
    // Eight, one for each slot of the wheel: the ring has six or eight and a ninth would not fit.
    const acts = EMOTES.map(([id, label]) => [id, label] as [string, string]);
    this.cb.onMenu({ x, y, title: 'Емоції', actions: acts, run: (id) => { this.endWork(); if (this.player.moving) this.player.stop(); this.player.act(id as Pose, EMOTES.find((m) => m[0] === id)?.[2] ?? 4); } });
  }
  // ---- voices ----
  /** Distance to every player; a wall between two people counts as a few metres. */
  distances(): Map<string, number> { return new Map([...this.remotes].map(([id, r]) => [id, r.sim.pos.distanceTo(this.player.pos) + (r.sim.pos.z > OUT_Z !== this.outside ? 4 : 0)])); }
  private av = new Map<string, Av>();
  /** The sounds of the street: the road, cars going by, the cat, and sleigh bells at Christmas. */
  private heardCar = new Map<number, number>(); private meowIn = 8; private bellsIn = 10;
  private streetSound(dt: number): void {
    if (this.stage?.mode !== 'play') return streetBed(false, 0, 0, false);
    const out = this.outside, cars = this.stage.street.traffic.near(this.player.pos, out ? 26 : 14), now = performance.now() / 1000;
    streetBed(true, out ? 1 : 0, Math.min(1, cars.reduce((s, c) => s + Math.max(0, 1 - c.d / 26), 0)), THEME.christmas);
    for (const c of cars) if (c.d < (out ? 9 : 6) && now - (this.heardCar.get(c.id) ?? -99) > 8) { this.heardCar.set(c.id, now); carPass(c.side, c.big); }
    if (!out) return;
    if ((this.meowIn -= dt) < 0) { this.meowIn = 18 + Math.random() * 25; if (this.cat.out && this.cat.pet.pos.distanceTo(this.player.pos) < 14) meow((this.cat.pet.pos.x - this.player.pos.x) / 14); }
    if (THEME.christmas && (this.bellsIn -= dt) < 0) { this.bellsIn = 7 + Math.random() * 9; sleighBells(Math.random() * 2 - 1); }
  }
  /** Another player's microphone and speakers, shown on their name tag. */
  setAv(id: string, mic: boolean, ear: boolean): void { this.av.set(id, { mic, ear }); }
  /** Somebody (or `me`) said this aloud: it shows above their head. */
  say(id: string, text: string, final = true): void { (id === ME ? this.player : this.remotes.get(id)?.sim)?.say(text, final); }
  setTalking(id: string, on: boolean): void { if (on) this.talking.add(id); else this.talking.delete(id); }
  shake(): void { this.player.act('mix', 2.5); }
  serve(o: Order): void { this.crowd.serve(o); this.did('serve'); }
  /** A player's drink was served from this counter. */
  serveMixed(): void { this.did('serve'); }
  /** How many guests sit or stand close enough to join a round. */
  nearbyGuests(): number { return this.guestsNear().length; }
  private guestsNear(): Sim[] { return [...this.crowd.sims.values()].filter((x) => !this.crowd.isKeeper(x.id) && x.holder.visible && !x.moving && x.pos.distanceTo(this.player.pos) < 9).sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos)).slice(0, 5); }
  /** A round: everyone close by gets a glass, the bar cheers, and the host feels the company. */
  round(c: Beverage): void {
    for (const s of this.guestsNear()) s.hold(c);
    this.crowd.cheer(); this.drink(c);
    this.needs = addNeeds(this.needs, { social: 40, fun: 15 }); this.did('talk');
  }
  treat(simId: string, c: Beverage): void {
    const s = this.crowd.sims.get(simId);
    if (!s) return;
    const order = this.crowd.orders.find((x) => x.simId === simId);
    if (order) this.crowd.serve(order);
    else if (!s.moving) s.hold(c);
    this.needs = addNeeds(this.needs, { social: 32 }); this.did('talk');
  }
  /** Walks to whatever helps with this need. */
  wish(n: Need): void {
    if (this.singing || this.pianoKeys.active) return;
    const at = (id: string, act: string) => this.use(STATIONS.find((s) => s.id === id)!, act);
    if (n === 'thirst') at('bar0', 'order'); else if (n === 'energy') at('bench', 'sit'); else if (n === 'fun') at('music', 'dance'); else if (n === 'health') at('pharmacy', 'medicine');
    else {
      const s = [...this.crowd.sims.values()].filter((x) => !this.crowd.isKeeper(x.id) && x.seat && x.holder.visible).sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos))[0];
      if (s) this.approach(s, () => this.talk(s));
    }
  }
  turn(d: number): void { this.stage.drag(d, 0); }
  zoom(k: number): void { this.stage.zoom(k); }
  /** Presses a button on the machine in front. */
  press(): void { this.player.reach(this.ahead(this.player.yaw, 0.48, 1.25), 0.5); }
  feed(d: Partial<Needs>): void { this.needs = addNeeds(this.needs, d); if (d.health) { this.body = heal(this.body, d.health); saveBody(this.body); } }
  setAppearance(a: Appearance): void { this.player?.setAppearance(a); }
  /** How much of the screen height the bottom sheet covers (0 to 1), so the hero is framed in what is left. */
  setSheet(share: number): void { this.stage.sheet = Math.min(0.9, Math.max(0, share)); }
  /** Floating pointer towards the next thing to learn. */
  guide(goal: Goal | null): void { this.goal = goal; }
  /** `stay` keeps the hero where they stand (the wardrobe opened from the bar), instead of the spot by the entrance. */
  setMode(mode: Mode, stay = false): void {
    if (!this.stage) return;
    this.stage.mode = mode;
    if (mode !== 'play' && this.currentFloor !== 'ground') this.changeFloor('ground');
    this.stage.room.setAdsVisible(mode === 'play');
    if (mode === 'play') this.stage.room.setAds(this.ads);
    if (mode === 'play') return;
    this.getOff();
    this.player.stop(); this.endWork(); this.crossing = false;
    if (!stay) this.spawnAt(this.outside ? START_OUT : START_IN, this.player.yaw);
    this.player.yaw = this.outside ? 0.12 : Math.PI + 0.72;
  }
  /** The new hero leaves the maker, turns to the red door and walks in by himself. */
  walkIn(then: () => void): void {
    this.setMode('play'); this.locked = true; this.cb.onMenu(null);
    if (!this.outside) return then();
    this.stage.look(Math.PI + 0.35);
    this.go({ x: DOOR_X, z: 3.2 }, () => this.go(START_IN, then));
  }
  /** The welcome at the bar: sit down opposite the barman. The barman talks while `talks` is true. */
  welcomeAt(then: () => void): void {
    const seat = this.crowd.freeSeat('bar') ?? this.crowd.freeSeat();
    this.locked = true;
    // Somebody else keeps the counter (or Пилип is out): he comes over and greets the newcomer by the stool, on the guest side.
    const b = this.crowd.barman;
    if (b.duty !== 'duty') { const at = seat ?? this.player.pos; b.greet({ x: at.x + 0.75, z: at.z + 0.45 }, at); }
    if (seat) this.go(seat, () => { this.player.place(seat, seat.yaw); this.player.sit(seat); then(); }); else then();
  }
  barmanTalks(on: boolean): void { this.keeperTalks = on; }
  /** The free first cocktail: the player is already at the bar. */
  /** The free first cocktail: seen through the newcomer's own eyes, the glass comes up for the first sip, then the view goes back. The glass stays in the hand. */
  welcomeDrink(c: Beverage): void {
    this.drink(c);
    setTimeout(() => {
      this.sip();
      setTimeout(() => { if (this.heldEyes && this.glass) { this.heldEyes = false; this.stage.setFirst(false); } }, SIP_SECONDS * 1000 + 500);
    }, 700);
  }
  /** The scene is over: the player is free again. */
  unlock(): void { this.locked = false; this.keeperTalks = false; this.crowd.barman.release(); }
  /** Returning guests start at the bar, not on the street. */
  /** `saved` is where the server says this player was last; without it the browser's own note is used. */
  startInside(saved?: { x: number; z: number; yaw: number } | null): void {
    if (this.currentFloor !== 'ground') this.changeFloor('ground'); this.getOff();
    // This device's own note is written every two seconds, so it is fresher than the server's (written when the socket closes). A spot that is
    // not exactly free (a cell the grid blocks on the street, a guest standing there) still counts: spawnAt moves to the nearest free cell.
    const last = this.lastSpot() ?? this.usable(saved);
    if (last) { this.spawnAt(last, last.yaw); this.wasOut = this.outside; } else { this.spawnAt(START_IN, -2.4); this.wasOut = false; }
    this.stage.mode = 'play'; this.stage.room.setAdsVisible(true); this.stage.room.setAds(this.ads); this.stage.look(0.75);
  }
  /** Where this player stood when they last left: kept in the browser, used only if that spot is still free to stand on. */
  private lastSpot(): { x: number; z: number; yaw: number } | null {
    try {
      const v = JSON.parse(localStorage.getItem('bb-last-spot') ?? 'null');
      return v?.f === 'ground' ? this.usable(v) : null;
    } catch { return null; }
  }
  /** A remembered spot is used only if it is a real place to stand: inside the walkable street or hall, and not in the traffic. */
  private usable(v: { x?: unknown; z?: unknown; yaw?: unknown } | null | undefined): { x: number; z: number; yaw: number } | null {
    if (!v || typeof v.x !== 'number' || typeof v.z !== 'number' || typeof v.yaw !== 'number' || ![v.x, v.z, v.yaw].every(Number.isFinite)) return null;
    if (Math.abs(v.x) >= 60 || v.z <= -HALF_D - 8 || v.z >= 26 + FAR || (v.z > ROAD.z0 - 0.5 && v.z < ROAD.z1 + 0.5)) return null;
    return { x: v.x, z: v.z, yaw: v.yaw };
  }
  private saveIn = 0;
  /** Remembers where the player stands, so the next visit starts there. Not while dead, riding or on the stairs' other floors. */
  private rememberSpot(dt: number, force = false): void {
    if ((this.saveIn -= dt) > 0 && !force) return;
    this.saveIn = 2;
    if (this.death || this.currentFloor !== 'ground' || this.stage?.mode !== 'play') return;
    const p = this.player, at = p.seat ?? p.pos;
    try { localStorage.setItem('bb-last-spot', JSON.stringify({ x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100, yaw: Math.round(p.yaw * 100) / 100, f: 'ground' })); } catch { /* private mode */ }
  }
  setAds(a: Ad[]): void { this.ads = a; if (this.stage?.mode === 'play') this.stage.room.setAds(a); }
  /** The hero takes the phone out and looks at it while it is open, and puts it away after. Never interrupts sitting, working or walking. */
  phone(on: boolean): void {
    if (!this.player) return;
    const p = this.player, a = p.animator;
    if (on) { if (!p.seat && p.holding === null && (p.moving || !p.busy) && ['idle', 'walk', 'run'].includes(a.pose)) { p.stop(); p.act('phone', 99999); p.hold('phone'); } }
    else if (a.pose === 'phone') p.stop();
  }
  stopPlaying(): void { if (this.player.animator.pose === 'play') this.player.stop(); this.stage.shot = 'follow'; this.pianoKeys.clear(); }
  /** A key of the piano went down or up, or the key to play next changed: the real piano shows it too. */
  pianoKey(midi: number, on: boolean): void { this.pianoKeys.press(midi, on); }
  pianoLight(midi: number | null): void { this.pianoKeys.light(midi); }
  /** The piano screen is open: look over the player's shoulder at the keys. */
  pianoView(on: boolean): void { if (on) this.stage.shot = 'piano'; else if (this.stage.shot === 'piano') this.stage.shot = 'follow'; }
  private pushHud(): void {
    const d = this.death;
    this.cb.onHud({ counter: this.currentFloor === 'ground' && !this.outside ? this.crowd.barman.counter(this.crowd.counterTaken) : null, body: this.body, cig: this.cig?.state ?? null, glass: this.glass?.state ?? null, needs: this.needs, orders: [...this.crowd.orders], busy: this.player.busy, out: this.outside, people: Math.max(this.population, this.remotes.size + 1), over: d ? { cause: d.cause, done: d.done, fade: d.fading } : null, last: this.crit === null ? null : Math.max(1, Math.ceil(this.crit)) });
  }
  // ---- the end of a life ----
  /** Distance walked, cars on the road, and the last seven seconds after an organ fails. */
  private vitals(dt: number): void {
    const p = this.player.pos;
    this.rememberSpot(dt);
    if (Number.isFinite(this.lastPos.x)) { const d = Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.y); if (d < 1.5) track.walk(d); }
    this.lastPos.set(p.x, p.z);
    if (p.z > ROAD.z0 - 0.1 && p.z < ROAD.z1 + 0.1) { const h = this.stage.street.traffic.hit(p); if (h) return this.die('car', h.dir, h.v); }
    this.jaywalk(dt, p);
    if (Math.min(this.body.lungs, this.body.liver) < 1) { this.crit = (this.crit ?? LAST) - dt; if (this.crit <= 0) this.die('health'); } else this.crit = null;
  }
  private fineWait = 0;
  /** On the zebra against the red light, with the officer close enough to see: he whistles a warning. Nothing is taken. */
  private jaywalk(dt: number, p: THREE.Vector3): void {
    this.fineWait = Math.max(0, this.fineWait - dt);
    const st = this.stage.street;
    if (this.fineWait > 0 || !this.outside || this.riding || this.ride || !onZebra(p) || !redFor(serverNow()) || st.crossing.distance(p) > COP_SIGHT) return;
    this.fineWait = 65; st.crossing.fine();
  }
  private die(cause: 'car' | 'health', dir = 0, speed = 0): void {
    if (this.death) return;
    this.getOff(); this.cig?.toss(null); this.dropGlass(); this.endWork(); this.keys.clear(); this.stick = { x: 0, y: 0 }; this.cb.onMenu(null); this.crit = null;
    this.singing = false; this.stage.shot = 'follow'; this.stage.room.play(null);
    this.player.stop(); this.player.hold(null);
    this.death = new Death(this.scene, this.pack, this.player, cause, dir, speed, this.camera, this.stage.room.left);
    this.stopScore = deathScore(cause);
    this.pushHud();
  }
  /** Skips the film and goes straight to the summary. */
  /** Test triggers for the death film and the road. */
  trigger(what: 'car' | 'health' | 'wild' | 'revive' | 'skip'): void {
    if (what === 'revive') return this.revive();
    if (what === 'skip') return this.skipDeath();
    if (this.death) return;
    if (what === 'health') return this.die('health');
    if (what === 'car') return this.die('car', this.player.pos.x > 0 ? -1 : 1, 9);
    const p = this.player.pos; this.player.stop();
    if (p.z < ROAD.z0 + 0.2 || p.z > ROAD.z1 - 0.2) this.player.place({ x: p.x, z: ROAD.laneN - 0.1 }, this.player.yaw);
    this.stage.street.traffic.strike(this.player.pos);
  }
  skipDeath(): void { this.stopScore?.(); this.stopScore = null; this.death?.skip(); this.pushHud(); }
  /** A new life: full health, back at the bar. Money stays. */
  revive(): void {
    this.stopScore?.(); this.stopScore = null; this.death?.dispose(this.camera); this.death = null; this.crit = null;
    this.body = { lungs: 100, liver: 100 }; saveBody(this.body); this.needs = { thirst: 60, energy: 80, fun: 55, social: 50, health: 100 };
    this.player.stop(); this.changeFloor('ground'); this.spawnAt(START_IN, -2.4); this.wasOut = false; this.crossing = false; this.lastPos.set(NaN, 0); this.stage.look(0.75);
    track.reset(); this.pushHud();
  }
  /** Karaoke: the singer takes the microphone and the song goes on the big screen. */
  sing(screen: HTMLCanvasElement | null): (() => void) | null {
    this.stage.room.play(null); this.singing = !!screen;
    if (!screen) { this.stage.shot = 'follow'; this.stage.look(SING.yaw); this.player.stop(); return null; }
    const t = new THREE.CanvasTexture(screen); t.colorSpace = THREE.SRGBColorSpace;
    this.player.place(SING, SING.yaw); this.player.act('sing', 9999); this.stage.shot = 'sing'; this.stage.room.play(t); this.crowd.gather();
    return () => { t.needsUpdate = true; };
  }
  /** The intro of a song: the camera pushes in on the singer (when it is you) and the big screen shows a close-up of the singer with `card` drawn over it.
   *  Pass the card canvas to start (the returned function refreshes it after each drawing), `null` to end. */
  intro(card: HTMLCanvasElement | null): (() => void) | null {
    const room = this.stage.room, old = this.tvIntro;
    if (old) { old.rt.dispose(); old.tex.dispose(); room.screen.remove(old.card); (old.card.material as THREE.Material).dispose(); this.tvIntro = null; }
    if (!card) { this.stage.push(false); room.borrow(null); return null; }
    const rt = new THREE.WebGLRenderTarget(768, 432), cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 40);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    // In front of the singer, at face height, looking at them.
    cam.position.set(SING.x + Math.sin(SING.yaw) * 2.6, 1.55, SING.z + Math.cos(SING.yaw) * 2.6); cam.lookAt(SING.x, 1.5, SING.z);
    const tex = new THREE.CanvasTexture(card); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new THREE.Mesh(room.screen.geometry, mat); mesh.position.z = 0.004; room.screen.add(mesh);
    room.borrow(rt.texture);
    if (this.singing) this.stage.push(true);
    this.tvIntro = { rt, cam, card: mesh, tex };
    return () => { tex.needsUpdate = true; };
  }
  /** The singer's voice reaches the hall: `level` goes from 0 to 1. */
  heard(level: number): void { this.crowd.listen(level, SING); }
  /** Told every frame where the lounge television's glass is on the stage (null when it is out of sight) and whether the player is in the lounge. */
  onTv: ((screen: { pts: [number, number][]; dist: number } | null, lounge: boolean) => void) | null = null;
  private readonly tvCorner = new THREE.Vector3();
  private tvScreen(): [{ pts: [number, number][]; dist: number } | null, boolean] {
    const p = this.player.pos, dist = Math.hypot(p.x - TV.x, p.z - TV.z), lounge = dist < 9 && !this.outside && this.currentFloor === 'ground' && this.back.root.visible && this.stage.mode === 'play';
    if (!lounge || this.camera.position.z > TV.z - 0.3) return [null, lounge];
    const w = this.el0.clientWidth, h = this.el0.clientHeight, pts: [number, number][] = [];
    // The glass of the set (see tvset.ts): 0.84 wide and 0.62 high, facing -z, so the viewer's left is +x.
    for (const [dx, dy] of [[0.42, 0.31], [-0.42, 0.31], [-0.42, -0.31], [0.42, -0.31]] as const) {
      this.tvCorner.set(TV.x - 0.12 + dx, 0.9 + dy, TV.z - 0.205).project(this.camera);
      if (this.tvCorner.z > 1 || this.tvCorner.z < -1) return [null, lounge];
      pts.push([(this.tvCorner.x + 1) / 2 * w, (1 - this.tvCorner.y) / 2 * h]);
    }
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    if (Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h) return [null, lounge];
    return [{ pts, dist: Math.hypot(this.camera.position.x - TV.x, this.camera.position.z - TV.z) }, lounge];
  }
  /** The television's glass goes dark when a live picture is laid over it, so no snow shows round the edges. */
  tvLive(on: boolean): void { this.tvOn = on; }
  private tvOn = false; private tvHole = false;
  /** Puts a picture on the screen behind the stage without sending the player there (somebody else is singing). */
  tv(screen: HTMLCanvasElement | null): (() => void) | null {
    if (!screen) { if (!this.singing) this.stage.room.play(null); return null; }
    const t = new THREE.CanvasTexture(screen); t.colorSpace = THREE.SRGBColorSpace; this.stage.room.play(t);
    return () => { t.needsUpdate = true; };
  }
  applause(): void { this.crowd.cheer(); this.needs = addNeeds(this.needs, { fun: 30, social: 18 }); }

  // ---- other players ----
  /** The first-person wash is over: `done` when every glass is clean. */
  finishWash(done: boolean): void { this.player.stop(); if (!done) return; this.needs = addNeeds(this.needs, { energy: -5 }); this.cb.onEvent({ type: 'washed' }); }
  washUp(): void { this.use(STATIONS.find((s) => s.id === 'sink0')!, 'wash'); }
  /** Dirty glasses as the server counts them. */
  setDirty(n: number): void { this.dirty = n; this.back?.show(n); }
  /** Staff go through the steel door past the lounge into a room nobody else can see. */
  enterOffice(): void { this.enterBack(this.office, OFFICE_SPOT, OFFICE_VIEW, STAFF_DOOR); }
  /** Anybody may go into the security room. */
  enterSecurity(): void { frameSecurity(this.el0.clientWidth < this.el0.clientHeight); this.enterBack(this.guard, SECURITY_SPOT, SECURITY_VIEW, SECURITY_DOOR); }
  private enterBack(room: THREE.Group, spot: { x: number; z: number; yaw: number }, view: { pos: THREE.Vector3; at: THREE.Vector3 }, door: { x: number; z: number; yaw: number }): void {
    this.staff = { x: this.player.pos.x, z: this.player.pos.z, out: { x: door.x, z: door.z, yaw: door.yaw + Math.PI } }; this.player.stop(); this.player.place(spot, spot.yaw);
    // Sit at the desk and keep working: the seat holds the body, the 'play' pose keeps the hands busy at the keyboard.
    this.player.sit({ x: spot.x, z: spot.z, yaw: spot.yaw, h: 0.46, kind: 'table', stage: 0 }); this.player.act('play', 99999);
    room.visible = true; this.stage.fixed = view; this.cb.onMenu(null);
  }
  /** A preview picture in the security room's list appears or goes. */
  cameraPreview(i: number, canvas: HTMLCanvasElement | null): void { this.cctv.view(i, canvas); }
  private drawFeeds(dt: number): void {
    // Only from the chair: a camera over the whole screen is already live.
    if (!this.guard.visible || this.stage.fixed !== SECURITY_VIEW) return;
    this.cctv.update(dt, this.renderer, (target, cam) => {
      // The room's own screens cannot be drawn while they are being drawn into.
      this.guard.visible = false; this.stage.skyAt(cam.position);
      this.renderer.setRenderTarget(target); this.renderer.render(this.scene, cam); this.renderer.setRenderTarget(null);
      this.guard.visible = true; this.stage.skyAt(this.camera.position);
    });
  }
  private tapWall(x: number, y: number): void {
    if (!this.guard.visible || this.stage.fixed !== SECURITY_VIEW) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.el0.clientWidth) * 2 - 1, 1 - (y / this.el0.clientHeight) * 2), this.camera);
    const hit = ray.intersectObjects(this.guard.children, false)[0];
    if (hit?.object.userData.cctv !== undefined) this.onWallScreen?.(hit.object.userData.cctv as number);
  }
  /** From the security room: the whole screen is one camera of the bar, or (null) the room again. */
  watchCamera(i: number | null): void {
    if (!this.staff || !this.guard.visible) return;
    const c = i === null ? null : CCTV[i];
    this.stage.fixed = c ? { pos: new THREE.Vector3(...c.pos), at: new THREE.Vector3(...c.at), full: true, fov: this.el0.clientWidth < this.el0.clientHeight ? 88 : 64 } : SECURITY_VIEW;
  }
  private watchAds(dt: number): void {
    if (this.stage.mode !== 'play' || this.staff || this.death) return;
    this.adWatch.update(dt, this.camera, this.stage.room.adMeshes, (slot) => this.cb.onEvent({ type: 'adseen', slot }));
  }
  leaveOffice(): void {
    if (!this.staff) return;
    const out = this.staff.out; this.player.stop(); this.player.place(out, out.yaw); this.staff = null; this.office.visible = this.guard.visible = false; this.stage.fixed = null; this.stage.look(out.yaw + Math.PI);
  }
  state(id: string): PlayerState {
    if (this.staff) return { id, x: this.staff.x, z: this.staff.z, tx: this.staff.x, tz: this.staff.z, yaw: 0, pose: 'idle', h: 0, floor: 'ground' };
    if (this.cityMode) {
      const p = this.player, r = (n: number) => Math.round(n * 100) / 100;
      // Floor 'city' is not in InteriorFloor; the server accepts it and skips broadcast (city-disabled) or broadcasts with pose='away' (city-enabled). Other clients fall back to 'ground' and hide via pose='away'.
      return { id, x: r(p.pos.x), z: r(p.pos.z), tx: r(p.pos.x), tz: r(p.pos.z), yaw: r(p.yaw), pose: 'away' as PlayerState['pose'], h: 0, floor: 'city' as unknown as PlayerState['floor'] };
    }
    const p = this.player, r = (n: number) => Math.round(n * 100) / 100, to = p.seat ?? p.dest ?? (this.walkingKeys ? { x: p.pos.x + Math.sin(p.yaw) * p.speed * 0.4, z: p.pos.z + Math.cos(p.yaw) * p.speed * 0.4 } : p.pos);
    return { id, x: r(p.pos.x), z: r(p.pos.z), tx: r(to.x), tz: r(to.z), yaw: r(p.yaw), pose: this.ride ? ('away' as PlayerState['pose']) : p.moving || this.walkingKeys ? 'idle' : p.animator.pose, h: p.seat?.h ?? 0, floor: this.currentFloor, held: heldOf(p.holding, p.glass), ...(this.climb ? { st: r(p.pos.y) } : {}) };
  }
  /** Others announce where they are going; their figure walks there by itself. */
  private get remoteEnv() { return { scene: this.scene, pack: this.pack, stage: this.stage.room.stage, bikes: this.bikes, puffs: this.puffs }; }
  remote(s: PlayerState): void { syncRemote(this.remotes, s, this.remoteEnv, this.waiting); }
  relook(id: string, a: Appearance): void { this.remotes.get(id)?.sim.setAppearance(a); }
  /** A player left or lost the connection: they dissolve in a puff where they stood. */
  leave(id: string): void { const r = this.remotes.get(id); if (r) { this.remotes.delete(id); const sim = r.sim; this.puffs.burst(sim.pos.clone(), sim.holder, false, () => sim.dispose()); } this.waiting.delete(id); this.av.delete(id); }
  nameOf(id: string): string { return this.remotes.get(id)?.sim.appearance.name ?? 'Гість'; }
  /** The looks of another player in this hall, for their face on a game screen. */
  lookOf(id: string) { return this.remotes.get(id)?.sim.appearance; }

  /** The hall from above, as it is right now. People on the street are not on the plan. */
  plan(): PlanState | null {
    if (!this.stage || this.currentFloor !== 'ground') return null;
    const { stage, left } = this.stage.room, mark = (s: Sim, kind: Mark['kind']): Mark => ({ x: s.pos.x, z: s.pos.z, name: s.appearance.name, kind });
    const all = [...[...this.crowd.sims.values()].map((s) => [s, this.crowd.isKeeper(s.id) ? 'staff' : 'guest'] as const), ...[...this.remotes.values()].map((r) => [r.sim, 'player'] as const), ...(this.staff ? [] : [[this.player, 'me'] as const])];
    return { stage, left, people: all.filter(([s]) => s.holder.visible && s.pos.z < OUT_Z).map(([s, k]) => mark(s, k)) };
  }

  setTime(shift: number): void { this.stage.setTime(shift); }
  // ---- for tests ----
  private fake: { guests: number | null; stage: number | null } = { guests: null, stage: null };
  simulate(guests: number | null, stage: number | null): void { this.fake = { guests, stage }; this.crowd.rush = guests !== null; }
  stats() { const i = this.renderer.info.render; return { fps: Math.round(1 / this.slow), draws: i.calls, triangles: i.triangles, guests: this.crowd?.guests ?? 0, stage: this.stage?.room.stage ?? 0 }; }

  private grow(): void {
    const n = this.fake.guests ?? Math.max(this.population, this.remotes.size + 1), next = this.fake.stage ?? stageFor(n, this.stage.room.stage);
    this.crowd.size = this.fake.guests ?? 0;
    if (next === this.stage.room.stage) return;
    this.stage.setStage(next); this.nav = navForFloor(this.currentFloor, next); this.crowd.setStage(next, createNav(next));
    if (this.player.pos.x < this.stage.room.left && !this.outside && this.player.pos.z > -HALF_D) this.player.walk(this.nav, START_IN);
  }

  private async transitionToRoom(roomType: RoomType): Promise<void> {
    if (this.inTransition) return;
    this.inTransition = true;
    
    try {
      await this.roomManager.enterRoom(roomType);
      this.currentRoomType = roomType;
      this.cb.onEvent({ type: 'room-entered', roomType });
    } catch (e) {
      console.error('Room transition failed:', e);
    } finally {
      this.inTransition = false;
    }
  }

  private tick(t: number): void {
    furEye.copy(this.camera.position);
    const dt = Math.max(0, Math.min(0.1, (t - this.last) / 1000 || 0)), play = this.stage.mode === 'play';
    this.last = t;
    // A hidden tab or a throttled window must not count as a slow machine; resolution comes back when frames are fast again.
    const seen = document.visibilityState === 'visible';
    if (seen) this.slow += (dt - this.slow) * 0.02;
    if (seen && t - this.tuned > 4000) {
      const pr = this.renderer.getPixelRatio(), top = Math.min(devicePixelRatio, 1.25);
      if (this.slow > 0.024 && pr > 1) { this.tuned = t; this.renderer.setPixelRatio(Math.max(1, pr - 0.25)); }
      else if (this.slow < 0.0185 && pr < top) { this.tuned = t; this.renderer.setPixelRatio(Math.min(top, pr + 0.25)); }
    }
    if (this.ride) { const at = this.stage.street.traffic.carriedAt, now = serverNow(); if (at) this.player.place({ x: at.x, z: at.z }, this.player.yaw); if (now >= this.ride.arrive) this.endRide(); else this.cabin?.update(dt, (now - this.ride.depart) / (this.ride.arrive - this.ride.depart), this.camera.aspect); }
    else if (play && !this.death) { this.drive(dt); this.needs = decayNeeds(this.needs, dt); this.body = rest(this.body, dt); this.needs.health = overall(this.body); this.vitals(dt); }
    if (this.cig) {
      const c = this.cig;
      c.update(dt);
      if (c.coughed) { c.coughed = false; cough(); this.hurt({ lungs: -(drawHurt(c.state.held) + DRAW.coughHurts) }); this.pushHud(); }
      if (c.gone) {
        this.cig = null; this.aimArc.hide();
        if (c.butt) this.cb.onEvent({ type: 'butt', place: c.butt, at: c.landed });
        if (c.ended) this.cb.onEvent({ type: 'smoked', kind: c.kind });
      }
    }
    if (this.glass) {
      const g = this.glass;
      g.update();
      if (g.placed) { this.glass = null; this.leaveGlass(g); this.cb.onEvent({ type: 'glass', place: g.placed }); this.pushHud(); }
    }
    if (this.drinkHand) {
      const on = !!this.glass && this.stage.eyes && !this.ride;
      this.drinkHand.update(dt, this.camera, on, this.player.animator.pose, this.player.animator.began, this.glass?.left ?? 0, this.player.moving || this.walkingKeys, !!this.cig && this.cig.kind === 'cig' && (this.cig.state.stage === 'fire' || this.cig.state.stage === 'lighting'));
      if (!this.glass) { this.drinkHand.dispose(); this.drinkHand = null; }
    }
    if (this.heldEyes && !this.cig && !this.glass) { this.heldEyes = false; this.stage.setFirst(false); }
    if (this.leftGlasses.length && this.leftGlasses[0].until < performance.now()) this.leftGlasses.shift()!.mesh.removeFromParent();
    if (this.hand) {
      const pose = this.player.animator.pose, on = !!this.cig && this.stage.eyes && !this.ride;
      this.hand.update(dt, this.camera, on, pose === 'walk' || pose === 'run' || pose === 'idle' || pose === 'sip' ? 'cig' : pose, this.cig?.state ?? null, this.player.moving || this.walkingKeys);
      if (!this.cig && !on) { this.hand.dispose(); this.hand = null; }
    }
    this.snow.update(dt); this.back.update(dt); if (this.armed && !this.outside) { this.armed = false; this.player.hold(null); }
    this.neonSign?.update(dt); // Update neon sign animation
    updateStreetNeon(this.streetNeon, dt); // Update street decorations
    
    // Check for room portal collisions
    if (!this.inTransition && play && !this.outside) {
      const hitRoom = this.portalManager?.checkPortalCollision(this.player.pos, 1.5);
      if (hitRoom && this.currentRoomType !== hitRoom) {
        void this.transitionToRoom(hitRoom);
      }
    }
    
    const cam = this.camera.position;
    // Anything done on the spot, like waving or sitting down, is done on foot.
    if (this.riding && (this.player.seat || (this.player.busy && !this.player.moving))) this.getOff();
    { const r = this.riders; r.length = 0; if (!this.cityMode) r.push(this.player); for (const m of this.remotes.values()) r.push(m.sim); this.bikes.update(r); this.cityMode?.dress(this.player); }
    // Пилип keeps the counter unless a player stands behind it, here or in another browser. Never during the welcome: he greets the newcomer.
    this.crowd.counterTaken = (this.working || [...this.remotes.values()].some((r) => r.sim.holder.visible && r.sim.floor === 'ground' && behindCounter(r.sim.pos)));
    this.brew(dt);
    this.crowd.keepers[0].speak(this.keeperTalks && (this.crowd.barman.hosting || (this.crowd.barman.duty === 'duty' && !this.crowd.counterTaken)));
    this.player.speak(this.talking.has(ME) && !this.staff); for (const [id, r] of this.remotes) r.sim.speak(this.talking.has(id));
    const hell = this.currentFloor === 'maze' && this.stage.hell, dread = this.currentFloor === 'basement' || hell; this.updateLighter(dt, this.lighterHere() && !this.passing); this.heldHandUpdate(dt); this.weaponHandUpdate(dt); if (dread && !this.shades && !this.shadesLoading) { this.shadesLoading = true; void import('./shades').then(({ Shades: S }) => { this.shades = new S(); this.scene.add(this.shades.root); }, () => { this.shadesLoading = false; }); } this.shades?.update(dt, dread && !this.climb && !this.passing, this.nav, this.player.pos, this.camera, hell); if ((this.cellarIn -= dt) <= 0) { this.cellarIn = 1; this.shades?.bed(dread); }
    this.pianoKeys.update(dt); this.player.update(dt);
    // While city is active the holder lives in the city scene; pin its position
    // to the city rider's coords after Sim.update() may have adjusted pos.y.
    if (this.cityMode) { const p = this.cityMode.ride.riderPos; this.player.holder.position.set(p.x, 0, p.z); this.player.holder.rotation.y = this.cityMode.riderYaw; }
    this.footsteps(); this.crowd.update(dt, cam); this.cat.update(dt);
    if (this.waiting.size) buildWaiting(this.remotes, this.waiting, this.remoteEnv);
    for (const [id, r] of this.remotes) if (performance.now() - r.seen > 240000) this.leave(id); else r.sim.update(dt, r.sim.pos.distanceTo(cam));
    this.puffs.update(dt);
    // Changing the look: the hall goes quiet around the hero, nobody else is drawn (and their pets are not either).
    const dressing = this.stage.mode === 'edit';
    for (const r of this.remotes.values()) { r.sim.holder.visible = !r.away && !dressing; if (r.sim.pet) r.sim.pet.group.visible = !dressing; }
    const everyone = this.all; everyone.length = 0; everyone.push(this.player); for (const g of this.crowd.sims.values()) everyone.push(g); for (const m of this.remotes.values()) everyone.push(m.sim);
    this.stage.room.tickAds(dt);
    if (this.currentFloor === 'ground') this.stage.room.moveFurniture(dt, this.player.pos, !this.outside && !this.player.seat && (this.player.moving || this.walkingKeys), (x, z) => SEATS.some((s) => Math.hypot(s.x - x, s.z - z) < 0.3 && this.crowd.occupied(s)));
    avoid(everyone, dt, this.player, this.walkingKeys, this.stage.room.stage); this.smoke.update(dt, everyone);
    this.stepOnBus();
    if (!this.ride) { const p = this.player.pos, car = this.stage.street.traffic; if (car.overlaps(p) && !car.overlaps(this.prevPos)) { p.x = this.prevPos.x; p.z = this.prevPos.z; this.vel = { x: 0, z: 0 }; } else this.prevPos.copy(p); }
    if (this.stage.street.update(dt, everyone, cam) && play && this.crossing) this.cb.onEvent({ type: 'door' });
    if (this.doors.update(dt, this.pick(this.onGround, everyone, (s) => this.currentFloor === 'ground' && s.floor === 'ground'), this.player, CALM())) clack(0.3, 1400);
    // `onGround` still holds whoever the doors just saw. The knock is heard only by a player standing by the bar's half-door.
    if (this.stage.room.gate.update(dt, this.onGround, CALM()) && Math.hypot(this.player.pos.x - BAR_GATE.x, this.player.pos.z - BAR_GATE.z1) < 2.5) knock();
    if (this.inMaze) this.mazeFrame(dt, t / 1000); // seconds: the finds bob and the cat trots on it
    else if (this.pumpWorld?.root.visible && this.pumpWorld.update(dt, CALM())) pumpSound('lift');
    if (!this.inMaze) { const m = this.currentFloor === 'upper' || this.currentFloor === 'basement' ? this.mirrors.get(this.currentFloor) : null; m?.mirror.update(dt, this.player.pos, CALM()); }
    this.interior.update(dt, this.currentFloor, play && !this.riding && nearStairs(this.player.pos, this.currentFloor), this.pick(this.onFloor, everyone, (s) => s.floor === this.currentFloor && s.holder.visible), this.player.pos.z);
    // Skip bar-enter/leave tracking while city mode holds the holder in its own scene.
    if (!this.cityMode && this.outside !== this.wasOut) { this.wasOut = this.outside; if (!this.wasOut) this.did('enter'); }
    if (!this.player.moving && !this.walkingKeys) this.crossing = false;
    this.barrier.update(dt); this.bumpIn -= dt;
    this.point(t);
    const mm = this.marker.material as THREE.MeshBasicMaterial;
    if (this.marker.visible && (mm.opacity -= dt * 1.4) <= 0) this.marker.visible = false;
    if (this.stage.room.slide(dt)) this.stage.shadowDirty = true;
    // Walking to a place by itself turns the eyes there; looking round turns the body.
    this.led = this.player.moving && !this.walkingKeys ? 0.7 : this.walkingKeys ? 0 : this.led - dt; this.stage.led = this.led > 0;
    if (this.stage.eyes && this.stage.steered && !this.player.seat && !this.player.moving && !this.walkingKeys && !this.player.busy) this.player.yaw = this.stage.heading;
    this.stage.update(dt, this.player.pos, this.player.yaw, this.player.moving || this.walkingKeys, !!this.player.seat, this.crossing && Math.abs(this.player.pos.z - OUT_Z) < 2.4, this.el0.clientWidth, this.el0.clientHeight);
    // Dressing the hero only: whatever stands between the lens and the figure turns almost see-through. In the game the world stays solid.
    this.ghost.update(dt, this.stage.mode === 'edit', this.camera, this.scene, this.player.holder, this.player.pos);
    this.camera.getWorldDirection(gaze); hear(this.player.pos.x, this.player.pos.z, Math.atan2(gaze.x, gaze.z));
    if (this.death) { this.death.update(dt); this.death.frame(this.camera); }
    // Nobody fills the whole picture: figures right at the lens are hidden.
    // In the city the picture comes from the city's own camera, which always stays behind the rider.
    for (const s of everyone) s.person.group.visible = this.cityMode && s === this.player ? !this.cityMode.ride.inCar : this.stage.mode !== 'play' || Math.hypot(s.pos.x - cam.x, s.pos.z - cam.z) > (this.stage.eyes ? 0.3 : 0.7);
    this.hint(dt, play, everyone);
    if (this.stage.shadowDirty) { this.stage.shadowDirty = false; this.renderer.shadowMap.needsUpdate = true; }
    // The close-up on the big screen is a picture, not a window: ten a second is enough, and it saves a whole extra pass over the scene.
    if (this.tvIntro && !this.covered && (this.introIn -= dt) <= 0) {
      this.introIn = 0.1;
      const { rt, cam, card } = this.tvIntro, scr = this.stage.room.screen;
      // The screen cannot be drawn while it is being drawn into: hide it (and its card) for this one pass.
      scr.visible = false; card.visible = false;
      this.renderer.setRenderTarget(rt); this.renderer.render(this.scene, cam); this.renderer.setRenderTarget(null);
      scr.visible = true; card.visible = true;
    }
    this.drawFeeds(dt);
    // Not in the city, the bus or a raid: those draw another picture. A slow frame gets no extra work.
    if (this.chores.length && !this.covered && !this.cityMode && !this.ride && !this.raid && t > this.choreAt && dt < 0.09) { const from = performance.now(); this.chores.shift()!(); this.choreAt = t + 8 * (performance.now() - from); } // at most about a tenth of the time
    if (!this.covered) {
      if (this.cityMode) this.cityMode.render(this.renderer);
      else if (this.ride && this.cabin) this.cabin.render(this.renderer);
      else this.renderer.render(this.scene, this.camera);
      const [tvGlass, tvLounge] = this.tvScreen(); this.onTv?.(tvGlass, tvLounge);
      const hole = this.tvOn && !!tvGlass; if (hole !== this.tvHole) { this.tvHole = hole; this.back.tvLive(hole); }
    }
    this.watchAds(dt); this.streetSound(dt);
    if ((this.hudIn -= dt) < 0) { this.hudIn = 0.4; setRoomHere(!this.outside && this.currentFloor === 'ground' && zoneOf(this.player.pos.x, this.player.pos.z)?.group === 'games'); if (play || this.stage.mode === 'title') this.grow(); for (const [id, r] of this.remotes) r.sim.label(this.talking.has(id), this.av.get(id) ?? { mic: false, ear: true }); this.pushHud(); const plan = !this.outside && Math.hypot(this.player.pos.x - BOARD[0], this.player.pos.z - BOARD[2]) < 8 ? this.plan() : null; if (plan) this.stage.room.showPlan(plan); }
  }

  private point(t: number): void {
    const p = this.arrow.position;
    this.arrow.visible = !!this.goal && this.stage.mode === 'play' && !this.player.busy;
    if (!this.arrow.visible) return;
    if (this.outside || this.goal === 'enter') p.set(DOOR_X, 2.6, 5.4);
    else if (this.goal === 'talk') {
      const near = [...this.crowd.sims.values()].filter((s) => !this.crowd.isKeeper(s.id) && s.pos.z < 5).sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos))[0];
      if (near) p.set(near.pos.x, near.seat ? near.seat.h + 1.45 : 2.2, near.pos.z);
    } else p.set(1.5, 1.7, -2.8);
    p.y += Math.sin(t / 300) * 0.06; this.arrow.rotation.y = t / 700;
  }
  getRoomManager(): RoomManager {
    return this.roomManager;
  }

  getCurrentRoom(): RoomType | null {
    return this.currentRoomType;
  }

  dispose(): void { this.disposed = true; this.off.abort(); this.cityMode?.dispose(); this.cityMode = null; this.neonSign?.dispose(); disposeStreetNeon(this.streetNeon); this.cat?.pet.dispose(); this.cabin?.dispose(); this.hand?.dispose(); this.held?.hand.dispose(); this.bare?.dispose(); this.gun?.dispose(); this.bombHand?.dispose(); this.roomManager?.dispose(); this.portalManager?.dispose(); this.renderer.setAnimationLoop(null); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
