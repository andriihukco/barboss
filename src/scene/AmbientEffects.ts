import * as THREE from 'three';

/**
 * Enhanced ambient lighting effects for the bar
 * - Dynamic color shifting
 * - Pulsing lights
 * - Mood-based lighting
 */
export class AmbientEffects {
  private lights: THREE.Light[] = [];
  private pulseTime = 0;
  private colorShiftTime = 0;

  constructor(private scene: THREE.Scene) {
    this.setupLighting();
  }

  private setupLighting(): void {
    // Main ambient light - warm white
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    this.scene.add(ambientLight);
    this.lights.push(ambientLight);

    // Accent lights - colored for atmosphere
    const positions = [
      { pos: [5, 3, -2], color: 0xff1493, intensity: 0.4 }, // Deep pink
      { pos: [-5, 3, -2], color: 0x00bfff, intensity: 0.4 }, // Deep sky blue
      { pos: [0, 3, 3], color: 0x00ff88, intensity: 0.3 }, // Neon green
    ];

    for (const { pos, color, intensity } of positions) {
      const light = new THREE.PointLight(color, intensity, 30);
      light.position.set(...(pos as [number, number, number]));
      this.scene.add(light);
      this.lights.push(light);
    }

    // Directional light for modeling (simulating window light)
    const directional = new THREE.DirectionalLight(0xffffff, 0.2);
    directional.position.set(-10, 5, 10);
    this.scene.add(directional);
    this.lights.push(directional);
  }

  update(deltaTime: number, mood: 'energetic' | 'chill' | 'party' = 'chill'): void {
    this.pulseTime += deltaTime;
    this.colorShiftTime += deltaTime;

    // Create pulsing effect for colored lights (skip ambient and directional)
    const colorLights = this.lights.slice(1, 4);
    colorLights.forEach((light, i) => {
      if (light instanceof THREE.PointLight) {
        // Different pulse rates for each light
        const pulseRate = 1 + 0.5 * Math.sin(this.pulseTime * (2 + i * 0.3));

        switch (mood) {
          case 'energetic':
            light.intensity = 0.6 * pulseRate;
            break;
          case 'party':
            light.intensity = 0.8 * Math.abs(Math.sin(this.pulseTime * (3 + i)));
            break;
          case 'chill':
          default:
            light.intensity = 0.3 + 0.1 * Math.sin(this.pulseTime * 0.5);
            break;
        }
      }
    });
  }

  setMood(mood: 'energetic' | 'chill' | 'party'): void {
    // This can be expanded to change colors, intensities based on mood
    console.log(`Bar mood set to: ${mood}`);
  }

  dispose(): void {
    this.lights.forEach((light) => {
      this.scene.remove(light);
    });
    this.lights = [];
  }
}

/**
 * Post-processing effects (would require EffectComposer)
 * This is a simplified version that could be used with Vite and Three.js
 */
export class PostProcessingEffects {
  private composer?: any;
  private bloomPass?: any;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.Camera) {
    this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      // Dynamically import post-processing if available
      // @ts-ignore
      const { EffectComposer } = await import('three/examples/jsm/postprocessing/EffectComposer');
      // @ts-ignore
      const { RenderPass } = await import('three/examples/jsm/postprocessing/RenderPass');
      // @ts-ignore
      const { UnrealBloomPass } = await import('three/examples/jsm/postprocessing/UnrealBloomPass');

      // Setup composer
      this.composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(renderPass);

      // Add bloom pass for neon glow effect
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.5, // strength
        0.4, // radius
        0.85 // threshold
      );
      this.composer.addPass(bloomPass);
      this.bloomPass = bloomPass;
    } catch (e) {
      console.warn('Could not load post-processing effects:', e);
    }
  }

  render(): void {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  setBloomStrength(strength: number): void {
    if (this.bloomPass) {
      this.bloomPass.strength = strength;
    }
  }

  dispose(): void {
    if (this.composer) {
      this.composer.dispose();
    }
  }
}
