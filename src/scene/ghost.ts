import * as THREE from 'three';

const FADE = 0.1;

/**
 * While the player dresses the hero, anything between the lens and the figure (guests, furniture, walls)
 * is drawn almost see-through, so the figure is never hidden behind it. Each mesh swaps to a faded copy of
 * its material and gets the original back as soon as it is out of the way.
 */
export class Ghost {
  private ray = new THREE.Raycaster();
  private faded = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private copies = new Map<THREE.Material, THREE.Material>();
  private wait = 0;
  private list: THREE.Mesh[] = []; private listIn = 0;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();

  /** `hero` is the figure being dressed: it is never faded. Raycasting is spread out to about ten times a second. */
  update(dt: number, on: boolean, camera: THREE.Camera, scene: THREE.Object3D, hero: THREE.Object3D, base: THREE.Vector3): void {
    if (!on) return this.clear();
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.12;
    // The big merged meshes (street, rooms) hold tens of thousands of triangles and are never faded, so they are left out of the ray test, not just of the result. The list is rebuilt about once a second.
    if ((this.listIn -= 0.12) <= 0) { this.listIn = 1; this.list = this.candidates(scene, hero); }
    this.ray.camera = camera as THREE.PerspectiveCamera;
    camera.getWorldPosition(this.from);
    const hit = new Set<THREE.Mesh>();
    for (const y of [0.15, 0.9, 1.7]) {
      this.to.set(base.x, base.y + y, base.z);
      const len = this.from.distanceTo(this.to) - 0.05;
      if (len <= 0) continue;
      this.ray.set(this.from, this.to.clone().sub(this.from).normalize()); this.ray.far = len;
      for (const h of this.ray.intersectObjects(this.list, false)) { const o = h.object as THREE.Mesh; if (o.visible) hit.add(o); }
    }
    for (const [mesh, original] of this.faded) if (!hit.has(mesh)) { mesh.material = original; this.faded.delete(mesh); }
    for (const mesh of hit) if (!this.faded.has(mesh)) { this.faded.set(mesh, mesh.material); mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => this.ghost(m)) : this.ghost(mesh.material); }
  }

  private candidates(scene: THREE.Object3D, hero: THREE.Object3D): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(o as unknown as THREE.Sprite).isSprite && !(o as unknown as THREE.Points).isPoints && !this.inside(o, hero) && !this.merged(m)) out.push(m); });
    return out;
  }

  /** Puts every faded mesh back, e.g. when the dressing room closes. */
  clear(): void {
    for (const [mesh, original] of this.faded) mesh.material = original;
    this.faded.clear(); this.wait = 0; this.listIn = 0; this.list = [];
  }

  /** A merged mesh (the whole street, a whole room) cannot be faded in part: fading it would turn the ground see-through too. */
  private merged(o: THREE.Mesh): boolean {
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    return (g.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 6;
  }
  private inside(o: THREE.Object3D, root: THREE.Object3D): boolean { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true; return false; }
  private ghost(m: THREE.Material): THREE.Material {
    let g = this.copies.get(m);
    if (!g) { g = m.clone(); g.transparent = true; g.opacity = FADE; g.depthWrite = false; this.copies.set(m, g); }
    return g;
  }
}
