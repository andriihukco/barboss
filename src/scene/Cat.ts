/**
 * Cat Easter Egg - 3D representation
 * A cat that can be petted for aura/karma
 */

import * as THREE from 'three';
import type { Pack } from '../models/pack';
import type { CatState } from '../game/cat';

export class Cat {
  public holder = new THREE.Group();
  public pick: THREE.Mesh; // Click target
  private mesh!: THREE.Mesh;
  private material!: THREE.MeshStandardMaterial;

  constructor(pack: Pack, kind: string = 'cat-ginger') {
    // Create cat mesh from pack
    const geometry = pack.asset(kind);
    this.material = new THREE.MeshStandardMaterial({ 
      vertexColors: true,
      roughness: 0.8,
      metalness: 0.1,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    
    this.holder.add(this.mesh);
    this.holder.userData.cat = true;

    // Picking sphere
    this.pick = new THREE.Mesh(
      new THREE.SphereGeometry(0.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.pick.userData.cat = true;
    this.holder.add(this.pick);
  }

  update(state: CatState): void {
    if (!state.isOut) {
      this.holder.visible = false;
      return;
    }

    this.holder.visible = true;
    this.holder.position.set(state.position.x, 0, state.position.z);

    // Simple animation based on state
    switch (state.animation) {
      case 'sitting':
        this.mesh.scale.setScalar(0.9);
        break;
      case 'stretching':
        this.mesh.scale.set(1.1, 0.9, 1);
        break;
      case 'walking':
        // Slight bob while walking
        const bob = Math.sin(Date.now() * 0.005) * 0.05;
        this.holder.position.y = bob;
        this.mesh.scale.setScalar(1);
        break;
      default:
        this.mesh.scale.setScalar(1);
        this.holder.position.y = 0;
    }

    // Petting animation - slight glow/highlight
    if (state.beingPetted) {
      const pulse = (Math.sin(Date.now() * 0.01) + 1) * 0.5;
      this.material.emissive = new THREE.Color(0xffeecc);
      this.material.emissiveIntensity = pulse * 0.3;
    } else {
      this.material.emissiveIntensity = 0;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.pick.geometry.dispose();
    (this.pick.material as THREE.Material).dispose();
  }
}
