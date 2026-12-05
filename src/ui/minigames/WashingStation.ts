import * as THREE from 'three';

export interface WashingStationConfig {
  position: THREE.Vector3;
  rotation?: number;
}

export interface DirtyDish {
  id: string;
  mesh: THREE.Mesh;
  dirtLevel: number; // 0 = clean, 100 = very dirty
  soapLevel: number; // 0-100
  wetLevel: number; // 0-100
  scrubProgress: number; // 0-100
}

export type WashingAction = 'rinse' | 'soap' | 'scrub' | 'dry';

/**
 * Interactive dish washing station with realistic mechanics
 */
export class WashingStation {
  readonly root = new THREE.Group();
  private sink!: THREE.Group;
  private dishes: DirtyDish[] = [];
  private currentDish: DirtyDish | null = null;
  private waterParticles: THREE.Points | null = null;
  private soapBubbles: THREE.Group | null = null;
  private inFirstPersonView = false;
  private camera: THREE.PerspectiveCamera;
  private originalCameraPos = new THREE.Vector3();
  private originalCameraRot = new THREE.Euler();
  
  // Station position
  private stationPos: THREE.Vector3;
  private stationRot: number;

  // UI callbacks
  onDishComplete?: (dishId: string, score: number) => void;
  onEnterStation?: () => void;
  onExitStation?: () => void;

  constructor(config: WashingStationConfig, camera: THREE.PerspectiveCamera) {
    this.stationPos = config.position;
    this.stationRot = config.rotation || 0;
    this.camera = camera;
    this.root.position.copy(config.position);
    this.root.rotation.y = this.stationRot;
    
    this.createSink();
    this.createWaterParticles();
    this.createSoapBubbles();
  }

  private createSink(): void {
    this.sink = new THREE.Group();
    
    // Sink basin
    const basinGeometry = new THREE.BoxGeometry(1.2, 0.3, 0.8);
    const basinMaterial = new THREE.MeshStandardMaterial({ 
      color: '#c0c0c0',
      metalness: 0.8,
      roughness: 0.2,
    });
    const basin = new THREE.Mesh(basinGeometry, basinMaterial);
    basin.position.y = 0.9;
    this.sink.add(basin);

    // Faucet
    const faucetGroup = new THREE.Group();
    const pipeGeometry = new THREE.CylinderGeometry(0.03, 0.03, 0.4);
    const faucetMaterial = new THREE.MeshStandardMaterial({ 
      color: '#808080',
      metalness: 0.9,
      roughness: 0.1,
    });
    
    const verticalPipe = new THREE.Mesh(pipeGeometry, faucetMaterial);
    verticalPipe.position.set(0, 1.3, -0.3);
    
    const horizontalPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.3),
      faucetMaterial
    );
    horizontalPipe.rotation.z = Math.PI / 2;
    horizontalPipe.position.set(0.15, 1.5, -0.3);
    
    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.025, 0.1),
      faucetMaterial
    );
    spout.position.set(0.3, 1.4, -0.3);
    
    faucetGroup.add(verticalPipe, horizontalPipe, spout);
    this.sink.add(faucetGroup);

    // Handles (Hot/Cold)
    const handleGeometry = new THREE.SphereGeometry(0.05);
    const hotHandle = new THREE.Mesh(
      handleGeometry,
      new THREE.MeshStandardMaterial({ color: '#ff4444' })
    );
    hotHandle.position.set(-0.1, 1.5, -0.3);
    hotHandle.userData.action = 'rinse';
    hotHandle.userData.type = 'hot';
    
    const coldHandle = new THREE.Mesh(
      handleGeometry,
      new THREE.MeshStandardMaterial({ color: '#4444ff' })
    );
    coldHandle.position.set(0.1, 1.5, -0.3);
    coldHandle.userData.action = 'rinse';
    coldHandle.userData.type = 'cold';
    
    this.sink.add(hotHandle, coldHandle);

    // Soap dispenser
    const soapDispenser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.15),
      new THREE.MeshStandardMaterial({ color: '#90EE90' })
    );
    soapDispenser.position.set(-0.5, 1.2, -0.3);
    soapDispenser.userData.action = 'soap';
    this.sink.add(soapDispenser);

    // Scrub brush
    const brush = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.04, 0.12),
      new THREE.MeshStandardMaterial({ color: '#8B4513' })
    );
    brush.position.set(0.5, 1.05, -0.2);
    brush.userData.action = 'scrub';
    this.sink.add(brush);

    // Drying rack
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.02, 0.4),
      new THREE.MeshStandardMaterial({ color: '#606060' })
    );
    rack.position.set(0, 1.05, 0.5);
    rack.userData.action = 'dry';
    this.sink.add(rack);

    this.root.add(this.sink);
  }

  private createWaterParticles(): void {
    const particleCount = 100;
    const positions = new Float32Array(particleCount * 3);
    
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: '#4FC3F7',
      size: 0.05,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });

    this.waterParticles = new THREE.Points(geometry, material);
    this.waterParticles.visible = false;
    this.root.add(this.waterParticles);
  }

  private createSoapBubbles(): void {
    this.soapBubbles = new THREE.Group();
    
    for (let i = 0; i < 20; i++) {
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.02 + Math.random() * 0.03),
        new THREE.MeshBasicMaterial({
          color: '#E0F7FA',
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
        })
      );
      bubble.userData.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.1,
        Math.random() * 0.2 + 0.1,
        (Math.random() - 0.5) * 0.1
      );
      bubble.userData.life = Math.random() * 2 + 1;
      this.soapBubbles.add(bubble);
    }
    
    this.soapBubbles.visible = false;
    this.root.add(this.soapBubbles);
  }

  /**
   * Add a dirty dish to wash
   */
  addDish(dishType: string = 'plate'): DirtyDish {
    const geometry = this.getDishGeometry(dishType);
    const material = new THREE.MeshStandardMaterial({ 
      color: '#FFFFFF',
      roughness: 0.3,
      metalness: 0.1,
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(
      (Math.random() - 0.5) * 0.4,
      1.1,
      (Math.random() - 0.5) * 0.3
    );
    mesh.rotation.x = -Math.PI / 2;
    
    this.root.add(mesh);

    const dish: DirtyDish = {
      id: `dish_${Date.now()}_${Math.random()}`,
      mesh,
      dirtLevel: 70 + Math.random() * 30,
      soapLevel: 0,
      wetLevel: 0,
      scrubProgress: 0,
    };

    this.updateDishAppearance(dish);
    this.dishes.push(dish);
    
    return dish;
  }

  private getDishGeometry(type: string): THREE.BufferGeometry {
    switch (type) {
      case 'plate':
        return new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32);
      case 'glass':
        return new THREE.CylinderGeometry(0.05, 0.06, 0.15, 16);
      case 'bowl':
        return new THREE.SphereGeometry(0.12, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      default:
        return new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32);
    }
  }

  /**
   * Perform washing action
   */
  performAction(action: WashingAction, duration: number): void {
    if (!this.currentDish) return;

    switch (action) {
      case 'rinse':
        this.rinse(duration);
        break;
      case 'soap':
        this.applySoap(duration);
        break;
      case 'scrub':
        this.scrub(duration);
        break;
      case 'dry':
        this.dry(duration);
        break;
    }

    this.updateDishAppearance(this.currentDish);
    this.checkDishComplete();
  }

  private rinse(duration: number): void {
    if (!this.currentDish) return;
    
    this.currentDish.wetLevel = Math.min(100, this.currentDish.wetLevel + duration * 50);
    
    // Rinsing reduces soap but doesn't remove dirt without scrubbing
    this.currentDish.soapLevel = Math.max(0, this.currentDish.soapLevel - duration * 30);
    
    // Show water particles
    if (this.waterParticles) {
      this.waterParticles.visible = true;
      this.animateWaterParticles();
    }
  }

  private applySoap(duration: number): void {
    if (!this.currentDish) return;
    
    this.currentDish.soapLevel = Math.min(100, this.currentDish.soapLevel + duration * 60);
    
    // Show soap bubbles
    if (this.soapBubbles) {
      this.soapBubbles.visible = true;
      this.resetBubbles();
    }
  }

  private scrub(duration: number): void {
    if (!this.currentDish) return;
    
    // Scrubbing is most effective with soap and water
    const effectiveness = (this.currentDish.soapLevel / 100) * (this.currentDish.wetLevel / 100);
    const cleaningPower = duration * 40 * (0.3 + 0.7 * effectiveness);
    
    this.currentDish.dirtLevel = Math.max(0, this.currentDish.dirtLevel - cleaningPower);
    this.currentDish.scrubProgress += duration * 20;
    
    // Scrubbing uses up soap
    this.currentDish.soapLevel = Math.max(0, this.currentDish.soapLevel - duration * 15);
  }

  private dry(duration: number): void {
    if (!this.currentDish) return;
    
    this.currentDish.wetLevel = Math.max(0, this.currentDish.wetLevel - duration * 60);
    this.currentDish.soapLevel = Math.max(0, this.currentDish.soapLevel - duration * 40);
  }

  private updateDishAppearance(dish: DirtyDish): void {
    const material = dish.mesh.material as THREE.MeshStandardMaterial;
    
    // Dirt makes it darker and browner
    const dirtFactor = dish.dirtLevel / 100;
    const r = 1 - dirtFactor * 0.6;
    const g = 1 - dirtFactor * 0.5;
    const b = 1 - dirtFactor * 0.7;
    
    material.color.setRGB(r, g, b);
    material.roughness = 0.3 + dirtFactor * 0.6;
    
    // Soap makes it slightly more glossy and tinted
    if (dish.soapLevel > 10) {
      material.emissive.setRGB(0, 0.05 * dish.soapLevel / 100, 0.05 * dish.soapLevel / 100);
    } else {
      material.emissive.setRGB(0, 0, 0);
    }
  }

  private checkDishComplete(): void {
    if (!this.currentDish) return;

    // Dish is complete when clean and dry
    if (this.currentDish.dirtLevel < 5 && this.currentDish.wetLevel < 10 && this.currentDish.soapLevel < 5) {
      const score = this.calculateScore(this.currentDish);
      
      if (this.onDishComplete) {
        this.onDishComplete(this.currentDish.id, score);
      }

      // Remove dish
      this.removeDish(this.currentDish);
      this.currentDish = null;
    }
  }

  private calculateScore(dish: DirtyDish): number {
    // Score based on efficiency
    const cleanScore = 100 - dish.dirtLevel;
    const efficiencyScore = Math.max(0, 100 - dish.scrubProgress);
    return Math.round((cleanScore * 0.7 + efficiencyScore * 0.3));
  }

  private removeDish(dish: DirtyDish): void {
    const index = this.dishes.indexOf(dish);
    if (index >= 0) {
      this.dishes.splice(index, 1);
      this.root.remove(dish.mesh);
      dish.mesh.geometry.dispose();
      (dish.mesh.material as THREE.Material).dispose();
    }
  }

  private animateWaterParticles(): void {
    if (!this.waterParticles) return;

    const positions = this.waterParticles.geometry.attributes.position.array as Float32Array;
    
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (Math.random() - 0.5) * 0.2;
      positions[i + 1] = 1.5 + Math.random() * 0.3;
      positions[i + 2] = -0.3 + Math.random() * 0.1;
    }
    
    this.waterParticles.geometry.attributes.position.needsUpdate = true;
  }

  private resetBubbles(): void {
    if (!this.soapBubbles) return;

    this.soapBubbles.children.forEach(bubble => {
      bubble.position.set(
        (Math.random() - 0.5) * 0.3,
        1.1,
        (Math.random() - 0.5) * 0.2
      );
      bubble.userData.life = Math.random() * 2 + 1;
    });
  }

  /**
   * Enter first-person view at sink
   */
  enterFirstPersonView(): void {
    if (this.inFirstPersonView) return;

    // Save camera state
    this.originalCameraPos.copy(this.camera.position);
    this.originalCameraRot.copy(this.camera.rotation);

    // Move camera to sink view
    this.camera.position.copy(this.stationPos).add(new THREE.Vector3(0, 1.6, -0.8));
    this.camera.lookAt(this.stationPos.clone().add(new THREE.Vector3(0, 1.1, 0)));
    
    this.inFirstPersonView = true;
    
    // Select first dirty dish
    if (this.dishes.length > 0) {
      this.currentDish = this.dishes[0];
    }

    if (this.onEnterStation) {
      this.onEnterStation();
    }
  }

  /**
   * Exit first-person view
   */
  exitFirstPersonView(): void {
    if (!this.inFirstPersonView) return;

    // Restore camera
    this.camera.position.copy(this.originalCameraPos);
    this.camera.rotation.copy(this.originalCameraRot);

    this.inFirstPersonView = false;
    this.currentDish = null;

    // Hide effects
    if (this.waterParticles) this.waterParticles.visible = false;
    if (this.soapBubbles) this.soapBubbles.visible = false;

    if (this.onExitStation) {
      this.onExitStation();
    }
  }

  /**
   * Update animations
   */
  tick(dt: number): void {
    // Update water particles
    if (this.waterParticles && this.waterParticles.visible) {
      const positions = this.waterParticles.geometry.attributes.position.array as Float32Array;
      
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] -= dt * 2;
        if (positions[i + 1] < 1.1) {
          positions[i + 1] = 1.5;
        }
      }
      
      this.waterParticles.geometry.attributes.position.needsUpdate = true;
    }

    // Update soap bubbles
    if (this.soapBubbles && this.soapBubbles.visible) {
      this.soapBubbles.children.forEach(bubble => {
        const vel = bubble.userData.velocity;
        bubble.position.add(vel.clone().multiplyScalar(dt));
        
        bubble.userData.life -= dt;
        if (bubble.userData.life <= 0) {
          bubble.position.set(
            (Math.random() - 0.5) * 0.3,
            1.1,
            (Math.random() - 0.5) * 0.2
          );
          bubble.userData.life = Math.random() * 2 + 1;
        }
        
        ((bubble as THREE.Mesh).material as THREE.Material).opacity = Math.min(0.6, bubble.userData.life * 0.3);
      });
    }
  }

  isPlayerNear(playerPos: THREE.Vector3, distance: number = 1.5): boolean {
    return playerPos.distanceTo(this.stationPos) < distance;
  }

  dispose(): void {
    for (const dish of this.dishes) {
      this.removeDish(dish);
    }
    
    if (this.waterParticles) {
      this.waterParticles.geometry.dispose();
      (this.waterParticles.material as THREE.Material).dispose();
    }
    
    if (this.soapBubbles) {
      this.soapBubbles.children.forEach(bubble => {
        (bubble as THREE.Mesh).geometry.dispose();
        ((bubble as THREE.Mesh).material as THREE.Material).dispose();
      });
    }
  }
}
