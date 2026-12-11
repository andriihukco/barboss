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
import { buildTileMesh, disposeTile } from './cityTile';
import { loadTile, tilePosition } from './cityTiles';
import { RIDE } from './constants';
import { color } from '../ui/tokens';
import { TileManager, type TileLoader, type TileBuilder, type TileClock } from './TileManager';

// ---- module-level temps (allocate nothing per frame) -----------------------
const _camTarget = new THREE.Vector3();

// ---- physics constants -----------------------------------------------------
const ACCEL_TAU     = 0.25;   // s — speed smoothing time constant
const TURN_TAU      = 0.12;   // s — steering smoothing time constant
const MAX_TURN_RATE = 2.2;    // rad/s at full stick

// ---- camera -----------------------------------------------------------------
const CAM_BACK = 4;    // m behind rider
const CAM_UP   = 2;    // m above ground
const CAM_TAU  = 0.14; // s — follow lag time constant

// ---- boundary ---------------------------------------------------------------
const BOUNDARY_COOLDOWN_MS = 1_500;
const RECOIL_DIST_M        = 1;
const RECOIL_DUR_MS        = 400;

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
  private yaw   = -0.726;
  private speed = 0;
  private turnRate = 0;

  // Boundary
  private lastBoundaryMs: number;
  private _atBoundary = false;
  private recoil: RecoilState = { active: false, elapsed: 0, startX: 0, startZ: 0, endX: 0, endZ: 0 };
  private reducedMotion: boolean;

  // Camera
  private camX = -CAM_BACK; private camZ = 0;

  // Rider visual (procedural bike silhouette — no Pack dependency)
  private readonly riderMesh: THREE.Group;
  private readonly groundMesh: THREE.Mesh;
  // Real hero (player Sim holder) — set by Engine when available
  private heroHolder: THREE.Group | null = null;

  // Tile streaming
  private readonly mgr: TileManager;
  private readonly tileGroups = new Map<string, THREE.Group>();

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
  } = {}) {
    this.clock = opts.clock ?? (() => Date.now());
    this.lastBoundaryMs = -Infinity;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.root = new THREE.Group();

    // ---- lighting -----------------------------------------------------------
    const hemi = new THREE.HemisphereLight(
      opts.winter ? '#c8d8e8' : '#d0e8f8',
      '#a0987a',
      0.75,
    );
    const sun = new THREE.DirectionalLight(
      opts.winter ? '#e4e8f0' : '#fff8e8',
      1.1,
    );
    sun.position.set(200, 400, -100);
    this.root.add(hemi, sun);

    // ---- ground (single large plane covers entire ride radius + margin) ------
    this.groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry((RIDE_RADIUS_M + 200) * 2, (RIDE_RADIUS_M + 200) * 2),
      // Cool concrete grey: distinct from cream buildings and dark asphalt roads
      new THREE.MeshLambertMaterial({ color: '#9cb38a' }),
    );
    this.groundMesh.rotation.x = -Math.PI / 2;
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
      },
      (group, tz, tx) => {
        disposeTile(group);
        this.root.remove(group);
        this.tileGroups.delete(`${tz}:${tx}`);
      },
      state => this._onState?.({ ...state, atBoundary: this._atBoundary }),
    );
  }

  // ---- public API -----------------------------------------------------------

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
    const targetSpeed = input.forward * RIDE;
    const aAlpha = 1 - Math.exp(-dt / ACCEL_TAU);
    this.speed += (targetSpeed - this.speed) * aAlpha;

    // ---- smooth steering (only while moving) --------------------------------
    const targetTurn = Math.abs(this.speed) > 0.05 ? -input.turn * MAX_TURN_RATE : 0; // x east, z south: a positive yaw turns left, so D (turn +1) lowers it
    const tAlpha = 1 - Math.exp(-dt / TURN_TAU);
    this.turnRate += (targetTurn - this.turnRate) * tAlpha;
    this.yaw += this.turnRate * dt;

    // ---- integrate position -------------------------------------------------
    // x east: +sin(yaw); z south: +cos(yaw)
    const nx = this.px + Math.sin(this.yaw) * this.speed * dt;
    const nz = this.pz + Math.cos(this.yaw) * this.speed * dt;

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

    this._syncRiderMesh();
    this.mgr.update(this._rtz(), this._rtx());
  }

  /**
   * Drive the camera.  Call once per frame, after update().
   * Positions the camera CAMERA_BACK behind and CAMERA_UP above the rider,
   * with an exponential-lag smooth follow.
   */
  updateCamera(camera: THREE.Camera, dt: number): void {
    const targetX = this.px - Math.sin(this.yaw) * CAM_BACK;
    const targetZ = this.pz - Math.cos(this.yaw) * CAM_BACK;
    const alpha = 1 - Math.exp(-dt / CAM_TAU);
    this.camX += (targetX - this.camX) * alpha;
    this.camZ += (targetZ - this.camZ) * alpha;
    camera.position.set(this.camX, CAM_UP, this.camZ);
    _camTarget.set(this.px, 0, this.pz);
    camera.lookAt(_camTarget);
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
      this.root.remove(this.heroHolder);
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
      this.root.remove(this.heroHolder);
      this.heroHolder = null;
    }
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

  private _syncRiderMesh(): void {
    this.riderMesh.position.set(this.px, 0, this.pz);
    this.riderMesh.rotation.y = this.yaw;
    if (this.heroHolder) {
      this.heroHolder.position.set(this.px, 0, this.pz);
      this.heroHolder.rotation.y = this.yaw;
    }
  }
}
