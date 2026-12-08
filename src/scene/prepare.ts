import * as THREE from 'three';
import type { Beverage, Kind } from '../game/content';
import { COUNTER, KEEPER } from '../game/layout';
import type { NavGrid } from '../game/logic';
import { clack, knock } from '../ui/sound';
import { GLASS_SCALE, glassMesh, setLevel } from './glass';
import type { Sim } from './Sim';

/** The barman makes an order where it can be seen: he walks to what it comes from and the glass fills on the counter. Loaded after the first screen. */
type Tool = 'shaker' | 'machine' | 'fountain' | 'tap' | 'bottle';
/** Where each kind is made on the first counter (see the things standing on it in game/layout). */
export const STATION: Record<Kind, { x: number; tool: Tool }> = {
  cocktail: { x: -0.35, tool: 'shaker' }, coffee: { x: 1.95, tool: 'machine' }, tea: { x: 1.95, tool: 'machine' }, soft: { x: -2.1, tool: 'fountain' },
  beer: { x: 0.3, tool: 'tap' }, wine: { x: 0.95, tool: 'bottle' }, spirit: { x: 0.95, tool: 'bottle' },
};
/** The counter's edge on the barman's side, where the glass stands while it fills. */
const EDGE = -3.24, SPOUT = COUNTER + 0.3, POUR = 2.2, MIX = 1.2, WALK_AT_MOST = 2.5;
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const mats = new Map<string, THREE.Material>();
const mat = (color: string): THREE.Material => {
  let m = mats.get(color);
  if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })));
  return m;
};
const part = (g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0): THREE.Mesh => { const m = new THREE.Mesh(g, mat(color)); m.position.set(x, y, z); return m; };
const tube = (top: number, bottom: number, h: number, color: string, y = 0) => part(new THREE.CylinderGeometry(top, bottom, h, 8), color, 0, y);

/** A bottle standing on its foot, its mouth 0.3 m up. */
const bottle = (color: string): THREE.Group => new THREE.Group().add(tube(0.04, 0.04, 0.18, color, 0.09), tube(0.014, 0.04, 0.05, color, 0.205), tube(0.014, 0.014, 0.07, color, 0.265), tube(0.017, 0.017, 0.02, '#d9c37a', 0.305), tube(0.041, 0.041, 0.07, '#efe6cf', 0.08));
const shaker = (): THREE.Group => new THREE.Group().add(tube(0.045, 0.036, 0.15, '#cfd6dc', 0.075), tube(0.03, 0.045, 0.05, '#aeb8c0', 0.175), tube(0.018, 0.018, 0.03, '#cfd6dc', 0.215));

/** The beer tap on the first counter's barrel: a chrome post, a spout over the glass and a wooden handle. It stays there. */
export function beerTap(): THREE.Group {
  const g = new THREE.Group(), x = STATION.beer.x;
  g.add(part(new THREE.CylinderGeometry(0.022, 0.028, 0.36, 8), '#cfd6dc', x, COUNTER + 0.18, EDGE + 0.16));
  g.add(part(new THREE.BoxGeometry(0.03, 0.03, 0.18), '#cfd6dc', x, SPOUT + 0.03, EDGE + 0.08));
  g.add(part(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 6), '#aeb8c0', x, SPOUT, EDGE));
  g.add(part(new THREE.BoxGeometry(0.026, 0.12, 0.026), '#7a4a1f', x, COUNTER + 0.43, EDGE + 0.16));
  return g;
}

export class Preparing {
  private glass: THREE.Group;
  private stream: THREE.Mesh;
  private tool: THREE.Group | null = null;
  private props = new THREE.Group();
  /** Seconds walking there, then seconds at work. */
  private walked = 0; private t = 0;
  private x: number; private edge: number; private kind: Tool;
  private over = false;

  /** `own` is the first counter with its machines; elsewhere everything is poured from a bottle on the spot. */
  constructor(scene: THREE.Scene, private who: Sim, private nav: NavGrid, drink: Beverage, private own: boolean, private done: () => void) {
    const s = STATION[drink.kind];
    this.kind = own ? s.tool : drink.kind === 'cocktail' ? 'shaker' : 'bottle';
    this.x = own ? s.x : who.pos.x; this.edge = own ? EDGE : who.pos.z + 0.56;
    this.glass = glassMesh(drink); this.glass.scale.setScalar(GLASS_SCALE * 1.15); this.glass.position.set(this.x, COUNTER, this.edge); setLevel(this.glass, 0);
    this.stream = part(new THREE.CylinderGeometry(0.007, 0.007, 1, 5), drink.color, this.x, 0, this.edge); this.stream.visible = false;
    if (this.kind === 'bottle') this.tool = bottle(drink.color);
    if (this.kind === 'shaker') this.tool = shaker();
    if (this.tool) { this.tool.position.set(this.x - 0.26, COUNTER, this.edge); this.props.add(this.tool); }
    this.props.add(this.glass, this.stream); scene.add(this.props);
    if (own) who.walk(nav, { x: this.x, z: KEEPER.z }); else who.stop();
  }

  /** Called every frame; true when the glass has been handed over. */
  update(dt: number): boolean {
    if (this.over) return true;
    const who = this.who;
    if (who.moving && (this.walked += dt) < WALK_AT_MOST) return false;
    const first = this.t === 0, mixing = this.kind === 'shaker' ? MIX : 0;
    if (first) {
      who.stop(); who.yaw = 0;
      if (mixing) who.act('mix', mixing); else { who.reach(new THREE.Vector3(this.x, SPOUT + 0.05, this.edge), POUR); clack(0.25, 700); }
    }
    const before = this.t; this.t += dt;
    if (mixing && this.t < mixing) {
      // The shaker is in front of the chest, going up and down.
      this.tool!.position.set(this.x, 1.18 + (calm() ? 0 : Math.sin(this.t * 22) * 0.05), who.pos.z + 0.3);
      return false;
    }
    if (mixing && before < mixing) { who.reach(new THREE.Vector3(this.x - 0.1, SPOUT + 0.08, this.edge), POUR); clack(0.25, 700); }
    const k = Math.min(1, (this.t - mixing) / (POUR * 0.85));
    setLevel(this.glass, k);
    // A bottle or the shaker tips over the glass: its mouth comes to the spout.
    if (this.tool) { this.tool.position.set(this.x - 0.25, SPOUT - 0.04, this.edge); this.tool.rotation.z = -1.9; }
    const from = this.tool ? SPOUT + 0.06 : SPOUT, h = from - COUNTER - 0.02;
    this.stream.visible = k < 1; this.stream.scale.y = h; this.stream.position.y = COUNTER + 0.02 + h / 2;
    if (this.t - mixing < POUR) return false;
    this.finish(true);
    return true;
  }

  /** Hands the glass over now; `home` also sends the first barman back to his spot. */
  finish(home: boolean): void {
    if (this.over) return;
    this.over = true;
    this.props.removeFromParent(); this.stream.geometry.dispose();
    this.tool?.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    if (home && this.own) { const who = this.who; who.walk(this.nav, KEEPER, () => { who.place(KEEPER, 0); }); }
    knock();
    this.done();
  }
}
