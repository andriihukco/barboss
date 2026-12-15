/**
 * CityMode — thin wrapper around CityRide that the Engine drives.
 *
 * Has its own THREE.Scene and PerspectiveCamera.  The Engine reuses its
 * own WebGLRenderer — this module never creates one.
 */
import * as THREE from 'three';
import { CityRide, type RideInput, type RideState, type RideView } from './CityRide';
import { VEHICLES, type Kind } from './vehicles';
import { kindIn, rideKey } from './cityMounts';
import { loadCityNet } from '../net/cityMap';
import type { Sim } from './Sim';
import { MOST } from '../game/cityDrive';
import { cityMount, coin, crash, dashEmpty, dashStart, nitroStart, wind } from '../ui/citySound';
import type { ActiveBoost, BoostKind } from '../game/cityBoosts';
import { THEME } from '../game/theme';
import type { Pack } from '../models/pack';
import type { StreetLight } from './Stage';
import { tier } from './quality';

export type { RideInput, RideState, RideView };
const HAZE: readonly [number, number] = [30, 260], buzz = (ms: number): void => { try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };

export class CityMode {
  private readonly scene: THREE.Scene;
  readonly cam: THREE.PerspectiveCamera;
  readonly ride: CityRide;
  /** The player's holder group, reparented into this scene while city is active. */
  private _heroHolder: THREE.Group | null = null;

  /** The bar's own sky; its material belongs to the bar. */
  private sky: THREE.Mesh | null = null;

  private _onExit?: () => void;
  private _onState?: (s: RideState) => void;
  private _onBoundary?: () => void;

  private readonly air = wind();

  constructor(aspect: number, light?: StreetLight, pack?: Pack, kind: Kind = 'bicycle') {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#b8d4e8');
    this.scene.fog = new THREE.Fog('#b8d4e8', ...HAZE); // the haze over the bar's street, opened up for a city

    this.cam = new THREE.PerspectiveCamera(54, aspect, 0.25, 600); // the bar's lens

    this.ride = new CityRide({ winter: THEME.christmas, pack, high: tier() === 'high' });
    this.ride.setMount(rideKey(kind));
    // The same map the navigator draws. Building the net takes a moment, so it waits for a quiet one; without it the streets are only empty.
    loadCityNet().then((n) => setTimeout(() => { if (!this.gone) this.ride.setStreets(n.streets()); }, 300), () => undefined);
    this.ride.onMount((on) => { cityMount(on); buzz(25); });
    this.ride.onDash((what) => { if (what === 'start') { dashStart(); buzz(20); } else dashEmpty(); });
    this.ride.onCoin(coin);
    this.ride.onCrash((hard) => { crash(hard); buzz(Math.round(30 + 40 * hard)); });
    this.scene.add(this.ride.root);
    if (light) this.setLight(light);

    this.ride.onState((s) => this._onState?.(s));
    this.ride.onBoundary(() => this._onBoundary?.());
  }

  /** Advance city physics and camera by `dt` seconds. */
  update(dt: number, input: RideInput): void {
    this.ride.update(dt, input);
    this.ride.updateCamera(this.cam, dt);
    this.air.set(Math.min(1, Math.abs(this.ride.view.speed) / (MOST * 0.6)));
    // On the way in the haze is the clouds: thick at the top, then far enough off to see the city from above.
    const fog = this.scene.fog as THREE.Fog, c = this.ride.clouds, high = Math.max(0, this.cam.position.y - 12);
    fog.near = HAZE[0] * (1 - c); fog.far = (HAZE[1] + high * 2.4) * (1 - c) + 60 * c;
    this.sky?.position.copy(this.cam.position);
  }

  /** The same hour and the same sky as over the bar's street, so riding out does not change the world. */
  setLight(l: StreetLight): void {
    (this.scene.background as THREE.Color).copy(l.haze); (this.scene.fog as THREE.Fog).color.copy(l.haze);
    this.ride.setLight(l, tier() === 'high');
    if (!this.sky) { this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 14), l.dome); this.sky.renderOrder = -1; this.scene.add(this.sky); }
  }

  /** Draw the city using the Engine's shared renderer (never creates its own).
   *  Tone mapping stays on, as for the bar: without it the same colours look flat and dark. */
  render(renderer: THREE.WebGLRenderer): void {
    this.ride.placeRider();
    // The sun's shadows follow the rider; the map is drawn again only when they have moved.
    if (this.ride.shadowMoved()) renderer.shadowMap.needsUpdate = true;
    renderer.render(this.scene, this.cam);
  }

  resize(w: number, h: number): void {
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  retry(tz: number, tx: number): void { this.ride.retry(tz, tx); }

  get loadedTileCount():  number { return this.ride.loadedTileCount; }
  get inflightTileCount(): number { return this.ride.inflightTileCount; }

  /** Teleport the rider to world-space (x, z).  For the perf harness only. */
  setRiderPos(x: number, z: number): void { this.ride.setRiderPos(x, z); }

  /** Current rider yaw in radians (z-south = 0, x-east = +π/2). */
  get riderYaw(): number { return this.ride.riderYaw; }

  /**
   * Reparent the player's holder into the city scene so the real hero appears
   * on the bike instead of the placeholder silhouette.
   * barScene must be the Engine's main bar scene so it can be removed from there.
   */
  attachHero(holder: THREE.Group, barScene: THREE.Scene): void {
    barScene.remove(holder);
    this._heroHolder = holder;
    this.ride.setHero(holder);
  }

  /**
   * Reparent the player's holder back to the bar scene.
   * Call this before dispose() so the holder survives the scene.clear().
   */
  detachHero(barScene: THREE.Scene): void {
    if (!this._heroHolder) return;
    this.ride.setHero(null);
    barScene.add(this._heroHolder);
    this._heroHolder = null;
  }

  /** True when the Escape key (or the exit button) was pressed. */
  handleKey(code: string): boolean {
    if (this.ride.view.intro) this.ride.skipIntro();
    if (code === 'Escape') { this._onExit?.(); return true; }
    return false;
  }

  onExit(cb: () => void): void { this._onExit = cb; }
  onState(cb: (s: RideState) => void): void { this._onState = cb; }
  onBoost(cb: (active: ActiveBoost[], taken: BoostKind | null) => void): void { this.ride.onBoost((active, taken) => { if (taken === 'turbo') { const n = active.find((b) => b.kind === 'turbo')?.level ?? 1; nitroStart(n); buzz(30 + 20 * n); } cb(active, taken); }); }
  onBoundary(cb: () => void): void { this._onBoundary = cb; }

  get rideState(): RideState {
    return {
      loading: this.ride.inflightTileCount > 0,
      failedTiles: this.ride.failedTiles,
      atBoundary: false,
    };
  }

  private gone = false;
  /** The player's figure: on the vehicle, out of sight in a car, or walking. */
  dress(p: Sim): void {
    const on = this.ride.saddle, kind = this.ride.mount && kindIn(this.ride.mount), v = Math.abs(this.ride.view.speed);
    p.ride(on, kind ? VEHICLES[kind] : undefined); p.pace = v;
    if (!kind && !p.busy) p.animator.pose = v > 2.4 ? 'run' : v > 0.25 ? 'walk' : 'idle';
  }
  /** Free all GPU resources. */
  dispose(): void {
    this.gone = true;
    this.air.stop();
    this.ride.dispose();
    this.sky?.geometry.dispose();
    this.scene.clear();
  }
}
