import * as THREE from 'three';

interface Flight { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; time: number; arc: number }
interface Puff { mesh: THREE.Mesh; v: THREE.Vector3; t: number }

const ball = new THREE.SphereGeometry(0.09, 10, 8), flake = new THREE.SphereGeometry(0.05, 6, 5);
const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });

/** Snowballs in the air and the puff where they land. Visual only: nothing is damaged, paid or rated. */
export class Snowballs {
  readonly root = new THREE.Group();
  private flights: Flight[] = [];
  private puffs: Puff[] = [];
  /** Called when a ball lands, with where. */
  onLand: (at: THREE.Vector3) => void = () => undefined;

  /** A throw in an arc; the flight takes a time that grows with the distance. */
  throwBall(from: THREE.Vector3, to: THREE.Vector3): void {
    const mesh = new THREE.Mesh(ball, white), d = from.distanceTo(to);
    mesh.position.copy(from); this.root.add(mesh);
    this.flights.push({ mesh, from: from.clone(), to: to.clone(), t: 0, time: Math.max(0.35, Math.min(1.3, d / 9)), arc: Math.min(2.2, 0.5 + d * 0.12) });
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
      f.mesh.position.lerpVectors(f.from, f.to, k); f.mesh.position.y += Math.sin(k * Math.PI) * f.arc;
    }
    this.flights = this.flights.filter((f) => {
      if (f.t < 1) return true;
      f.mesh.removeFromParent(); this.burst(f.to); this.onLand(f.to); return false;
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
