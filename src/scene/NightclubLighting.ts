import * as THREE from 'three';

/**
 * Nightclub-style lighting system with dark ambiance, colored spotlights,
 * and dynamic effects for a lounge atmosphere.
 */
export class NightclubLighting {
  private lights: THREE.Light[] = [];
  private spotlights: THREE.SpotLight[] = [];
  private pointLights: THREE.PointLight[] = [];
  private time = 0;

  constructor(private scene: THREE.Scene) {
    this.setupLighting();
  }

  private setupLighting(): void {
    // Very dim ambient light for dark atmosphere
    const ambient = new THREE.AmbientLight('#1a1530', 0.15);
    this.scene.add(ambient);
    this.lights.push(ambient);

    // Dark blue hemisphere for night atmosphere
    const hemisphere = new THREE.HemisphereLight('#2a2550', '#0a0510', 0.3);
    this.scene.add(hemisphere);
    this.lights.push(hemisphere);

    // Purple/blue spotlights over bar area
    this.addSpotlight(-6, 2.8, -3, 0, 0, -2, '#9d4edd', 1.2, 15, 0.6);
    this.addSpotlight(-2, 2.8, -3, 0, 0, -2, '#5a67d8', 1.0, 15, 0.5);
    this.addSpotlight(2, 2.8, -3, 0, 0, -2, '#d946ef', 0.8, 15, 0.4);

    // Cyan/blue spotlights over seating areas
    this.addSpotlight(-8, 2.6, 2, -6, 0, 2, '#06b6d4', 0.7, 20, 0.5);
    this.addSpotlight(4, 2.6, 2, 6, 0, 2, '#3b82f6', 0.6, 20, 0.5);

    // Red accent lights
    this.addSpotlight(-10, 2.5, -1, -10, 0, 1, '#ef4444', 0.5, 25, 0.7);
    this.addSpotlight(6, 2.5, -1, 6, 0, 1, '#f43f5e', 0.5, 25, 0.7);

    // Point lights for atmosphere
    this.addPointLight(-4, 1.8, -2, '#ff6b9d', 0.8, 4);
    this.addPointLight(0, 1.8, 0, '#5fd4ff', 0.6, 5);
    this.addPointLight(3, 1.8, 2, '#a78bfa', 0.7, 4.5);

    // Dance floor colored lights
    this.addPointLight(-2, 0.1, 1, '#ff00ff', 1.2, 3, true);
    this.addPointLight(1, 0.1, 1, '#00ffff', 1.0, 3, true);
    this.addPointLight(-0.5, 0.1, 3, '#ff0080', 1.1, 3, true);
  }

  private addSpotlight(
    x: number, y: number, z: number,
    tx: number, ty: number, tz: number,
    color: string,
    intensity: number,
    angle: number,
    penumbra: number
  ): void {
    const spotlight = new THREE.SpotLight(color, intensity, 15, THREE.MathUtils.degToRad(angle), penumbra, 1.5);
    spotlight.position.set(x, y, z);
    spotlight.target.position.set(tx, ty, tz);
    spotlight.castShadow = true;
    spotlight.shadow.mapSize.width = 1024;
    spotlight.shadow.mapSize.height = 1024;
    spotlight.shadow.camera.near = 0.5;
    spotlight.shadow.camera.far = 20;
    
    this.scene.add(spotlight);
    this.scene.add(spotlight.target);
    this.spotlights.push(spotlight);
    this.lights.push(spotlight);
  }

  private addPointLight(
    x: number, y: number, z: number,
    color: string,
    intensity: number,
    distance: number,
    animated = false
  ): void {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y, z);
    light.userData.animated = animated;
    light.userData.baseIntensity = intensity;
    light.userData.phase = Math.random() * Math.PI * 2;
    
    this.scene.add(light);
    this.pointLights.push(light);
    this.lights.push(light);
  }

  /**
   * Update dynamic lighting effects
   */
  tick(dt: number): void {
    this.time += dt;

    // Animate point lights on dance floor
    for (const light of this.pointLights) {
      if (light.userData.animated) {
        const phase = light.userData.phase;
        const baseIntensity = light.userData.baseIntensity;
        // Pulse effect
        light.intensity = baseIntensity * (0.6 + 0.4 * Math.sin(this.time * 2 + phase));
      }
    }

    // Subtle spotlight intensity variation
    for (let i = 0; i < this.spotlights.length; i++) {
      const light = this.spotlights[i];
      const baseIntensity = light.userData.baseIntensity || light.intensity;
      if (!light.userData.baseIntensity) light.userData.baseIntensity = baseIntensity;
      
      // Very subtle breathing effect
      const variation = 0.1 * Math.sin(this.time * 0.5 + i * 0.7);
      light.intensity = baseIntensity * (1 + variation);
    }
  }

  /**
   * Add fog for atmospheric haze effect
   */
  addFog(): void {
    this.scene.fog = new THREE.Fog('#0a0515', 5, 25);
  }

  /**
   * Remove fog
   */
  removeFog(): void {
    this.scene.fog = null;
  }

  /**
   * Dispose all lighting
   */
  dispose(): void {
    for (const light of this.lights) {
      this.scene.remove(light);
      if (light instanceof THREE.SpotLight) {
        this.scene.remove(light.target);
      }
    }
    this.lights = [];
    this.spotlights = [];
    this.pointLights = [];
  }
}
