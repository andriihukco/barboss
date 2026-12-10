import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pack } from '../models/pack';
import { tier } from './quality';

/** Everything that never moves becomes one mesh per section: colours live in the corners, so one material is enough. */
export const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
/** The same for the street: the sky dims it, the lamps inside do not. */
export const streetMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
/** The high tier lifts shiny parts (chrome, brass, varnished tops) out of the merged mesh into real materials that catch the room's light. */
export const metalMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.34 });
export const varnishMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.42 });
/** Follow the day's tint of `solidMaterial`, so the shiny parts darken and warm with the rest. */
export const tintShine = (): void => { metalMaterial.color.copy(solidMaterial.color); varnishMaterial.color.copy(solidMaterial.color); };
const METAL = /^(metal|chrome|steel|brass|iron|pewter|gilt|tap)/, VARNISH = /^topMid$/;
/** Windows of the houses: they light up at night. */
export const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
const tmp = new THREE.Color();

/** The side of a patch of ground that is merged into one mesh, in metres. The first patch is centred on the bar, so the bar itself is not cut in pieces. */
const CELL = 24;
export class Builder {
  private parts: THREE.BufferGeometry[] = [];
  private glows: THREE.BufferGeometry[] = [];
  private metals: THREE.BufferGeometry[] = [];
  private varnish: THREE.BufferGeometry[] = [];
  constructor(private pack: Pack, private mat: THREE.Material = solidMaterial) {}

  add(g: THREE.BufferGeometry, color: string, glow = false): void {
    const n = g.getAttribute('position').count, c = new Float32Array(n * 3);
    tmp.set(color);
    for (let i = 0; i < n; i++) tmp.toArray(c, i * 3);
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (!g.index) g.setIndex([...Array(n).keys()]);
    (glow ? this.glows : this.parts).push(g);
  }
  box(color: string, w: number, h: number, d: number, x: number, y: number, z: number, glow = false): void { this.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, glow); }
  /** A box turned about the vertical axis by `yaw`. */
  plank(color: string, w: number, h: number, d: number, x: number, y: number, z: number, yaw: number, glow = false): void { this.add(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), color, glow); }
  cyl(color: string, r1: number, r2: number, h: number, x: number, y: number, z: number, n = 10): void { this.add(new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z), color); }
  rod(color: string, a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r: number): void {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const c = p.add(q).multiplyScalar(0.5);
    this.add(g.translate(c.x, c.y, c.z), color);
  }
  /** `upside` hangs it from a ceiling at `y` (Задзеркалля's flipped rooms). */
  model(key: string, x: number, y: number, z: number, yaw = 0, tint: Record<string, string> = {}, litWindows = false, upside = false): void {
    const g = this.pack.asset(key, tint), m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    if (upside) m.multiply(new THREE.Matrix4().makeRotationX(Math.PI));
    if (litWindows) this.glows.push(...this.windows(key, g).map((w) => w.applyMatrix4(m)));
    if (this.mat === solidMaterial && tier() === 'high') { this.metals.push(...this.peel(key, g, METAL).map((w) => w.applyMatrix4(m))); this.varnish.push(...this.peel(key, g, VARNISH).map((w) => w.applyMatrix4(m))); }
    this.parts.push(g.applyMatrix4(m));
  }
  /** Moves window triangles of a house into the glowing mesh, some lit and some dark. */
  private windows(key: string, g: THREE.BufferGeometry): THREE.BufferGeometry[] {
    const slot = this.pack.slotOf(key), idx = g.index!.array as Uint32Array, pos = g.getAttribute('position'), keep: number[] = [], win: number[] = [];
    for (let i = 0; i < idx.length; i += 3) (/^glass/.test(slot(idx[i])) ? win : keep).push(idx[i], idx[i + 1], idx[i + 2]);
    if (!win.length) return [];
    const w = g.clone(), c = new Float32Array(pos.count * 3);
    for (let i = 0; i < win.length; i += 3) {
      const cx = (pos.getX(win[i]) + pos.getX(win[i + 1]) + pos.getX(win[i + 2])) / 3, cy = pos.getY(win[i]), k = Math.abs(Math.sin(Math.floor(cx / 1.2) * 12.9 + Math.floor(cy / 3.1) * 78.2 + key.length) * 43758) % 1;
      tmp.set(k < 0.4 ? '#ffcf85' : '#33445a');
      for (let q = 0; q < 3; q++) tmp.toArray(c, win[i + q] * 3);
    }
    w.setAttribute('color', new THREE.BufferAttribute(c, 3)); w.setIndex(win); g.setIndex(keep);
    return [w];
  }
  /** Moves the triangles of a model whose colour slot matches `test` into a geometry of their own. */
  private peel(key: string, g: THREE.BufferGeometry, test: RegExp): THREE.BufferGeometry[] {
    const slot = this.pack.slotOf(key), idx = g.index!.array as Uint32Array, keep: number[] = [], take: number[] = [];
    for (let i = 0; i < idx.length; i += 3) (test.test(slot(idx[i])) ? take : keep).push(idx[i], idx[i + 1], idx[i + 2]);
    if (!take.length) return [];
    const w = g.clone(); w.setIndex(take); g.setIndex(keep);
    return [w];
  }
  build(root: THREE.Object3D, shadow = true): void {
    const make = (list: THREE.BufferGeometry[], mat: THREE.Material, s: boolean) => {
      if (!list.length) return;
      // One mesh per patch of ground, not one for the whole street: what is out of sight is skipped, in the picture and in the shadow pass.
      const cells = new Map<string, THREE.BufferGeometry[]>(), tmpBox = new THREE.Box3(), mid = new THREE.Vector3();
      for (const g of list) { g.computeBoundingBox(); tmpBox.copy(g.boundingBox!).getCenter(mid); const k = `${Math.floor(mid.x / CELL + 0.5)},${Math.floor(mid.z / CELL + 0.5)}`; const c = cells.get(k); if (c) c.push(g); else cells.set(k, [g]); }
      for (const part of cells.values()) {
        const m = new THREE.Mesh(mergeGeometries(part), mat);
        m.castShadow = s; m.receiveShadow = s; m.matrixAutoUpdate = false; m.userData.keepMaterial = mat !== this.mat; root.add(m);
      }
    };
    make(this.parts, this.mat, shadow); make(this.glows, glowMaterial, false);
    make(this.metals, metalMaterial, shadow); make(this.varnish, varnishMaterial, shadow);
    this.parts = []; this.glows = []; this.metals = []; this.varnish = [];
  }
}
