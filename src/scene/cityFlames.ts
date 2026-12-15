/**
 * Fire behind the wheels: long blue jets with a trail for the nitro, short amber ones for the speed-up button. Both at once burn together, and a giant has giant ones.
 * With reduced motion the jets stand still and there is no trail.
 */
import * as THREE from 'three';

const TRAIL = 30, LIFE = 0.45;
/** A jet that points backwards (-z), open at the nozzle. */
const jet = (r: number): THREE.BufferGeometry => new THREE.ConeGeometry(r, 1, 9, 3, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
const glow = (color: string, opacity: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
interface Bit { x: number; y: number; z: number; age: number; size: number }

export class CityFlames {
  readonly root = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly outer = jet(0.17); private readonly inner = jet(0.085);
  private readonly blue = glow('#0b5cff', 0.85); private readonly core = glow('#6fcaff', 0.9); private readonly amber = glow('#ff9a2e', 0.7); private readonly warm = glow('#fff0c2', 0.9);
  private readonly jets: { group: THREE.Group; nitro: boolean }[] = [];
  private readonly light: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly trail: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly bits: Bit[] = [];
  private time = 0; private drop = 0; private nitro = 0; private dash = 0; private power = 1;
  private readonly m = new THREE.Matrix4();

  constructor(private readonly still: boolean) {
    for (const nitro of [true, false]) for (const side of [-1, 1]) {
      const g = new THREE.Group(); g.add(new THREE.Mesh(this.outer, nitro ? this.blue : this.amber), new THREE.Mesh(this.inner, nitro ? this.core : this.warm));
      g.children[1].scale.setScalar(0.8); g.position.set(side * (nitro ? 0.16 : 0.07), nitro ? 0.42 : 0.28, 0); this.tail.add(g); this.jets.push({ group: g, nitro });
    }
    this.light = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20).rotateX(-Math.PI / 2), glow('#ffffff', 0.3)); this.light.position.set(0, 0.07, -0.6);
    // Blue in the middle, nothing at the rim: light on the road, not a plate.
    const n = this.light.geometry.getAttribute('position').count, tint = new Float32Array(n * 3); tint.set([0.1, 0.45, 1]); this.light.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3)); this.light.material.vertexColors = true; this.tail.add(this.light);
    this.trail = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), glow('#1c74ff', 0.55), TRAIL); this.trail.frustumCulled = false; this.trail.count = 0;
    this.tail.visible = this.trail.visible = false; this.root.add(this.tail, this.trail);
  }

  /** `back` is how far behind the rider the vehicle ends. */
  update(dt: number, at: THREE.Vector3, yaw: number, size: number, back: number, /** Bottles of nitro, 0 … 3: each makes the fire longer. */ bottles: number, dash: boolean): void {
    const nitro = bottles > 0; if (nitro) this.power += (1 + (bottles - 1) * 0.45 - this.power) * (this.still ? 1 : 1 - Math.exp(-dt / 0.15));
    this.time += dt;
    const ease = this.still ? 1 : 1 - Math.exp(-dt / 0.08);
    this.nitro += ((nitro ? 1 : 0) - this.nitro) * ease; this.dash += ((dash ? 1 : 0) - this.dash) * ease;
    this.tail.visible = this.nitro > 0.02 || this.dash > 0.02;
    if (this.tail.visible) {
      this.tail.position.set(at.x - Math.sin(yaw) * back * size, at.y, at.z - Math.cos(yaw) * back * size); this.tail.rotation.y = yaw; this.tail.scale.setScalar(size);
      this.jets.forEach(({ group, nitro: big }, i) => {
        const on = big ? this.nitro : this.dash, beat = this.still ? 1 : 0.85 + 0.15 * Math.sin(this.time * 47 + i * 2.1) + 0.12 * Math.sin(this.time * 83 + i);
        group.visible = on > 0.02; group.scale.set(on * (big ? 0.7 + 0.3 * this.power : 1), on * (big ? 0.7 + 0.3 * this.power : 1), on * beat * (big ? 2.6 * this.power : 0.8));
      });
      this.light.material.opacity = 0.9 * this.nitro; this.light.visible = this.nitro > 0.02;
    }
    this.drop -= dt;
    if (nitro && !this.still && this.drop <= 0) { this.drop = LIFE / TRAIL; if (this.bits.length >= TRAIL) this.bits.shift(); this.bits.push({ x: this.tail.position.x + (Math.random() - 0.5) * 0.5 * size, y: at.y + (0.3 + Math.random() * 0.4) * size, z: this.tail.position.z + (Math.random() - 0.5) * 0.5 * size, age: 0, size }); }
    for (const b of this.bits) b.age += dt;
    while (this.bits.length && this.bits[0].age > LIFE) this.bits.shift();
    this.trail.count = this.bits.length; this.trail.visible = this.bits.length > 0;
    this.bits.forEach((b, i) => { const k = (1 - b.age / LIFE) * b.size; this.trail.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(b.x, b.y + b.age * 0.5, b.z)); });
    if (this.bits.length) this.trail.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    this.trail.geometry.dispose(); this.trail.material.dispose(); this.trail.dispose(); this.light.geometry.dispose(); this.light.material.dispose();
    for (const x of [this.outer, this.inner, this.blue, this.core, this.amber, this.warm]) x.dispose(); this.root.clear();
  }
}
