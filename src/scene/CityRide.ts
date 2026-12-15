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
import { RIDE } from './constants';
import { color } from '../ui/tokens';
import type { StreetLight } from './Stage';
import type { Pack } from '../models/pack';
import { CityProps, PROP_REACH, propSolids } from './cityProps';
import { CityHouses, HOUSE_REACH } from './cityHouses';
import { CityBoostView } from './cityBoostView';
import { Boosts, placeBoosts, type ActiveBoost, type BoostKind } from '../game/cityBoosts';
import { TileManager, type TileLoader, type TileBuilder, type TileClock } from './TileManager';

// ---- module-level temps (allocate nothing per frame) -----------------------
const _at = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

// ---- physics constants -----------------------------------------------------
const ACCEL_TAU     = 0.25;   // s — speed smoothing time constant
const TURN_TAU      = 0.12;   // s — steering smoothing time constant
const MAX_TURN_RATE = 2.2;    // rad/s at full stick

// ---- camera -----------------------------------------------------------------
/** The same view as on the bar's street (Stage.ts): the lens looks level at the rider's shoulders, so the street fills the picture and not the asphalt. */
const CAM_BACK = 4.5;  // m behind rider
const CAM_UP   = 2.45; // m above ground
const CAM_LOOK = 1.5;  // m above ground, the point it looks at
/** What the boosts do: how much faster, how big, how high over the street or the next roof, and how far ahead roofs are looked for. */
const TURBO = 2.3, FLY_SPEED = 1.7, GIANT = 2.4, FLY_LOW = 9, FLY_OVER = 2.5, LOOK_AHEAD = [0, 5, 10, 16, 22, 30], FALL = 16;
const CAM_TAU  = 0.14; // s — follow lag time constant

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
}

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
  /** Full speed of what the player rides, m/s. */
  top = RIDE;

  // Tile streaming
  private readonly mgr: TileManager;
  private readonly tileGroups = new Map<string, THREE.Group>();
  private readonly solids = new CitySolids();
  private readonly props: CityProps;
  private readonly houses: CityHouses;
  readonly boosts = new Boosts();
  private readonly boostView: CityBoostView;
  private vy = 0;
  /** How big the rider is now; grows and shrinks over half a second. */
  private size = 1;
  private _onBoost?: (active: ActiveBoost[], taken: BoostKind | null) => void;
  private boostKey = '';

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
    this.root.add(this.props.root, this.houses.root, this.boostView.root);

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
        if (solid) { this.solids.add(`${tz}:${tx}`, solid.buildings, solid.roads, p.x, p.z, propSolids(solid.props), solid.raised); this.props.add(`${tz}:${tx}`, solid.props, p.x, p.z); this.houses.add(`${tz}:${tx}`, solid.houses, p.x, p.z); this.boosts.add(`${tz}:${tx}`, placeBoosts(solid.roads, `${tz}:${tx}`, p.x, p.z)); }
      },
      (group, tz, tx) => {
        disposeTile(group);
        this.root.remove(group);
        this.tileGroups.delete(`${tz}:${tx}`);
        this.solids.remove(`${tz}:${tx}`);
        this.props.remove(`${tz}:${tx}`);
        this.houses.remove(`${tz}:${tx}`);
        this.boosts.remove(`${tz}:${tx}`);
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
    if (Math.hypot(this.px - this.shadowAt.x, this.pz - this.shadowAt.z) < SHADOW_STEP && this.tilesSeen === this.tileGroups.size) return false;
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

    // ---- smooth acceleration ------------------------------------------------
    const now = this.clock(), on = (k: BoostKind) => this.boosts.on(k, now);
    const targetSpeed = input.forward * this.top * (on('turbo') ? TURBO : 1) * (on('fly') ? FLY_SPEED : 1);
    const aAlpha = 1 - Math.exp(-dt / ACCEL_TAU);
    this.speed += (targetSpeed - this.speed) * aAlpha;

    // ---- smooth steering (only while moving) --------------------------------
    const targetTurn = Math.abs(this.speed) > 0.05 ? -input.turn * MAX_TURN_RATE : 0; // x east, z south: a positive yaw turns left, so D (turn +1) lowers it
    const tAlpha = 1 - Math.exp(-dt / TURN_TAU);
    this.turnRate += (targetTurn - this.turnRate) * tAlpha;
    this.yaw += this.turnRate * dt;

    // ---- integrate position -------------------------------------------------
    // x east: +sin(yaw); z south: +cos(yaw)
    this._height(dt, on('fly'));
    const posts = !on('giant'), ghost = on('ghost');
    if (!ghost) this._freeRider(posts);
    const sx = Math.sin(this.yaw) * this.speed * dt, sz = Math.cos(this.yaw) * this.speed * dt;
    const to = ghost ? { x: this.px + sx, z: this.pz + sz } : this.solids.move({ x: this.px, z: this.pz }, sx, sz, this.py, posts);
    const nx = to.x, nz = to.z;
    // Against a wall the bicycle keeps only the speed it really has, and a little more to start again.
    if (dt > 0) { const real = Math.hypot(nx - this.px, nz - this.pz) / dt + 0.6; this.speed = Math.max(-real, Math.min(real, this.speed)); }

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

    const taken = this.boosts.take(this.px, this.pz, this.py, now), active = this.boosts.active(now), key = active.map((b) => b.kind + Math.ceil(b.left / 1000)).join();
    if (taken || key !== this.boostKey) { this.boostKey = key; this._onBoost?.(active, taken); }
    const size = on('giant') ? GIANT : 1;
    this.size = this.reducedMotion ? size : this.size + (size - this.size) * (1 - Math.exp(-dt / 0.15));

    this._syncRiderMesh();
    this.mgr.update(this._rtz(), this._rtx());
  }
  /** Called when a boost is taken and every second while one works; an empty list when the last one ends. */
  onBoost(cb: (active: ActiveBoost[], taken: BoostKind | null) => void): void { this._onBoost = cb; }

  /**
   * Drive the camera.  Call once per frame, after update().
   * Positions the camera CAMERA_BACK behind and CAMERA_UP above the rider,
   * with an exponential-lag smooth follow.
   */
  updateCamera(camera: THREE.Camera, dt: number): void {
    // Closer when a house stands behind the rider, so the lens never looks from inside a wall; a ghost sees through them.
    const far = CAM_BACK * (1 + (this.size - 1) * 0.75) * (this.py > 3 ? 1.35 : 1), up = this.py + CAM_UP * (1 + (this.size - 1) * 0.6);
    let back = 1;
    while (back < far && (this.boosts.on('ghost', this.clock()) || !this.solids.wall(this.px - Math.sin(this.yaw) * (back + 0.3), this.pz - Math.cos(this.yaw) * (back + 0.3), up - 1.8))) back += 0.25;
    const targetX = this.px - Math.sin(this.yaw) * back;
    const targetZ = this.pz - Math.cos(this.yaw) * back;
    const alpha = 1 - Math.exp(-dt / CAM_TAU);
    this.camX += (targetX - this.camX) * alpha;
    this.camZ += (targetZ - this.camZ) * alpha;
    this.camY += (up - this.camY) * (1 - Math.exp(-dt / (CAM_TAU * 1.5)));
    camera.position.set(this.camX, this.camY, this.camZ);
    _camTarget.set(this.px, this.camY - CAM_UP + CAM_LOOK, this.pz);
    camera.lookAt(_camTarget);
    this.houses.update(this.px, this.pz);
    this.boostView.update(dt, this.boosts, this.clock(), _at.set(this.px, this.py, this.pz), this.size, camera.position);
    if (this.props.update(this.px, this.pz)) this.shadowAt.set(Infinity, 0, 0);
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
      this.root.add(holder);
      this._syncRiderMesh();
    } else if (this.heroHolder) {
      this.root.remove(this.heroHolder); this.heroHolder.scale.setScalar(1);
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
      this.root.remove(this.heroHolder); this.heroHolder.scale.setScalar(1);
      this.heroHolder = null;
    }
    this.props.dispose();
    this.houses.dispose();
    this.boostView.dispose();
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
  private _height(dt: number, fly: boolean): void {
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
