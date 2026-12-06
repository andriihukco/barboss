import * as THREE from 'three';

interface Flight { mesh: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; time: number; arc: number; spin: number; land?: (at: THREE.Vector3) => void }
interface Puff { mesh: THREE.Mesh; v: THREE.Vector3; t: number }

const ball = new THREE.SphereGeometry(0.09, 10, 8), flake = new THREE.SphereGeometry(0.05, 6, 5);
const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });

/** How long a throw over `d` metres flies, and how high its arc rises above the straight line. The aiming arc uses the same numbers. */
export const flight = (d: number) => ({ time: Math.max(0.35, Math.min(1.3, d / 9)), arc: Math.min(2.2, 0.5 + d * 0.12) });
/** A point of a throw's path, `k` from 0 (the hand) to 1 (where it lands). */
export function along(from: THREE.Vector3, to: THREE.Vector3, k: number, arc: number, out = new THREE.Vector3()): THREE.Vector3 {
  out.lerpVectors(from, to, k); out.y += Math.sin(k * Math.PI) * arc; return out;
}

/** Snowballs (and cigarette butts) in the air, and the puff where a snowball lands. Visual only: nothing is damaged, paid or rated here. */
export class Snowballs {
  readonly root = new THREE.Group();
  private flights: Flight[] = [];
  private puffs: Puff[] = [];
  /** Called when a ball lands, with where. */
  onLand: (at: THREE.Vector3) => void = () => undefined;

  /** A throw in an arc; the flight takes a time that grows with the distance. A snowball bursts where it lands. */
  throwBall(from: THREE.Vector3, to: THREE.Vector3): void { this.fly(new THREE.Mesh(ball, white), from, to); }
  /** Anything else thrown (a butt): it tumbles on the way and `land` is called where it comes down. */
  fly(mesh: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, land?: (at: THREE.Vector3) => void): void {
    const f = flight(from.distanceTo(to));
    mesh.position.copy(from); this.root.add(mesh);
    this.flights.push({ mesh, from: from.clone(), to: to.clone(), t: 0, ...f, spin: land ? 14 : 0, land });
  }
  burst(at: THREE.Vector3): void {
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(flake, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
      mesh.position.copy(at); this.root.add(mesh);
      const a = Math.random() * 6.28, s = 0.8 + Math.random() * 1.4;
      this.puffs.push({ mesh, v: new THREE.Vector3(Math.cos(a) * s, 1.2 + Math.random() * 1.6, Math.sin(a) * s), t: 0 });
    }
  }
  update(dt: number): void {
    for (const f of this.flights) {
      f.t += dt / f.time; const k = Math.min(1, f.t);
      along(f.from, f.to, k, f.arc, f.mesh.position); if (f.spin) f.mesh.rotation.x += f.spin * dt;
    }
    this.flights = this.flights.filter((f) => {
      if (f.t < 1) return true;
      f.mesh.removeFromParent();
      if (f.land) f.land(f.to); else { this.burst(f.to); this.onLand(f.to); }
      return false;
    });
    for (const p of this.puffs) {
      p.t += dt; p.v.y -= 9 * dt; p.mesh.position.addScaledVector(p.v, dt);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p.t / 0.6);
    }
    this.puffs = this.puffs.filter((p) => {
      if (p.t < 0.6) return true;
      p.mesh.removeFromParent(); (p.mesh.material as THREE.Material).dispose(); return false;
    });
  }
  dispose(): void { this.root.removeFromParent(); }
}
