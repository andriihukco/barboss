import * as THREE from 'three';
import { along, flight } from './snowball';

const N = 28, GOOD = new THREE.Color('#7ee081'), PLAIN = new THREE.Color('#ffffff'), BAD = new THREE.Color('#ff8a6b');

/**
 * The path a throw will take while the player drags to aim: a dotted arc from the hand to where it lands, and a ring on the ground there.
 * The ring turns green over an urn and red off it (for a butt); a snowball's ring stays white. Drawn over everything, so a wall never hides it.
 */
export class AimArc {
  readonly root = new THREE.Group();
  private pts = new Float32Array(N * 3);
  private line: THREE.Points;
  private ring: THREE.Mesh;
  private p = new THREE.Vector3();
  constructor() {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pts, 3));
    this.line = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06, color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, fog: false }));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    this.line.frustumCulled = this.ring.frustumCulled = false; this.line.renderOrder = this.ring.renderOrder = 30;
    this.root.add(this.line, this.ring); this.root.visible = false;
  }
  /** `hit`: true over the target (green), false off it (red), null when there is no target (white). */
  show(from: THREE.Vector3, to: THREE.Vector3, hit: boolean | null): void {
    const { arc } = flight(from.distanceTo(to));
    for (let i = 0; i < N; i++) { along(from, to, (i + 1) / N, arc, this.p); this.pts.set([this.p.x, this.p.y, this.p.z], i * 3); }
    (this.line.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    const c = hit === null ? PLAIN : hit ? GOOD : BAD;
    (this.line.material as THREE.PointsMaterial).color.copy(c); (this.ring.material as THREE.MeshBasicMaterial).color.copy(c);
    this.ring.position.set(to.x, to.y + 0.03, to.z); this.root.visible = true;
  }
  hide(): void { this.root.visible = false; }
  dispose(): void { this.root.removeFromParent(); this.line.geometry.dispose(); this.ring.geometry.dispose(); (this.line.material as THREE.Material).dispose(); (this.ring.material as THREE.Material).dispose(); }
}
