/**
 * Boosts on the streets. Ready: the thing in its colours, turning over a glowing ring in a beam of light, with its name. Taken: grey, still, no glow,
 * with the time until it is back. So the two differ in shape, motion and text, not in colour alone.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pack } from '../models/pack';
import { BOOSTS, type Boosts, type BoostKind } from '../game/cityBoosts';
import { cityMap, raid } from '../ui/tokens';

export const BOOST_COLOR: Record<BoostKind, string> = { turbo: cityMap.nitro, fly: cityMap.fly, giant: raid.hp, ghost: cityMap.ghost };
const HEIGHT = 1.35;

function paint(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g, n = f.getAttribute('position').count, a = new Float32Array(n * 3), c = new THREE.Color(hex);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  f.deleteAttribute('uv'); f.setAttribute('color', new THREE.BufferAttribute(a, 3)); return f;
}
/** A model of the pack, brought to a height and centred. */
function fitted(pack: Pack, key: string, height: number): THREE.BufferGeometry {
  const g = pack.asset(key); g.computeBoundingBox();
  const b = g.boundingBox!, k = height / (b.max.y - b.min.y);
  return g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2).scale(k, k, k);
}
function shape(kind: BoostKind, pack: Pack | null): THREE.BufferGeometry {
  if (kind === 'giant' && pack) return fitted(pack, 'bicycle', 1.25);
  if (kind === 'ghost' && pack) return fitted(pack, 'ghost', 1.2);
  // The pack has no gas bottle and no balloons: these two are drawn in the same flat facets.
  if (kind === 'fly') return mergeGeometries(
    ([[-0.32, 0.25, 0, '#c8372d'], [0.32, 0.3, 0.05, '#e2a93b'], [0, 0.62, -0.05, '#5b8fd8']] as const).flatMap(([x, y, z, c]) => [paint(new THREE.IcosahedronGeometry(0.31, 1).scale(1, 1.15, 1).translate(x, y, z), c), paint(new THREE.CylinderGeometry(0.012, 0.012, 1, 3).rotateZ(x * 0.75).translate(x * 0.5, y - 0.75, z), '#efebe4')]),
  );
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10).translate(0, -0.1, 0), '#1f5fd0'), paint(new THREE.CylinderGeometry(0.1, 0.24, 0.2, 10).translate(0, 0.42, 0), '#1f5fd0'), paint(new THREE.CylinderGeometry(0.245, 0.245, 0.16, 10).translate(0, -0.05, 0), '#faf8f5'),
    paint(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8).translate(0, 0.58, 0), '#b8bec4'), paint(new THREE.BoxGeometry(0.34, 0.06, 0.08).translate(0.08, 0.66, 0), '#b8bec4'),
  ]).rotateZ(-0.35);
}

const beamTexture = (): THREE.Texture | null => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1; c.height = 64; const x = c.getContext('2d'); if (!x) return null;
  const g = x.createLinearGradient(0, 64, 0, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 1, 64);
  return new THREE.CanvasTexture(c);
};
interface Shown { root: THREE.Group; body: THREE.Mesh; glow: THREE.Group; label: THREE.Sprite; draw: CanvasRenderingContext2D | null; text: string; kind: BoostKind }

export class CityBoostView {
  readonly root = new THREE.Group();
  /** The ring under the rider while something works. */
  private readonly aura: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly shown = new Map<string, Shown>();
  private readonly shapes = new Map<BoostKind, THREE.BufferGeometry>();
  private readonly lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12 });
  private readonly grey = new THREE.MeshLambertMaterial({ color: '#8d8d8d', transparent: true, opacity: 0.6 });
  private readonly ring = new THREE.RingGeometry(0.85, 1.15, 28).rotateX(-Math.PI / 2);
  private readonly beam = new THREE.CylinderGeometry(1, 1, 4, 20, 1, true).translate(0, 2, 0);
  private readonly fade = beamTexture();
  private readonly ringMat = new Map<BoostKind, THREE.MeshBasicMaterial>();
  private readonly beamMat = new Map<BoostKind, THREE.MeshBasicMaterial>();
  private time = 0;

  constructor(private readonly pack: Pack | null, private readonly reach: number, private readonly still: boolean) {
    for (const k of Object.keys(BOOSTS) as BoostKind[]) {
      this.ringMat.set(k, new THREE.MeshBasicMaterial({ color: BOOST_COLOR[k], transparent: true, opacity: 0.9, depthWrite: false }));
      this.beamMat.set(k, new THREE.MeshBasicMaterial({ color: BOOST_COLOR[k], transparent: true, opacity: 0.45, alphaMap: this.fade, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    }
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }));
    this.aura.visible = false; this.root.add(this.aura);
  }

  private make(kind: BoostKind): Shown {
    let g = this.shapes.get(kind);
    if (!g) this.shapes.set(kind, g = shape(kind, this.pack));
    const root = new THREE.Group(), body = new THREE.Mesh(g, this.lit), glow = new THREE.Group();
    glow.add(new THREE.Mesh(this.ring, this.ringMat.get(kind)!), new THREE.Mesh(this.beam, this.beamMat.get(kind)!)); glow.position.y = 0.05;
    let draw: CanvasRenderingContext2D | null = null;
    const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false });
    if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 256; c.height = 80; draw = c.getContext('2d'); m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace; }
    const label = new THREE.Sprite(m); label.scale.set(1.9, 0.6, 1); label.position.y = 2.75;
    root.add(body, glow, label); this.root.add(root);
    return { root, body, glow, label, draw, text: '', kind };
  }
  private write(s: Shown, text: string, ready: boolean): void {
    if (s.text === text || !s.draw) return;
    s.text = text;
    const x = s.draw; x.clearRect(0, 0, 256, 80);
    x.fillStyle = 'rgba(20, 16, 12, 0.78)'; x.beginPath(); x.roundRect(4, 8, 248, 64, 32); x.fill();
    if (ready) { x.strokeStyle = BOOST_COLOR[s.kind]; x.lineWidth = 5; x.stroke(); }
    x.fillStyle = ready ? '#ffffff' : '#c9c5bd'; x.font = "600 34px 'IBM Plex Sans', system-ui, sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 42);
    (s.label.material as THREE.SpriteMaterial).map!.needsUpdate = true;
  }
  private drop(id: string, s: Shown): void { this.root.remove(s.root); s.label.material.map?.dispose(); s.label.material.dispose(); this.shown.delete(id); }

  update(dt: number, boosts: Boosts, now: number, at: THREE.Vector3, size: number, lens: THREE.Vector3): void {
    this.time += dt;
    const seen = new Set<string>(), beat = this.still ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 3);
    for (const k of this.ringMat.keys()) { this.ringMat.get(k)!.opacity = 0.6 + 0.35 * beat; this.beamMat.get(k)!.opacity = 0.3 + 0.2 * beat; }
    for (const spot of boosts.spots()) {
      if (Math.hypot(spot.x - at.x, spot.z - at.z) > this.reach) continue;
      seen.add(spot.id);
      let s = this.shown.get(spot.id);
      if (!s) { s = this.make(spot.kind); s.root.position.set(spot.x, 0, spot.z); this.shown.set(spot.id, s); }
      const wait = boosts.wait(spot, now), ready = !wait, sec = Math.ceil(wait / 1000);
      // Right at the lens it would cover the picture.
      s.root.visible = Math.hypot(spot.x - lens.x, spot.z - lens.z) > 3.2 || lens.y > 6;
      s.glow.visible = ready; s.body.material = ready ? this.lit : this.grey;
      s.body.position.y = HEIGHT + (ready && !this.still ? Math.sin(this.time * 2 + spot.x) * 0.12 : 0);
      if (ready && !this.still) s.body.rotation.y += dt * 1.4;
      this.write(s, ready ? BOOSTS[spot.kind].name : `0:${String(sec).padStart(2, '0')}`, ready);
    }
    for (const [id, s] of this.shown) if (!seen.has(id)) this.drop(id, s);
    const on = boosts.active(now);
    this.aura.visible = on.length > 0;
    if (on.length) {
      const last = on.reduce((a, b) => (a.left < b.left ? a : b));
      this.aura.position.set(at.x, at.y + 0.06, at.z); this.aura.scale.setScalar(size * (1 + 0.08 * beat)); this.aura.material.color.set(BOOST_COLOR[last.kind]);
      // The last two seconds blink slowly (steady and faint with reduced motion), so the end does not come as a surprise.
      this.aura.material.opacity = last.left > 2000 ? 0.85 : this.still ? 0.4 : 0.25 + 0.6 * Math.abs(Math.cos((last.left / 1000) * Math.PI));
    }
  }
  dispose(): void {
    for (const [id, s] of this.shown) this.drop(id, s);
    for (const g of this.shapes.values()) g.dispose();
    for (const m of [...this.ringMat.values(), ...this.beamMat.values(), this.lit, this.grey, this.aura.material]) m.dispose();
    this.ring.dispose(); this.beam.dispose(); this.aura.geometry.dispose(); this.fade?.dispose(); this.root.clear();
  }
}
