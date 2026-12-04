import * as THREE from 'three';

export type FlickerPattern = 'steady' | 'random' | 'flash' | 'wave' | 'buzz' | 'dying';

export interface NeonSignConfig {
  text: string;
  position: THREE.Vector3;
  rotation?: THREE.Euler;
  color: string;
  glowColor: string;
  size: number;
  pattern: FlickerPattern;
  intensity: number;
}

/**
 * Animated neon sign with realistic flickering effects
 */
export class NeonSign {
  readonly group = new THREE.Group();
  private mesh!: THREE.Mesh;
  private light!: THREE.PointLight;
  private glowSprite!: THREE.Sprite;
  private time = 0;
  private flickerState = 1;
  private nextFlicker = 0;
  private baseIntensity: number;
  private pattern: FlickerPattern;

  constructor(config: NeonSignConfig) {
    this.baseIntensity = config.intensity;
    this.pattern = config.pattern;
    this.createSign(config);
    this.group.position.copy(config.position);
    if (config.rotation) {
      this.group.rotation.copy(config.rotation);
    }
  }

  private createSign(config: NeonSignConfig): void {
    const { text, color, glowColor, size } = config;

    // Create text geometry
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    canvas.width = 2048;
    canvas.height = 512;

    // Clear and style
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Glow effect
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 60;
    
    // Draw text
    ctx.font = `900 ${200}px 'Nunito', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 1024, 256);

    // Create texture
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    // Create mesh
    const geometry = new THREE.PlaneGeometry(size * 4, size);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.group.add(this.mesh);

    // Add point light
    this.light = new THREE.PointLight(glowColor, config.intensity, 8, 2);
    this.light.position.z = 0.3;
    this.group.add(this.light);

    // Add glow sprite
    const spriteMap = this.createGlowTexture(glowColor);
    const spriteMaterial = new THREE.SpriteMaterial({
      map: spriteMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      opacity: 0.6,
    });
    this.glowSprite = new THREE.Sprite(spriteMaterial);
    this.glowSprite.scale.set(size * 5, size * 1.5, 1);
    this.glowSprite.position.z = -0.1;
    this.group.add(this.glowSprite);
  }

  private createGlowTexture(color: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.5, color.replace(')', ', 0.3)').replace('rgb', 'rgba'));
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  /**
   * Update sign flickering animation
   */
  tick(dt: number): void {
    this.time += dt;

    switch (this.pattern) {
      case 'steady':
        this.updateSteady();
        break;
      case 'random':
        this.updateRandom(dt);
        break;
      case 'flash':
        this.updateFlash();
        break;
      case 'wave':
        this.updateWave();
        break;
      case 'buzz':
        this.updateBuzz(dt);
        break;
      case 'dying':
        this.updateDying(dt);
        break;
    }

    // Apply flicker state
    const intensity = this.baseIntensity * this.flickerState;
    this.light.intensity = intensity;
    (this.mesh.material as THREE.Material).opacity = this.flickerState;
    this.glowSprite.material.opacity = 0.6 * this.flickerState;
  }

  private updateSteady(): void {
    // Very subtle breathing effect
    this.flickerState = 0.95 + 0.05 * Math.sin(this.time * 2);
  }

  private updateRandom(_dt: number): void {
    if (this.time >= this.nextFlicker) {
      // Random flicker
      if (Math.random() < 0.3) {
        this.flickerState = 0.1 + Math.random() * 0.3;
        this.nextFlicker = this.time + 0.05 + Math.random() * 0.1;
      } else {
        this.flickerState = 0.9 + Math.random() * 0.1;
        this.nextFlicker = this.time + 1 + Math.random() * 3;
      }
    }
  }

  private updateFlash(): void {
    // On/off flashing
    this.flickerState = Math.sin(this.time * 3) > 0 ? 1 : 0.1;
  }

  private updateWave(): void {
    // Smooth wave
    this.flickerState = 0.5 + 0.5 * Math.sin(this.time * 1.5);
  }

  private updateBuzz(_dt: number): void {
    // High frequency buzzing like old neon
    const buzz = Math.sin(this.time * 60) * 0.15;
    const slow = Math.sin(this.time * 2) * 0.1;
    this.flickerState = 0.85 + buzz + slow;
  }

  private updateDying(_dt: number): void {
    // Erratic dying neon tube
    if (this.time >= this.nextFlicker) {
      if (Math.random() < 0.5) {
        this.flickerState = 0;
        this.nextFlicker = this.time + 0.1 + Math.random() * 0.5;
      } else {
        this.flickerState = 0.3 + Math.random() * 0.5;
        this.nextFlicker = this.time + 0.5 + Math.random() * 2;
      }
    }
  }

  setPattern(pattern: FlickerPattern): void {
    this.pattern = pattern;
    this.time = 0;
    this.nextFlicker = 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.glowSprite.material.dispose();
  }
}

/**
 * Manager for multiple neon signs
 */
export class NeonSignManager {
  private signs: NeonSign[] = [];

  constructor(private scene: THREE.Scene) {}

  addSign(config: NeonSignConfig): NeonSign {
    const sign = new NeonSign(config);
    this.scene.add(sign.group);
    this.signs.push(sign);
    return sign;
  }

  removeSign(sign: NeonSign): void {
    const index = this.signs.indexOf(sign);
    if (index >= 0) {
      this.signs.splice(index, 1);
      this.scene.remove(sign.group);
      sign.dispose();
    }
  }

  tick(dt: number): void {
    for (const sign of this.signs) {
      sign.tick(dt);
    }
  }

  dispose(): void {
    for (const sign of this.signs) {
      this.scene.remove(sign.group);
      sign.dispose();
    }
    this.signs = [];
  }
}
