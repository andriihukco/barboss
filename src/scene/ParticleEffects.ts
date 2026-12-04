import * as THREE from 'three';

export interface ParticleEmitterConfig {
  position: THREE.Vector3;
  color: number;
  count?: number;
  speed?: number;
  lifetime?: number;
  size?: number;
}

export class ParticleEffect extends THREE.Group {
  private particles: Array<{
    mesh: THREE.Mesh;
    velocity: THREE.Vector3;
    age: number;
    lifetime: number;
  }> = [];

  constructor(private config: ParticleEmitterConfig) {
    super();
    this.position.copy(config.position);
  }

  create(): void {
    const { count = 20, speed = 5, lifetime = 1, size = 0.1, color } = this.config;

    for (let i = 0; i < count; i++) {
      const geometry = new THREE.SphereGeometry(size, 8, 8);
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 1,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(0, 0, 0);

      // Random direction
      const angle = Math.random() * Math.PI * 2;
      const elevation = Math.random() * Math.PI - Math.PI / 2;
      const velocity = new THREE.Vector3(
        Math.cos(elevation) * Math.cos(angle) * speed,
        Math.sin(elevation) * speed,
        Math.cos(elevation) * Math.sin(angle) * speed
      );

      this.add(mesh);
      this.particles.push({
        mesh,
        velocity,
        age: 0,
        lifetime,
      });
    }
  }

  update(deltaTime: number): boolean {
    let alive = false;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += deltaTime;

      if (p.age < p.lifetime) {
        alive = true;
        const progress = p.age / p.lifetime;

        // Update position
        p.mesh.position.addScaledVector(p.velocity, deltaTime);

        // Fade out
        if (p.mesh.material instanceof THREE.MeshBasicMaterial) {
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - progress;
        }

        // Apply gravity
        p.velocity.y -= 9.8 * deltaTime;
      } else {
        // Remove dead particle
        this.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    return alive;
  }

  dispose(): void {
    this.particles.forEach((p) => {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
  }
}

/**
 * Celebration particle burst (like confetti)
 */
export class CelebrationBurst extends THREE.Group {
  private particles: Array<{
    mesh: THREE.Mesh;
    velocity: THREE.Vector3;
    rotation: THREE.Vector3;
    age: number;
    lifetime: number;
  }> = [];

  constructor(position: THREE.Vector3, colors: number[] = [0xff00ff, 0x00ffff, 0xffff00]) {
    super();
    this.position.copy(position);

    for (let i = 0; i < 30; i++) {
      const geometry = new THREE.BoxGeometry(0.08, 0.08, 0.02);
      const color = colors[Math.floor(Math.random() * colors.length)];
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 1,
      });

      const mesh = new THREE.Mesh(geometry, material);

      const angle = Math.random() * Math.PI * 2;
      const velocity = new THREE.Vector3(
        Math.cos(angle) * (3 + Math.random() * 4),
        2 + Math.random() * 3,
        Math.sin(angle) * (3 + Math.random() * 4)
      );

      const rotation = new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );

      this.add(mesh);
      this.particles.push({
        mesh,
        velocity,
        rotation,
        age: 0,
        lifetime: 1.5 + Math.random() * 0.5,
      });
    }
  }

  update(deltaTime: number): boolean {
    let alive = false;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += deltaTime;

      if (p.age < p.lifetime) {
        alive = true;
        const progress = p.age / p.lifetime;

        // Update position
        p.mesh.position.addScaledVector(p.velocity, deltaTime);

        // Update rotation
        p.mesh.rotation.x += p.rotation.x * deltaTime;
        p.mesh.rotation.y += p.rotation.y * deltaTime;
        p.mesh.rotation.z += p.rotation.z * deltaTime;

        // Fade out
        if (p.mesh.material instanceof THREE.MeshBasicMaterial) {
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - progress * 1.2);
        }

        // Apply gravity
        p.velocity.y -= 9.8 * deltaTime;
      } else {
        // Remove dead particle
        this.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    return alive;
  }

  dispose(): void {
    this.particles.forEach((p) => {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
  }
}
