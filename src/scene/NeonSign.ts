import * as THREE from 'three';

export interface NeonSignOptions {
  text?: string;
  fontSize?: number;
  neonColor?: string | number;
  glowIntensity?: number;
  blink?: boolean;
  position?: [number, number, number];
}

export class NeonSign extends THREE.Group {
  private textMesh: THREE.Mesh | null = null;
  private glowMeshes: THREE.Mesh[] = [];
  private lights: THREE.Light[] = [];
  private blinkTime = 0;
  private blinkInterval = 0.1;
  private blinking = false;
  private glowIntensity = 1;
  private maxGlowIntensity = 1;

  constructor(private options: NeonSignOptions = {}) {
    super();
    const [x = 0, y = 0, z = 0] = options.position || [0, 0, 0];
    this.position.set(x, y, z);
  }

  async initialize(): Promise<void> {
    const { text = 'BarBoss', fontSize = 0.8, neonColor = 0x00ffff, glowIntensity = 2.5, blink = true } = this.options;

    this.maxGlowIntensity = glowIntensity;
    this.blinking = blink;

    // Parse color
    let colorNum: number;
    if (typeof neonColor === 'string') {
      colorNum = new THREE.Color(neonColor).getHex();
    } else {
      colorNum = neonColor;
    }
    const color = new THREE.Color(colorNum);

    try {
      // Load font dynamically - suppress TS check for JSM imports
      // @ts-ignore
      const { FontLoader } = await import('three/examples/jsm/loaders/FontLoader');
      // @ts-ignore
      const { TextGeometry } = await import('three/examples/jsm/geometries/TextGeometry');

      const fontLoader = new FontLoader();
      const font = await new Promise<any>((resolve, reject) => {
        fontLoader.load(
          'https://cdn.jsdelivr.net/npm/three@r128/examples/fonts/helvetiker_bold.typeface.json',
          resolve,
          undefined,
          reject
        );
      });

      // Create text geometry
      const textGeometry = new TextGeometry(text, {
        font,
        size: fontSize,
        depth: 0.15,
        curveSegments: 8,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.03,
        bevelSegments: 3,
      });

      textGeometry.center();

      // Main bright material
      const brightMaterial = new THREE.MeshStandardMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 1.2,
        metalness: 0.4,
        roughness: 0.1,
        toneMapped: true,
      });

      this.textMesh = new THREE.Mesh(textGeometry, brightMaterial);
      this.add(this.textMesh);

      // Create multiple glow layers for realistic neon effect
      for (let i = 0; i < 3; i++) {
        const glowMaterial = new THREE.MeshBasicMaterial({
          color: color,
          transparent: true,
          opacity: 0.4 / (i + 1),
          fog: false,
        });

        const glowMesh = new THREE.Mesh(textGeometry, glowMaterial);
        const scale = 1 + (i + 1) * 0.08;
        glowMesh.scale.multiplyScalar(scale);
        glowMesh.position.z = -0.05 * (i + 1);
        this.glowMeshes.push(glowMesh);
        this.add(glowMesh);
      }
    } catch (e) {
      console.warn('Could not load 3D font for neon sign:', e);
      return;
    }

    // Add point lights for realistic neon glow
    const lightDistance = 15;
    const positions = [
      [0, 0.3, 2],
      [0, 0.3, -2],
      [-1.5, 0.2, 0],
      [1.5, 0.2, 0],
    ];

    for (const pos of positions) {
      const light = new THREE.PointLight(color, glowIntensity, lightDistance);
      light.position.set(...(pos as [number, number, number]));
      this.lights.push(light);
      this.add(light);
    }

    // Add some ambient-like contribution
    const ambientLight = new THREE.PointLight(color, glowIntensity * 0.5, lightDistance * 1.5);
    ambientLight.position.set(0, 0, 0);
    this.lights.push(ambientLight);
    this.add(ambientLight);
  }

  update(deltaTime: number): void {
    if (!this.textMesh) return;

    if (this.blinking) {
      this.blinkTime += deltaTime;

      if (this.blinkTime > this.blinkInterval) {
        this.blinkTime = 0;
        // Flicker effect - random intensity variations
        const flicker = 0.75 + Math.random() * 0.25;
        this.glowIntensity = this.maxGlowIntensity * flicker;

        // Apply flickering to materials
        if (this.textMesh.material instanceof THREE.MeshStandardMaterial) {
          (this.textMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 * flicker;
        }

        // Update glow opacity
        this.glowMeshes.forEach((mesh, i) => {
          if (mesh.material instanceof THREE.MeshBasicMaterial) {
            (mesh.material as THREE.MeshBasicMaterial).opacity = (0.4 / (i + 1)) * flicker;
          }
        });

        // Update light intensities
        this.lights.forEach((light) => {
          if (light instanceof THREE.PointLight) {
            light.intensity = this.glowIntensity * flicker;
          }
        });
      }
    }

    // Gentle undulation rotation
    this.rotation.x = Math.sin(deltaTime * 0.5) * 0.03;
    this.rotation.y = Math.sin(deltaTime * 0.3) * 0.05;
  }

  setBlinking(enable: boolean): void {
    this.blinking = enable;
  }

  setColor(color: string | number): void {
    const colorObj = typeof color === 'string' ? new THREE.Color(color) : new THREE.Color(color);

    if (this.textMesh && this.textMesh.material instanceof THREE.MeshStandardMaterial) {
      (this.textMesh.material as THREE.MeshStandardMaterial).color.copy(colorObj);
      (this.textMesh.material as THREE.MeshStandardMaterial).emissive.copy(colorObj);
    }

    this.glowMeshes.forEach((mesh) => {
      if (mesh.material instanceof THREE.MeshBasicMaterial) {
        (mesh.material as THREE.MeshBasicMaterial).color.copy(colorObj);
      }
    });

    this.lights.forEach((light) => {
      if (light instanceof THREE.PointLight) {
        light.color.copy(colorObj);
      }
    });
  }

  dispose(): void {
    this.children.forEach((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }
}

export function createNeonSign(options?: NeonSignOptions): NeonSign {
  return new NeonSign(options);
}
