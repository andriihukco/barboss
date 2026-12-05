import * as THREE from 'three';
import { isBlack } from '../game/piano';

/** A real keyboard is 52 white keys wide, about 1.2 m. */
const WIDTH = 1.2, WHITE = WIDTH / 52;
const TUNE = { z: 0.58, y: 0.78 };
/** How many white keys lie below this note, counting from the lowest A of a piano. */
const whitesBelow = (m: number): number => { let n = 0; for (let k = 21; k < m; k++) if (!isBlack(k)) n++; return n; };
/** Sideways place of a key in metres, to the pianist's right of the middle of the keyboard. */
export const across = (m: number): number => (whitesBelow(m) + (isBlack(m) ? 0 : 0.5) - 26) * WHITE;

type Side = 'Left' | 'Right';
const gold = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
const beam = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.25, depthWrite: false, depthTest: false });
const touch = new THREE.MeshBasicMaterial({ color: '#fff4cf', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false });

/**
 * What the player sees on the real piano while playing: the same lights as on the screen board (the note to play glows, a key that went down flashes),
 * and the two points where the hands go. It is drawn over the keys of the piano model, so it needs no change to the model.
 */
export class PianoKeys {
  readonly group = new THREE.Group();
  /** Where each hand is now, in the world. */
  readonly hand: Record<Side, THREE.Vector3> = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };
  active = false;
  private goal: Record<Side, { x: number; dip: number }> = { Left: { x: -0.22, dip: 0 }, Right: { x: 0.22, dip: 0 } };
  private now: Record<Side, { x: number; dip: number }> = { Left: { x: -0.22, dip: 0 }, Right: { x: 0.22, dip: 0 } };
  private guide = new THREE.Group();
  private flashes = new Map<number, THREE.Mesh>();
  private fade = new Map<number, number>();
  private at = new THREE.Vector3();

  constructor() {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.2), gold), column = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 0.1), beam);
    column.position.set(0, 0.26, -0.04); strip.renderOrder = column.renderOrder = 10; this.guide.add(strip, column); this.guide.visible = false; this.group.add(this.guide); this.group.visible = false;
  }
  /** The keyboard is in front of a player who stands at `spot` and looks along `yaw`. */
  place(spot: { x: number; z: number }, yaw: number, y = 0): void { this.group.position.set(spot.x, y, spot.z); this.group.rotation.y = yaw; this.active = true; this.group.visible = true; this.group.updateMatrixWorld(true); }
  clear(): void { this.active = false; this.group.visible = false; this.guide.visible = false; for (const [m, f] of this.flashes) { f.visible = false; this.fade.delete(m); } }
  private local(m: number, lift = 0): THREE.Vector3 { return this.at.set(-across(m), TUNE.y + lift + (isBlack(m) ? 0.012 : 0), TUNE.z + (isBlack(m) ? 0.05 : 0)); }
  /** The note to play next glows on the piano; `null` puts the light out. */
  light(m: number | null): void {
    this.guide.visible = m !== null;
    if (m === null) return;
    const p = this.local(m), black = isBlack(m);
    this.guide.position.copy(p); this.guide.scale.set(black ? WHITE * 0.8 : WHITE * 1.2, 1, black ? 0.8 : 1); this.guide.position.z += black ? 0 : 0.015;
  }
  /** A key went down (the hand moves to it and the key flashes) or came up. */
  press(m: number, on: boolean): void {
    if (!on) return;
    const side: Side = Math.abs(this.now.Left.x - across(m)) + (m < 60 ? 0 : 0.12) <= Math.abs(this.now.Right.x - across(m)) + (m < 60 ? 0.12 : 0) ? 'Left' : 'Right';
    this.goal[side].x = across(m); this.goal[side].dip = 1;
    let f = this.flashes.get(m);
    if (!f) { f = new THREE.Mesh(new THREE.BoxGeometry(1, 0.01, 0.2), touch); f.renderOrder = 10; this.flashes.set(m, f); this.group.add(f); }
    const p = this.local(m, 0.008), black = isBlack(m);
    f.position.copy(p); f.scale.set(black ? WHITE * 0.55 : WHITE * 0.92, 1, black ? 0.5 : 1); f.visible = true; this.fade.set(m, 1);
  }
  update(dt: number): void {
    if (!this.active) return;
    this.group.updateMatrixWorld(true);
    const k = 1 - Math.exp(-dt * 14);
    for (const s of ['Left', 'Right'] as const) {
      const n = this.now[s], g = this.goal[s];
      n.x += (g.x - n.x) * k; n.dip += (g.dip - n.dip) * (1 - Math.exp(-dt * 20)); g.dip = Math.max(0, g.dip - dt * 7);
      this.hand[s].set(-n.x, TUNE.y + 0.05 - n.dip * 0.035, TUNE.z - 0.04); this.group.localToWorld(this.hand[s]);
    }
    for (const [m, v] of this.fade) { const f = this.flashes.get(m)!, nv = v - dt * 3; if (nv <= 0) { f.visible = false; this.fade.delete(m); } else { this.fade.set(m, nv); } }
  }
}
