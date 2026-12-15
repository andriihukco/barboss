/** The coins in the streets: turning gold discs in one draw call, and a taken one that jumps up and shrinks. With reduced motion they stand still and a taken one is just gone. */
import * as THREE from 'three';
import type { Coin, Coins } from '../game/cityCoins';
import { color } from '../ui/tokens';

const MOST = 420, POP = 0.3;

export class CityCoinsView {
  readonly root: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private shown: Coin[] = [];
  private readonly pops: { x: number; y: number; z: number; age: number }[] = [];
  private time = 0; private look = 0;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3(); private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(private readonly reach: number, private readonly still: boolean) {
    // Eight sides and a thick rim: the flat facets of the game, and still a coin from the side.
    this.root = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.13, 12).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: color.gold, emissive: '#c77d10', emissiveIntensity: 0.65, flatShading: true }), MOST);
    this.root.frustumCulled = false; this.root.count = 0;
  }
  pop(c: Coin): void { this.shown = this.shown.filter((o) => o !== c); if (!this.still) this.pops.push({ x: c.x, y: c.y, z: c.z, age: 0 }); }
  update(dt: number, coins: Coins, x: number, z: number, now: number): void {
    this.time += dt; this.look -= dt;
    if (this.look <= 0) { this.look = 0.2; this.shown = coins.near(x, z, this.reach, now); if (this.shown.length > MOST - 20) this.shown = this.shown.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, MOST - 20); }
    let n = 0;
    const put = (px: number, py: number, pz: number, turn: number, size: number) => { if (n < MOST) this.root.setMatrixAt(n++, this.m.compose(this.v.set(px, py, pz), this.q.setFromAxisAngle(this.up, turn), this.s.setScalar(size))); };
    for (const c of this.shown) put(c.x, c.y, c.z, this.still ? 0 : this.time * 3 + (c.x + c.z) * 0.15, 1);
    for (const p of this.pops) { p.age += dt; const k = p.age / POP; if (k < 1) put(p.x, p.y + k * 1.6, p.z, this.time * 18, 1.2 * (1 - k)); }
    while (this.pops.length && this.pops[0].age >= POP) this.pops.shift();
    this.root.count = n; this.root.visible = n > 0; this.root.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.root.geometry.dispose(); this.root.material.dispose(); this.root.dispose(); }
}
