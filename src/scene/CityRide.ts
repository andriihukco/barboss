/**
 * CityRide — self-contained city-ride module.
 *
 * Owns a THREE.Group (root) that the caller adds to a scene.  The Engine
 * reuses its own renderer; this module never creates one.
 *
 * Coordinate convention: x east, y up, z south.
 * City centre = world origin (0, 0, 0).
 * Rider starts facing south (yaw = 0 ↔ +z).
 *
 * Vehicle placeholder: a small coloured box (no Pack dependency).
 * Step 4 can swap in the real bike geometry without changing this interface.
 */
import * as THREE from 'three';
import { type OsmTile, TILE_SIZE_M, RIDE_RADIUS_M } from '../game/osmTile';
import { buildTileMesh, disposeTile, type TileSolid } from './cityTile';
import { CitySolids } from '../game/citySolids';
import { loadTile, tilePosition } from './cityTiles';
import { CityFlames } from './cityFlames';
import { Dash, pace, topSpeed, turnRate, UNSEEN } from '../game/cityDrive';
import { color } from '../ui/tokens';
import type { StreetLight } from './Stage';
import type { Pack } from '../models/pack';
import { CityProps, mountShape, propMat, PROP_REACH, propSolids, type Prop } from './cityProps';
import { driveOf, halfOf, kindIn, offText, onText, rideKey } from './cityMounts';
import { CityTrafficView } from './cityTrafficView';
import { Traffic } from '../game/cityTraffic';
import type { Streets } from '../game/cityMap';
import { CityHouses, HOUSE_REACH } from './cityHouses';
import { CityBoostView } from './cityBoostView';
import { CityCoinsView } from './cityCoinsView';
import { Coins, placeCoins } from '../game/cityCoins';
import { Boosts, placeBoosts, type ActiveBoost, type BoostKind } from '../game/cityBoosts';
import { TileManager, type TileLoader, type TileBuilder, type TileClock } from './TileManager';

// ---- module-level temps (allocate nothing per frame) -----------------------
const _at = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

// ---- physics constants -----------------------------------------------------
const TURN_TAU      = 0.12;   // s — steering smoothing time constant
/** How far ahead, in seconds of riding, the city is loaded, and how near the rider may come to a part that is not there yet. */
const AHEAD_S = 4, AHEAD_MAX = 400, BLIND = 70;
/** On foot the player turns on the spot, this fast; a step aside when getting off, by how wide the thing is; and slower than this they can get off. */
const FOOT_TURN = 2.6, ASIDE = { car: 1.75, ride: 0.8 }, STILL = 1.2;
/** How many cars drive round the rider. */
const CARS = { high: 24, low: 14 };
/** Losing this much speed at once (m/s) is a crash: a thud and a jolt. */
const CRASH = 5;

// ---- camera -----------------------------------------------------------------
/** The same view as on the bar's street (Stage.ts): the lens looks level at the rider's shoulders, so the street fills the picture and not the asphalt. */
const CAM_BACK = 4.5;  // m behind rider
const CAM_UP   = 2.45; // m above ground
const CAM_LOOK = 1.5;  // m above ground, the point it looks at
/** What the boosts do: how big, how high over the street or the next roof, and how far ahead roofs are looked for. */
const FLY_HIGH = 90, CLIMB = 16, GIANT = 2.4, FLY_LOW = 9, FLY_OVER = 2.5, LOOK_AHEAD = [0, 5, 10, 16, 22, 30], FALL = 16;
const CAM_TAU  = 0.14; // s — follow lag time constant
/** The lens widens with speed, up to FOV_FAST at FAST m/s, and the bicycle draws away a little. */
const FOV = 54, FOV_FAST = 76, FAST = 55, PULL = 1.6;
/** The way in: from this far up and back, round and down behind the rider, in so many seconds; it starts when the houses are there, or after WAIT. */
export const INTRO = { up: 95, back: 120, turn: 1.9, s: 3, wait: 3 };

// ---- boundary ---------------------------------------------------------------
const BOUNDARY_COOLDOWN_MS = 1_500;
const RECOIL_DIST_M        = 1;
const RECOIL_DUR_MS        = 400;

/** Half the square round the rider that has shadows, in metres, and how far the rider goes before they are drawn again. */
const SHADOW = 45, SHADOW_STEP = 1.5;

// ---- public types -----------------------------------------------------------

export interface RideInput {
  /** −1 (reverse) … 0 (coast) … +1 (full throttle). */
  forward: number;
  /** −1 (left) … 0 (straight) … +1 (right). */
  turn: number;
  /** The speed-up button is held. */
  dash?: boolean;
  /** Higher (+1) or lower (-1) while flying. */
  lift?: number;
}
/** What the rider's instruments show, read every frame. */
export interface RideView { x: number; /** Metres over the street. */ y: number; z: number; /** Coins taken on this ride. */ coins: number; yaw: number; speed: number; charge: number; cool: number; dash: boolean; intro: boolean; /** The vehicle's own top speed, km/h. */ kmh: number; /** On their own feet. */ foot: boolean; /** What the action button does now: get on, get off; null when there is nothing to do. */ action: string | null }

export interface RideState {
  loading: boolean;
  failedTiles: [number, number][];
  atBoundary: boolean;
}

interface RecoilState {
  active: boolean;
  elapsed: number;   // ms
  startX: number; startZ: number;
  endX:   number; endZ:   number;
}

// ---- class ------------------------------------------------------------------

export class CityRide {
  /** Add this group to any THREE.Scene to show the city. */
  readonly root: THREE.Group;

  // Rider kinematics
  /** Starts in the middle of the widest asphalt road near the centre of Kyiv (found from the tiles), facing along it. */
  private px = 40.4; private pz = 7.2;
  private py = 0;
  private yaw   = -0.726;
  private speed = 0;
  private turnRate = 0;

  // Boundary
  private lastBoundaryMs: number;
  private _atBoundary = false;
  private recoil: RecoilState = { active: false, elapsed: 0, startX: 0, startZ: 0, endX: 0, endZ: 0 };
  private reducedMotion: boolean;

  // Camera
  private camX = -CAM_BACK; private camZ = 0; private camY = CAM_UP;

  // Light
  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly sunDir = new THREE.Vector3(0.4, 0.8, -0.2);
  private readonly shadowAt = new THREE.Vector3(Infinity, 0, 0);

  // Rider visual (procedural bike silhouette — no Pack dependency)
  private readonly riderMesh: THREE.Group;
  private readonly groundMesh: THREE.Mesh;
  // Real hero (player Sim holder) — set by Engine when available
  private heroHolder: THREE.Group | null = null;
  /** What the player rides, by its key (cityMounts.ts); null is on foot. */
  mount: string | null = rideKey('bicycle');
  private readonly mountMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), propMat);
  private get drive() { return driveOf(this.mount); }
  private get tail(): number { return halfOf(this.mount); }
  /** In a car the player is behind its dark windows. */
  get inCar(): boolean { return this.mount !== null && !kindIn(this.mount); }
  /** The player asked to get off and the vehicle is braking; what stands beside a walker, looked for a few times a second. */
  private leaving = false; private beside: Prop | null = null; private lookIn = 0;
  private traffic: Traffic | null = null;
  private readonly trafficView: CityTrafficView; private readonly trafficSize: number;
  private _onMount?: (on: boolean) => void;
  readonly dash = new Dash();
  private readonly flames: CityFlames;
  private lensYaw = -0.726; private jolt = 0;
  /** Seconds into the way in; null when it is over or was not asked for. `ready` is when the city was there. */
  private intro: { t: number; ready: number | null } | null = null;
  private _onDash?: (what: 'start' | 'empty') => void; private _onCrash?: (hard: number) => void;
  private readonly goal: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;

  // Tile streaming
  private readonly mgr: TileManager;
  private readonly tileGroups = new Map<string, THREE.Group>();
  private readonly solids = new CitySolids();
  private readonly props: CityProps;
  private readonly houses: CityHouses;
  readonly boosts = new Boosts();
  readonly coins = new Coins();
  private readonly coinView: CityCoinsView;
  /** The height the player chose while flying; null until they touch the buttons: then the flight keeps over the roofs by itself. */
  private height: number | null = null;
  private _onCoin?: (streak: number) => void; private streak = 0; private coinAt = -Infinity;
  private readonly boostView: CityBoostView;
  private vy = 0;
  /** How big the rider is now; grows and shrinks over half a second. */
  private size = 1;
  private _onBoost?: (active: ActiveBoost[], taken: BoostKind | null) => void;
  private boostKey = '';

  private readonly pack: Pack | null;
  // Injected clock (ms)
  private readonly clock: TileClock;

  // Callbacks
  private _onState?:    (s: RideState) => void;
  private _onBoundary?: () => void;

  constructor(opts: {
    winter?:      boolean;
    loader?:      TileLoader;
    tileBuilder?: TileBuilder;
    clock?:       TileClock;
    pack?:        Pack;
    high?:        boolean;
  } = {}) {
    this.clock = opts.clock ?? (() => Date.now());
    this.lastBoundaryMs = -Infinity;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.root = new THREE.Group();
    this.props = new CityProps(opts.pack ?? null, opts.winter ?? false, opts.high ? PROP_REACH.high : PROP_REACH.low);
    this.houses = new CityHouses(opts.pack ?? null, opts.high ? HOUSE_REACH.high : HOUSE_REACH.low);
    this.boostView = new CityBoostView(opts.pack ?? null, opts.high ? 120 : 80, this.reducedMotion);
    this.flames = new CityFlames(this.reducedMotion);
    this.coinView = new CityCoinsView(opts.high ? 130 : 85, this.reducedMotion);
    this.trafficView = new CityTrafficView(opts.pack ?? null, opts.high ? 45 : 26); this.trafficSize = opts.high ? CARS.high : CARS.low;
    this.pack = opts.pack ?? null; this.mountMesh.castShadow = true;
    // The beam over the place the player set on the map.
    this.goal = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 18, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: color.gold, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.goal.visible = false;
    this.root.add(this.props.root, this.houses.root, this.boostView.root, this.flames.root, this.coinView.root, this.trafficView.root, this.goal);

    // ---- lighting -----------------------------------------------------------
    const hemi = this.hemi = new THREE.HemisphereLight(
      opts.winter ? '#c8d8e8' : '#d0e8f8',
      '#a0987a',
      0.75,
    );
    const sun = this.sun = new THREE.DirectionalLight(
      opts.winter ? '#e4e8f0' : '#fff8e8',
      1.1,
    );
    sun.position.set(200, 400, -100);
    this.root.add(hemi, sun, sun.target);

    // ---- ground (single large plane covers entire ride radius + margin) ------
    this.groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry((RIDE_RADIUS_M + 200) * 2, (RIDE_RADIUS_M + 200) * 2),
      // The lawn of the park by the bar; round the houses and along the roads the tiles lay paving over it.
      new THREE.MeshLambertMaterial({ color: opts.winter ? '#f6f9fb' : '#5f8f4c' }),
    );
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = -0.08;
    this.groundMesh.receiveShadow = true;
    this.root.add(this.groundMesh);

    // ---- rider: procedural bicycle silhouette (no Pack dependency) -----------
    // Frame colour: near-black; rider colour: cherry. No shared materials needed.
    const frameMat = new THREE.MeshLambertMaterial({ color: '#1a1a24' });
    const riderMat = new THREE.MeshLambertMaterial({ color: color.cherry });
    const wheelGeo = new THREE.TorusGeometry(0.33, 0.045, 7, 18);
    const makeWheel = (): THREE.Mesh => {
      const m = new THREE.Mesh(wheelGeo, frameMat);
      m.rotation.x = Math.PI / 2; // stand upright
      return m;
    };
    const wheelF = makeWheel(); wheelF.position.set(0, 0.33, 0.56);
    const wheelR = makeWheel(); wheelR.position.set(0, 0.33, -0.56);
    // Frame: thin tall box connecting the two axles
    const frameFwd = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 1.12), frameMat);
    frameFwd.position.set(0, 0.56, 0);
    // Handlebar crossbar
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.055), frameMat);
    handlebar.position.set(0, 0.94, 0.56);
    // Saddle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.28), frameMat);
    saddle.position.set(0, 0.90, -0.14);
    // Rider body (small rounded box above the saddle)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.22), riderMat);
    body.position.set(0, 1.22, -0.08);
    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), riderMat);
    head.position.set(0, 1.56, 0.06);

    this.riderMesh = new THREE.Group();
    this.riderMesh.add(wheelF, wheelR, frameFwd, handlebar, saddle, body, head);
    this.root.add(this.riderMesh);

    // ---- tile manager -------------------------------------------------------
    const loader  = opts.loader      ?? loadTile;
    const builder = opts.tileBuilder ?? ((tile: OsmTile) => buildTileMesh(tile, { winter: opts.winter ?? false }));

    this.mgr = new TileManager(
      loader,
      builder,
      this.clock,
      (group, tz, tx) => {
        const p = tilePosition(tz, tx);
        group.position.set(p.x, 0, p.z);
        this.root.add(group);
        this.tileGroups.set(`${tz}:${tx}`, group);
        const solid = group.userData.solid as TileSolid | undefined;
        if (solid) { const here = this.props.add(`${tz}:${tx}`, solid.props, p.x, p.z); this.solids.add(`${tz}:${tx}`, solid.buildings, solid.roads, p.x, p.z, propSolids(here), solid.raised); this.houses.add(`${tz}:${tx}`, solid.houses, p.x, p.z); this.boosts.add(`${tz}:${tx}`, placeBoosts(solid.roads, `${tz}:${tx}`, p.x, p.z)); this.coins.add(`${tz}:${tx}`, placeCoins(solid.roads, `${tz}:${tx}`, p.x, p.z)); }
      },
      (group, tz, tx) => {
        disposeTile(group);
        this.root.remove(group);
        this.tileGroups.delete(`${tz}:${tx}`);
        this.solids.remove(`${tz}:${tx}`);
        this.props.remove(`${tz}:${tx}`);
        this.houses.remove(`${tz}:${tx}`);
        this.boosts.remove(`${tz}:${tx}`);
        this.coins.remove(`${tz}:${tx}`);
      },
      state => this._onState?.({ ...state, atBoundary: this._atBoundary }),
    );
  }

  // ---- public API -----------------------------------------------------------

  /** Lights the city like the bar's street; `shadows` only on the high tier, they cost a second pass over the nearest houses. */
  setLight(l: StreetLight, shadows: boolean): void {
    this.sunDir.copy(l.sun); this.sun.color.copy(l.sunColor); this.sun.intensity = l.sunPower;
    this.hemi.color.set('#fffaf2').multiply(l.walls); this.hemi.groundColor.set('#c4b59e').multiply(l.walls); this.hemi.intensity = 2.5;
    this.sun.castShadow = shadows;
    if (shadows) {
      const s = this.sun.shadow; s.mapSize.set(1024, 1024); s.normalBias = 0.08; s.bias = -0.0008;
      Object.assign(s.camera, { left: -SHADOW, right: SHADOW, top: SHADOW, bottom: -SHADOW, near: 1, far: 260 }); s.camera.updateProjectionMatrix();
    }
    this.shadowAt.set(Infinity, 0, 0);
  }
  /** Moves the sun along with the rider; true when the shadows have to be drawn again. */
  shadowMoved(): boolean {
    if (Math.hypot(this.px - this.shadowAt.x, this.pz - this.shadowAt.z) < Math.max(SHADOW_STEP, Math.abs(this.speed) * 0.1) && this.tilesSeen === this.tileGroups.size) return false;
    this.tilesSeen = this.tileGroups.size;
    this.shadowAt.set(this.px, 0, this.pz); this.sun.target.position.copy(this.shadowAt); this.sun.position.copy(this.sunDir).multiplyScalar(130).add(this.shadowAt);
    return this.sun.castShadow;
  }
  private tilesSeen = -1;

  /** Subscribe to streaming state changes.  Called from the manager's thread. */
  onState(cb: (s: RideState) => void):    void { this._onState    = cb; }
  /** Subscribe to boundary hits (rate-limited to once per 1.5 s). */
  onBoundary(cb: () => void):             void { this._onBoundary = cb; }

  /**
   * Advance the simulation by `dt` seconds.
   * input.forward / input.turn are both in [−1, 1].
   */
  update(dt: number, input: RideInput): void {
    // ---- recoil animation (runs for RECOIL_DUR_MS, skips normal movement) --
    if (this.recoil.active) {
      this.recoil.elapsed += dt * 1_000;
      const p = Math.min(1, this.recoil.elapsed / RECOIL_DUR_MS);
      this.px = this.recoil.startX + (this.recoil.endX - this.recoil.startX) * p;
      this.pz = this.recoil.startZ + (this.recoil.endZ - this.recoil.startZ) * p;
      if (p >= 1) this.recoil.active = false;
      this._syncRiderMesh();
      this.mgr.update(this._rtz(), this._rtx());
      return;
    }
    if (this.intro) input = { forward: 0, turn: 0 };

    // ---- speed: the vehicle's own, times everything that works now -----------
    const now = this.clock(), on = (k: BoostKind) => this.boosts.on(k, now);
    if (this.leaving) input = { ...input, forward: this.speed > 0.3 ? -1 : 0, dash: false };
    const did = this.dash.update(dt, !!input.dash && input.forward >= 0 && !this.intro); if (did) this._onDash?.(did);
    let top = topSpeed(this.drive, { dash: this.dash.on, nitro: this.boosts.nitro(now), fly: on('fly') });
    // Never faster than the city loads: where the houses ahead are not known yet, the rider waits for them.
    const sight = (d: number) => this.mgr.known(Math.floor((this.pz + Math.cos(this.yaw) * d) / TILE_SIZE_M), Math.floor((this.px + Math.sin(this.yaw) * d) / TILE_SIZE_M));
    if (this.mgr.tiles.size && this.speed >= 0 && !(sight(0) && sight(BLIND))) top = Math.min(top, UNSEEN);
    this.speed = pace(this.speed, this.dash.on ? 1 : input.forward, top, this.drive, dt, this.dash.on || on('turbo'));

    // ---- smooth steering (only while moving) --------------------------------
    const targetTurn = this.mount === null ? -input.turn * FOOT_TURN : Math.abs(this.speed) > 0.05 ? -input.turn * turnRate(this.speed) * (this.speed < 0 ? -1 : 1) : 0; // x east, z south: a positive yaw turns left, so D (turn +1) lowers it
    const tAlpha = 1 - Math.exp(-dt / TURN_TAU);
    this.turnRate += (targetTurn - this.turnRate) * tAlpha;
    this.yaw += this.turnRate * dt;

    // ---- integrate position -------------------------------------------------
    // x east: +sin(yaw); z south: +cos(yaw)
    this._drive(dt);
    this._height(dt, on('fly'), this.intro ? 0 : input.lift ?? 0); const fromX = this.px, fromZ = this.pz;
    const posts = !on('giant'), ghost = on('ghost');
    if (!ghost) this._freeRider(posts);
    const sx = Math.sin(this.yaw) * this.speed * dt, sz = Math.cos(this.yaw) * this.speed * dt;
    const to = ghost ? { x: this.px + sx, z: this.pz + sz } : this.solids.move({ x: this.px, z: this.pz }, sx, sz, this.py, posts);
    const nx = to.x, nz = to.z;
    // Against a wall the bicycle keeps only the speed it really has, and a little more to start again.
    if (dt > 0) { const real = Math.hypot(nx - this.px, nz - this.pz) / dt + 0.6; const was = Math.abs(this.speed); this.speed = Math.max(-real, Math.min(real, this.speed)); const lost = was - Math.abs(this.speed); if (lost > CRASH) { this.jolt = Math.min(1, lost / 20); this._onCrash?.(this.jolt); this.traffic?.bump(nx, nz); } }

    // ---- boundary clamp -----------------------------------------------------
    const dist2 = nx * nx + nz * nz;
    if (dist2 > RIDE_RADIUS_M * RIDE_RADIUS_M) {
      const d = Math.sqrt(dist2);
      const cx = (nx / d) * RIDE_RADIUS_M;
      const cz = (nz / d) * RIDE_RADIUS_M;
      this.px = cx; this.pz = cz;
      this.speed = 0;
      this._atBoundary = true;

      const now = this.clock();
      if (now - this.lastBoundaryMs >= BOUNDARY_COOLDOWN_MS) {
        this.lastBoundaryMs = now;
        this._onBoundary?.();
        // Recoil 1 m toward centre from the clamped position.
        const f = RECOIL_DIST_M / RIDE_RADIUS_M;
        const ex = cx * (1 - f);
        const ez = cz * (1 - f);
        if (this.reducedMotion) {
          this.px = ex; this.pz = ez;
        } else {
          this.recoil = { active: true, elapsed: 0, startX: cx, startZ: cz, endX: ex, endZ: ez };
        }
      }
    } else {
      this.px = nx; this.pz = nz;
      this._atBoundary = false;
    }

    // At full nitro one frame is a few metres long, so everything on the way counts, not only where it ends.
    let taken: BoostKind | null = null;
    const steps = Math.min(40, Math.max(1, Math.ceil(Math.hypot(this.px - fromX, this.pz - fromZ) / 1.5)));
    for (let i = 1; i <= steps && !taken; i++) taken = this.boosts.take(fromX + ((this.px - fromX) * i) / steps, fromZ + ((this.pz - fromZ) * i) / steps, this.py, now);
    for (const c of this.coins.take({ x: fromX, z: fromZ }, { x: this.px, y: this.py, z: this.pz }, this.size, now)) { this.streak = now - this.coinAt < 1200 ? this.streak + 1 : 0; this.coinAt = now; this.coinView.pop(c); this._onCoin?.(this.streak); }
    const active = this.boosts.active(now), key = active.map((b) => `${b.kind}${b.level ?? ''}:${Math.ceil(b.left / 1000)}`).join();
    if (taken || key !== this.boostKey) { this.boostKey = key; this._onBoost?.(active, taken); }
    const size = on('giant') ? GIANT : 1;
    this.size = this.reducedMotion ? size : this.size + (size - this.size) * (1 - Math.exp(-dt / 0.15));

    if (this.leaving && Math.abs(this.speed) < STILL && this.py < 3) this._getOff();
    if ((this.lookIn -= dt) <= 0) { this.lookIn = 0.15; this.beside = this.mount === null && this.py < 3 ? this.props.nearest(this.px, this.pz) : null; }

    this._syncRiderMesh();
    this._load();
  }
  /** The cars drive, see the rider, and stand in their way. */
  private _drive(dt: number): void {
    if (!this.traffic) return;
    const left = this.props.left;
    this.traffic.update(dt, { x: this.px, z: this.pz, yaw: this.yaw, speed: this.speed, half: this.py < 1.5 ? this.tail * this.size : null }, left.map((p) => ({ x: p.x, z: p.z, half: halfOf(p.key) })));
    const near = (q: { x: number; z: number }) => Math.abs(q.x - this.px) < 30 && Math.abs(q.z - this.pz) < 30;
    this.solids.setMoving([...this.traffic.cars.filter(near).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, w: 1.9, d: c.len, h: c.key === 'delivery-van' ? 2.6 : 1.5 })), ...propSolids(left.filter(near))]);
  }
  /** The net of streets has come: cars begin to drive on it. */
  setStreets(net: Streets): void { this.traffic ??= new Traffic(net, this.trafficSize); }
  get cars(): readonly { x: number; z: number; v: number }[] { return this.traffic?.cars ?? []; }

  /** The action button: gets onto what stands beside the player, or brakes and gets off. */
  use(): void {
    if (this.intro || this.recoil.active) return;
    if (this.mount !== null) { if (this.py < 3) this.leaving = true; return; }
    const p = this.props.nearest(this.px, this.pz); if (!p) return;
    this.props.take(p); this.solids.take(p.x, p.z);
    this.px = p.x; this.pz = p.z; this.yaw = p.yaw; this.speed = this.turnRate = 0; this.setMount(p.key); this._onMount?.(true);
  }
  private _getOff(): void {
    const key = this.mount!, side = this.inCar ? ASIDE.car : ASIDE.ride, at = { x: this.px, z: this.pz };
    this.leaving = false; this.speed = 0; this.setMount(null);
    this.props.leave({ key, x: at.x, y: this.py, z: at.z, yaw: this.yaw });
    if (!kindIn(key)) this.solids.setMoving(propSolids([{ key, x: at.x, y: 0, z: at.z, yaw: this.yaw }]));
    // Out on the left, where the driver sits; on the other side or behind when a wall or a car is there.
    for (const [r, b] of [[side, 0], [-side, 0], [0, -halfOf(key) - 0.8], [0, halfOf(key) + 0.8]]) {
      const x = at.x + Math.cos(this.yaw) * r + Math.sin(this.yaw) * b, z = at.z - Math.sin(this.yaw) * r + Math.cos(this.yaw) * b;
      if (this.solids.free(x, z, this.py)) { this.px = x; this.pz = z; break; }
    }
    this.lookIn = 0; this._onMount?.(false);
  }
  /** Puts the player onto a thing, or on their feet. */
  setMount(key: string | null): void {
    this.mount = key; this.leaving = false; this.solids.pad = this.inCar ? 0.5 : 0;
    this.mountMesh.geometry.dispose(); this.mountMesh.geometry = key ? mountShape(this.pack, key) : new THREE.BufferGeometry(); this.mountMesh.visible = !!key;
  }
  /** The vehicle under the player, for the figure's hands and feet; null in a car and on foot. */
  get saddle(): THREE.Object3D | null { return this.mount !== null && !this.inCar ? this.mountMesh : null; }
  /** Got on (true) or off. */
  onMount(cb: (on: boolean) => void): void { this._onMount = cb; }
  /** The tiles round the rider, and round the place they reach in a few seconds. */
  private _load(): void {
    const d = Math.min(AHEAD_MAX, Math.max(0, this.speed) * AHEAD_S);
    this.mgr.update(this._rtz(), this._rtx(), [Math.floor((this.pz + Math.cos(this.yaw) * d) / TILE_SIZE_M), Math.floor((this.px + Math.sin(this.yaw) * d) / TILE_SIZE_M)]);
  }
  /** Lets the camera come down over the city to the rider. Not with reduced motion: there it is a cut. */
  startIntro(): void { if (!this.reducedMotion) this.intro = { t: 0, ready: null }; }
  skipIntro(): void { this.intro = null; }
  get view(): RideView { return { x: this.px, y: this.py, z: this.pz, coins: this.coins.count, yaw: this.yaw, speed: this.speed, charge: this.dash.charge, cool: this.dash.cool, dash: this.dash.on, intro: !!this.intro, kmh: this.drive.kmh, foot: this.mount === null, action: this.intro || this.leaving || this.py >= 3 ? null : this.mount !== null ? offText(this.mount) : this.beside ? onText(this.beside.key) : null }; }
  onDash(cb: (what: 'start' | 'empty') => void): void { this._onDash = cb; }
  coinsNear(reach: number): readonly { x: number; z: number }[] { return this.coins.near(this.px, this.pz, reach, this.clock()); }
  /** A coin is taken; `streak` counts those taken one right after another. */
  onCoin(cb: (streak: number) => void): void { this._onCoin = cb; }
  /** `hard` is 0 … 1. */
  onCrash(cb: (hard: number) => void): void { this._onCrash = cb; }
  /** The beam over the place set on the map; null takes it away. */
  setGoal(at: { x: number; z: number } | null): void { this.goal.visible = !!at; if (at) this.goal.position.set(at.x, 0, at.z); }
  /** Called when a boost is taken and every second while one works; an empty list when the last one ends. */
  onBoost(cb: (active: ActiveBoost[], taken: BoostKind | null) => void): void { this._onBoost = cb; }

  /**
   * Drive the camera.  Call once per frame, after update().
   * Positions the camera CAMERA_BACK behind and CAMERA_UP above the rider,
   * with an exponential-lag smooth follow.
   */
  updateCamera(camera: THREE.Camera, dt: number): void {
    // The lens swings round a little after the rider turns. Closer when a house stands behind them, so it never looks from inside a wall; a ghost sees through them.
    const fast = this.reducedMotion ? 0 : Math.min(1, Math.abs(this.speed) / FAST), big = this.boosts.on('turbo', this.clock()) ? 1 : 0;
    this.lensYaw += Math.atan2(Math.sin(this.yaw - this.lensYaw), Math.cos(this.yaw - this.lensYaw)) * (1 - Math.exp(-dt / 0.1));
    const far = (CAM_BACK + (this.inCar ? 2 : 0)) * (1 + (this.size - 1) * 0.75) * (this.py > 3 ? 1.35 : 1) + fast * PULL, up = this.py + CAM_UP * (1 + (this.size - 1) * 0.6), sin = Math.sin(this.lensYaw), cos = Math.cos(this.lensYaw);
    let back = 1;
    while (back < far && (this.boosts.on('ghost', this.clock()) || !this.solids.wall(this.px - sin * (back + 0.3), this.pz - cos * (back + 0.3), up - 1.8))) back += 0.25;
    const targetX = this.px - sin * back;
    const targetZ = this.pz - cos * back;
    // At speed the lens keeps closer up, or the rider would leave it behind.
    const tau = Math.min(CAM_TAU, 1.2 / Math.max(1, Math.abs(this.speed))), alpha = 1 - Math.exp(-dt / tau);
    this.camX += (targetX - this.camX) * alpha;
    this.camZ += (targetZ - this.camZ) * alpha;
    this.camY += (up - this.camY) * (1 - Math.exp(-dt / (CAM_TAU * 1.5)));
    this.jolt = Math.max(0, this.jolt - dt * 2.5);
    const shake = this.reducedMotion ? 0 : this.jolt * this.jolt * 0.35 + big * fast * 0.018, t = this.clock() / 1000;
    camera.position.set(this.camX + Math.sin(t * 61) * shake, this.camY + Math.sin(t * 73) * shake, this.camZ + Math.cos(t * 57) * shake);
    _camTarget.set(this.px, this.camY - CAM_UP + CAM_LOOK, this.pz);
    camera.lookAt(_camTarget);
    if (this.intro) this._introCamera(camera, dt);
    if (camera instanceof THREE.PerspectiveCamera) {
      const want = this.intro ? FOV : FOV + (FOV_FAST - FOV) * Math.min(1, fast * (1 + big * 0.25)), fov = camera.fov + (want - camera.fov) * (1 - Math.exp(-dt / 0.25));
      if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }
    this.flames.update(dt, _at.set(this.px, this.py, this.pz), this.yaw, this.size, this.tail, this.intro ? 0 : this.boosts.nitro(this.clock()), this.dash.on);
    this.coinView.update(dt, this.coins, this.px, this.pz, this.clock());
    if (this.traffic) this.trafficView.update(this.traffic.cars, this.px, this.pz);
    this.houses.update(this.px, this.pz);
    this.boostView.update(dt, this.boosts, this.clock(), _at.set(this.px, this.py, this.pz), this.size, camera.position);
    if (this.props.update(this.px, this.pz)) this.shadowAt.set(Infinity, 0, 0);
  }

  /** High over the city in the clouds until its houses are there, then round and down to the place behind the rider where the ride begins. `clouds` (1 … 0) is how thick they are. */
  clouds = 0;
  private _introCamera(camera: THREE.Camera, dt: number): void {
    const n = this.intro!; n.t += dt;
    if (n.ready === null && ((this.mgr.loadedCount >= 9 && !this.mgr.inflightCount) || n.t > INTRO.wait)) n.ready = n.t;
    const k = n.ready === null ? 0 : Math.min(1, (n.t - n.ready) / INTRO.s), e = k * k * (3 - 2 * k), left = 1 - e;
    this.clouds = Math.max(0, 1 - k / 0.35);
    const a = this.lensYaw + INTRO.turn * left, back = CAM_BACK + INTRO.back * left;
    camera.position.set(this.px - Math.sin(a) * back, camera.position.y + INTRO.up * left * left, this.pz - Math.cos(a) * back);
    camera.lookAt(_camTarget);
    if (k >= 1) { this.intro = null; this.clouds = 0; }
  }

  /** Manually retry a failed tile. */
  retry(tz: number, tx: number): void { this.mgr.retry(tz, tx); }

  /** Teleport the rider to world-space (x, z).  For the perf harness only. */
  setRiderPos(x: number, z: number): void {
    this.px = x; this.pz = z;
    this._syncRiderMesh();
    this.mgr.update(this._rtz(), this._rtx());
  }

  get riderPos():  { x: number; z: number }         { return { x: this.px, z: this.pz }; }
  get riderYaw():  number                            { return this.yaw; }
  get riderTile(): { tz: number; tx: number }        { return { tz: this._rtz(), tx: this._rtx() }; }
  get loadedTileCount(): number                      { return this.mgr.loadedCount; }
  get inflightTileCount(): number                    { return this.mgr.inflightCount; }
  get failedTiles(): [number, number][]              { return this.mgr.failedTiles; }

  /**
   * Swap the placeholder bike silhouette for the player's real Sim holder.
   * Pass null to restore the placeholder (called by CityMode.detachHero).
   */
  setHero(holder: THREE.Group | null): void {
    if (holder) {
      this.heroHolder = holder;
      this.riderMesh.visible = false;
      this.root.add(holder); holder.add(this.mountMesh);
      this._syncRiderMesh();
    } else if (this.heroHolder) {
      this.root.remove(this.heroHolder); this.heroHolder.scale.setScalar(1); this.mountMesh.removeFromParent();
      this.heroHolder = null;
      this.riderMesh.visible = true;
    }
  }

  /** Triangle count across all visible tile groups. */
  triangleCount(): number {
    let n = 0;
    for (const g of this.tileGroups.values()) {
      for (const child of g.children) {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) continue;
        const geo = mesh.geometry;
        n += geo.index ? geo.index.count / 3 : geo.getAttribute('position').count / 3;
      }
    }
    return n;
  }

  /** Free all GPU resources and clear the root group. */
  dispose(): void {
    this.mgr.dispose();
    // If the real hero was attached, remove it from the root so the caller can
    // re-parent it back to the bar scene before root.clear() destroys everything.
    if (this.heroHolder) {
      this.root.remove(this.heroHolder); this.heroHolder.scale.setScalar(1); this.mountMesh.removeFromParent();
      this.heroHolder = null;
    }
    this.mountMesh.geometry.dispose(); this.trafficView.dispose();
    this.props.dispose();
    this.houses.dispose();
    this.boostView.dispose();
    this.flames.dispose(); this.coinView.dispose(); this.goal.geometry.dispose(); this.goal.material.dispose();
    // Dispose every mesh inside the procedural rider group.
    this.riderMesh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m: THREE.Material) => m.dispose());
        else (o.material as THREE.Material).dispose();
      }
    });
    this.groundMesh.geometry.dispose();
    (this.groundMesh.material as THREE.Material).dispose();
    this.root.clear();
  }

  // ---- private helpers ------------------------------------------------------

  private _rtz(): number { return Math.floor(this.pz / TILE_SIZE_M); }
  private _rtx(): number { return Math.floor(this.px / TILE_SIZE_M); }

  /** A tile that loads late, a jump, or the end of a boost can leave the rider inside something: they go on from the nearest free ground, or a street. */
  private _freeRider(posts = true): void {
    if (this.solids.free(this.px, this.pz, this.py, posts)) return;
    const s = this.solids.nearby(this.px, this.pz, this.py) ?? this.solids.street(this.px, this.pz);
    if (s) { this.px = s.x; this.pz = s.z; this.speed = 0; }
  }
  /** Up over the roofs while flying; otherwise down to what is under the wheels: a roof, the pavement or the road. A roof is ridden off like a kerb. */
  private _height(dt: number, fly: boolean, lift: number): void {
    if (!fly) this.height = null;
    else if (lift || this.height !== null) {
      // Chosen by the player: down to a metre over the street or the roof below, up to the clouds. A house higher than that is in the way.
      const under = this.solids.roof(this.px, this.pz, this.py + 0.5);
      this.height = Math.max(under + 1, Math.min(FLY_HIGH, (this.height ?? this.py) + lift * CLIMB * dt));
      this.py += (this.height - this.py) * (1 - Math.exp(-dt / 0.12)); this.vy = 0;
      return;
    }
    if (fly) {
      let top = 0;
      for (const d of LOOK_AHEAD) top = Math.max(top, this.solids.roof(this.px + Math.sin(this.yaw) * d, this.pz + Math.cos(this.yaw) * d));
      this.py += (Math.max(FLY_LOW, top + FLY_OVER) - this.py) * (1 - Math.exp(-dt / 0.45)); this.vy = 0;
      return;
    }
    const ground = this.solids.roof(this.px, this.pz, this.py + 0.5) || (this.solids.pavement(this.px, this.pz) ? 0.12 : 0);
    if (this.py > ground + 0.2) { this.vy = Math.max(-11, this.vy - FALL * dt); this.py = Math.max(ground, this.py + this.vy * dt); }
    else { this.vy = 0; this.py += (ground - this.py) * (1 - Math.exp(-dt / 0.05)); }
  }

  /** Puts the rider where the ride has them. Once more right before the picture: the figure's own update sets its feet on the bar's floor. */
  placeRider(): void { this._syncRiderMesh(); }
  private _syncRiderMesh(): void {
    this.riderMesh.position.set(this.px, this.py, this.pz);
    this.riderMesh.rotation.y = this.yaw;
    if (this.heroHolder) {
      this.heroHolder.position.set(this.px, this.py, this.pz);
      this.heroHolder.rotation.y = this.yaw;
      this.heroHolder.scale.setScalar(this.size);
    }
  }
}
