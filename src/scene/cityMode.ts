/**
 * CityMode — thin wrapper around CityRide that the Engine drives.
 *
 * Has its own THREE.Scene and PerspectiveCamera.  The Engine reuses its
 * own WebGLRenderer — this module never creates one.
 */
import * as THREE from 'three';
import { CityRide, type RideInput, type RideState } from './CityRide';
import { THEME } from '../game/theme';

export type { RideInput, RideState };

export class CityMode {
  private readonly scene: THREE.Scene;
  private readonly cam: THREE.PerspectiveCamera;
  private readonly ride: CityRide;

  private _onExit?: () => void;
  private _onState?: (s: RideState) => void;
  private _onBoundary?: () => void;

  constructor(aspect: number) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#b8d4e8');
    this.scene.fog = new THREE.Fog('#b8d4e8', 80, 220);

    this.cam = new THREE.PerspectiveCamera(70, aspect, 0.1, 500);

    this.ride = new CityRide({ winter: THEME.christmas });
    this.scene.add(this.ride.root);

    this.ride.onState((s) => this._onState?.(s));
    this.ride.onBoundary(() => this._onBoundary?.());
  }

  /** Advance city physics and camera by `dt` seconds. */
  update(dt: number, input: RideInput): void {
    this.ride.update(dt, input);
    this.ride.updateCamera(this.cam, dt);
  }

  /** Draw the city using the Engine's shared renderer (never creates its own).
   *  Disables tone mapping for the duration: the city uses vertex colours with
   *  Lambert shading and does not need HDR compression. */
  render(renderer: THREE.WebGLRenderer): void {
    const savedToneMapping = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.render(this.scene, this.cam);
    renderer.toneMapping = savedToneMapping;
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

  /** True when the Escape key (or the exit button) was pressed. */
  handleKey(code: string): boolean {
    if (code === 'Escape') { this._onExit?.(); return true; }
    return false;
  }

  onExit(cb: () => void): void { this._onExit = cb; }
  onState(cb: (s: RideState) => void): void { this._onState = cb; }
  onBoundary(cb: () => void): void { this._onBoundary = cb; }

  get rideState(): RideState {
    return {
      loading: this.ride.inflightTileCount > 0,
      failedTiles: this.ride.failedTiles,
      atBoundary: false,
    };
  }

  /** Free all GPU resources. */
  dispose(): void {
    this.ride.dispose();
    this.scene.clear();
  }
}
