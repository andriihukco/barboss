import * as THREE from 'three';

export interface NeonDecorConfig {
  text: string;
  position: [number, number, number];
  color: number;
  scale?: number;
  intensity?: number;
}

/**
 * Simple neon-style decorative sign using planes and emissive materials
 * This is a lightweight alternative to 3D text for decorative signage
 */
export class NeonDecoration extends THREE.Group {
  private lights: THREE.Light[] = [];
  private planes: THREE.Mesh[] = [];
  private blinkTime = 0;
  private blinkInterval = 0.15;
  private maxIntensity = 1;

  constructor(private config: NeonDecorConfig) {
    super();
    this.position.set(...config.position);
    this.maxIntensity = config.intensity || 2;
  }

  createSimpleSign(): void {
    const { text, color, scale = 1 } = this.config;

    // Create canvas texture for the sign
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    // Clear and draw glowing text
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Glow effect
    ctx.shadowColor = `#${color.toString(16).padStart(6, '0')}`;
    ctx.shadowBlur = 30;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Draw text
    ctx.font = 'bold 80px Arial';
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    // Create texture
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    // Create plane geometry
    const geometry = new THREE.PlaneGeometry(4 * scale, 1 * scale);

    // Create material with the texture using StandardMaterial for emissive support
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.8,
      metalness: 0.3,
      roughness: 0.2,
    });

    const plane = new THREE.Mesh(geometry, material);
    plane.renderOrder = 100;
    this.add(plane);
    this.planes.push(plane);

    // Add lights around the sign
    const lightColor = new THREE.Color(color);
    const positions = [
      [0, 0, 1],
      [0, 0, -1],
      [1.5, 0, 0],
      [-1.5, 0, 0],
    ];

    for (const pos of positions) {
      const light = new THREE.PointLight(lightColor, this.maxIntensity, 20);
      light.position.set(...(pos as [number, number, number]));
      this.lights.push(light);
      this.add(light);
    }
  }

  update(deltaTime: number): void {
    this.blinkTime += deltaTime;

    if (this.blinkTime > this.blinkInterval) {
      this.blinkTime = 0;
      const flicker = 0.8 + Math.random() * 0.2;

      // Update lights
      this.lights.forEach((light) => {
        if (light instanceof THREE.PointLight) {
          light.intensity = this.maxIntensity * flicker;
        }
      });

      // Update planes emissive intensity
      this.planes.forEach((plane) => {
        if (plane.material instanceof THREE.MeshStandardMaterial) {
          (plane.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8 * flicker;
        }
      });
    }
  }

  dispose(): void {
    this.planes.forEach((plane) => {
      plane.geometry.dispose();
      if (Array.isArray(plane.material)) {
        plane.material.forEach((m) => m.dispose());
      } else {
        plane.material.dispose();
      }
    });
  }
}

/**
 * Creates a collection of neon signs for the street/exterior
 */
export function createStreetNeon(scene: THREE.Scene): NeonDecoration[] {
  const signs: NeonDecoration[] = [];

  // Main bar name sign (already in interior, but this shows usage)
  const openSign = new NeonDecoration({
    text: 'OPEN',
    position: [2.5, 3.5, 5.3],
    color: 0x00ff00, // Green for OPEN
    scale: 0.8,
    intensity: 2,
  });
  openSign.createSimpleSign();
  scene.add(openSign);
  signs.push(openSign);

  // Drinks sign
  const drinksSign = new NeonDecoration({
    text: 'DRINKS',
    position: [-1, 3.5, 5.3],
    color: 0xff0088, // Pink
    scale: 0.7,
    intensity: 1.8,
  });
  drinksSign.createSimpleSign();
  scene.add(drinksSign);
  signs.push(drinksSign);

  // Music sign
  const musicSign = new NeonDecoration({
    text: '♫ LIVE ♫',
    position: [0.75, 3.2, 5.3],
    color: 0x00ffff, // Cyan
    scale: 0.6,
    intensity: 1.5,
  });
  musicSign.createSimpleSign();
  scene.add(musicSign);
  signs.push(musicSign);

  return signs;
}

export function updateStreetNeon(signs: NeonDecoration[], deltaTime: number): void {
  signs.forEach((sign) => sign.update(deltaTime));
}

export function disposeStreetNeon(signs: NeonDecoration[]): void {
  signs.forEach((sign) => sign.dispose());
}
