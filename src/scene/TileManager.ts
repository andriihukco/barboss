/**
 * Streaming tile manager for city-ride.
 *
 * Testable: inject loader, builder, and clock.  No side-effectful module-level
 * state — every operation is on the instance.
 *
 * Loading window : Chebyshev distance ≤ LOAD_DIST (3×3).
 * Dispose beyond  : Chebyshev distance > DISPOSE_DIST (> 7×7).
 * Max concurrent  : MAX_CONCURRENT (3).
 * Auto-retry      : exponential back-off, at most MAX_RETRIES times.
 */
import type * as THREE from 'three';
import { type OsmTile, TILE_SIZE_M, withinRideRadius } from '../game/osmTile';

export type TileLoader  = (tz: number, tx: number) => Promise<OsmTile | null>;
export type TileBuilder = (tile: OsmTile) => THREE.Group;
export type TileClock   = () => number; // ms timestamp

export type TileStatus = 'pending' | 'loading' | 'ready' | 'failed' | 'empty';

export interface ManagedTile {
  tz: number;
  tx: number;
  status: TileStatus;
  group?: THREE.Group;
  retries: number;
  nextRetryAt: number; // ms
  aborted: boolean;
}

const LOAD_DIST    = 1; // Chebyshev — 3×3 primary window
const DISPOSE_DIST = 3; // Chebyshev — hysteresis zone
const MAX_CONCURRENT = 3;
const MAX_RETRIES    = 3;
const RETRY_BASE_MS  = 2_000; // 2 s → 4 s → 8 s

function tileKey(tz: number, tx: number): string { return `${tz}:${tx}`; }

export interface TileManagerState {
  loading: boolean;
  failedTiles: [number, number][];
}

export class TileManager {
  /** All tracked tiles.  Exposed for testing; treat as read-only externally. */
  readonly tiles = new Map<string, ManagedTile>();
  /** Keys currently awaiting an HTTP response. */
  private inflight = new Set<string>();

  constructor(
    private readonly loader:  TileLoader,
    private readonly builder: TileBuilder,
    private readonly clock:   TileClock,
    /** Called when a new group is ready to be positioned and added to the scene. */
    private readonly onAdd:    (group: THREE.Group, tz: number, tx: number) => void,
    /** Called when a group must be removed and its geometry disposed. */
    private readonly onRemove: (group: THREE.Group, tz: number, tx: number) => void,
    /** Called after every state transition; throttle yourself if needed. */
    private readonly onState:  (s: TileManagerState) => void,
  ) {}

  /**
   * Drive the manager from the render loop.
   * rtz / rtx = tile coordinates of the rider's current position; `ahead` is the tile they will be in soon, whose surroundings load first.
   */
  update(rtz: number, rtx: number, ahead: readonly [number, number] = [rtz, rtx]): void {
    const now = this.clock();

    // 1. Dispose tiles that have drifted beyond the hysteresis zone.
    for (const [k, t] of this.tiles) {
      const d = Math.max(Math.abs(t.tz - rtz), Math.abs(t.tx - rtx));
      if (d > DISPOSE_DIST) {
        t.aborted = true;
        this.inflight.delete(k);
        if (t.group) { this.onRemove(t.group, t.tz, t.tx); t.group = undefined; }
        this.tiles.delete(k);
      }
    }

    // 2. Register tiles in the primary load window, round the rider and round the place they are heading for.
    this.towards = ahead;
    for (const [cz, cx] of ahead[0] === rtz && ahead[1] === rtx ? [[rtz, rtx]] : [[rtz, rtx], ahead]) for (let dz = -LOAD_DIST; dz <= LOAD_DIST; dz++) {
      for (let dx = -LOAD_DIST; dx <= LOAD_DIST; dx++) {
        const tz = cz + dz, tx = cx + dx;
        const k  = tileKey(tz, tx);
        if (this.tiles.has(k)) continue;
        if (!withinRideRadius(tz, tx)) continue;
        this.tiles.set(k, { tz, tx, status: 'pending', retries: 0, nextRetryAt: 0, aborted: false });
      }
    }

    // 3. Re-queue failed tiles whose back-off period has elapsed.
    for (const [, t] of this.tiles) {
      if (t.status === 'failed' && t.retries < MAX_RETRIES && now >= t.nextRetryAt) {
        t.status = 'pending';
      }
    }

    // 4. Drain pending tiles up to the concurrency cap.
    this.drainPending();

    this.emitState();
  }

  /** Manually retry a specific failed tile, resetting its retry counter. */
  retry(tz: number, tx: number): void {
    const k = tileKey(tz, tx);
    const t = this.tiles.get(k);
    if (!t || this.inflight.has(k)) return;
    t.retries = 0;
    t.nextRetryAt = 0;
    t.status = 'pending';
    this.drainPending();
  }

  get failedTiles(): [number, number][] {
    const out: [number, number][] = [];
    for (const t of this.tiles.values()) if (t.status === 'failed') out.push([t.tz, t.tx]);
    return out;
  }
  get loadedCount(): number {
    let n = 0; for (const t of this.tiles.values()) if (t.status === 'ready') n++; return n;
  }
  get inflightCount(): number { return this.inflight.size; }

  dispose(): void {
    for (const [k, t] of this.tiles) {
      t.aborted = true;
      this.inflight.delete(k);
      if (t.group) { this.onRemove(t.group, t.tz, t.tx); t.group = undefined; }
    }
    this.tiles.clear();
  }

  // ---- private ---------------------------------------------------------------

  private towards: readonly [number, number] = [0, 0];
  /** The nearest to where the rider is heading first. */
  private drainPending(): void {
    while (this.inflight.size < MAX_CONCURRENT) {
      let best: [string, ManagedTile] | null = null, near = Infinity;
      for (const [k, t] of this.tiles) if (t.status === 'pending') { const d = Math.hypot(t.tz - this.towards[0], t.tx - this.towards[1]); if (d < near) { near = d; best = [k, t]; } }
      if (!best) break;
      this.startLoad(...best);
    }
  }
  /** Whether what stands in this tile is known: it is there, is empty, or lies outside the city. */
  known(tz: number, tx: number): boolean { const s = this.tiles.get(tileKey(tz, tx))?.status; return s === 'ready' || s === 'empty' || !withinRideRadius(tz, tx); }

  private startLoad(k: string, t: ManagedTile): void {
    t.status = 'loading';
    this.inflight.add(k);

    this.loader(t.tz, t.tx).then(tile => {
      if (!this.tiles.has(k) || t.aborted) { this.inflight.delete(k); return; }
      this.inflight.delete(k);
      if (tile === null) {
        t.status = 'empty';
      } else {
        t.status = 'ready';
        t.group  = this.builder(tile);
        this.onAdd(t.group, t.tz, t.tx);
      }
      this.emitState();
      this.drainPending();
    }).catch(() => {
      if (!this.tiles.has(k) || t.aborted) { this.inflight.delete(k); return; }
      this.inflight.delete(k);
      t.retries++;
      t.status      = 'failed';
      t.nextRetryAt = this.clock() + RETRY_BASE_MS * Math.pow(2, t.retries - 1);
      this.emitState();
      this.drainPending();
    });
  }

  private emitState(): void {
    this.onState({ loading: this.inflight.size > 0, failedTiles: this.failedTiles });
  }
}

/** World-space tile-to-metre coordinate helpers (re-export so callers can share). */
export { TILE_SIZE_M, withinRideRadius };
