import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface AssetConfig {
  id: string;
  url: string;
  type: 'model' | 'texture' | 'audio';
  category?: string;
}

export interface LoadProgress {
  loaded: number;
  total: number;
  percentage: number;
  currentAsset: string;
}

/**
 * Manages loading and caching of external assets from polyfork.dev, kenney.nl, etc.
 */
export class AssetManager {
  private cache = new Map<string, any>();
  private loading = new Map<string, Promise<any>>();
  private gltfLoader = new GLTFLoader();
  private textureLoader = new THREE.TextureLoader();
  private audioLoader = new THREE.AudioLoader();

  onProgress?: (progress: LoadProgress) => void;
  onComplete?: () => void;
  onError?: (asset: string, error: Error) => void;

  /**
   * Load a single asset
   */
  async load(config: AssetConfig): Promise<any> {
    // Check cache first
    if (this.cache.has(config.id)) {
      return this.cache.get(config.id);
    }

    // Check if already loading
    if (this.loading.has(config.id)) {
      return this.loading.get(config.id);
    }

    // Start loading
    const promise = this.loadAsset(config);
    this.loading.set(config.id, promise);

    try {
      const asset = await promise;
      this.cache.set(config.id, asset);
      this.loading.delete(config.id);
      return asset;
    } catch (error) {
      this.loading.delete(config.id);
      if (this.onError) {
        this.onError(config.id, error as Error);
      }
      throw error;
    }
  }

  /**
   * Load multiple assets
   */
  async loadBatch(configs: AssetConfig[]): Promise<Map<string, any>> {
    const results = new Map<string, any>();
    let loaded = 0;
    const total = configs.length;

    for (const config of configs) {
      try {
        const asset = await this.load(config);
        results.set(config.id, asset);
        
        loaded++;
        if (this.onProgress) {
          this.onProgress({
            loaded,
            total,
            percentage: (loaded / total) * 100,
            currentAsset: config.id,
          });
        }
      } catch (error) {
        console.error(`Failed to load asset ${config.id}:`, error);
      }
    }

    if (this.onComplete) {
      this.onComplete();
    }

    return results;
  }

  private async loadAsset(config: AssetConfig): Promise<any> {
    switch (config.type) {
      case 'model':
        return this.loadModel(config.url);
      case 'texture':
        return this.loadTexture(config.url);
      case 'audio':
        return this.loadAudio(config.url);
      default:
        throw new Error(`Unknown asset type: ${config.type}`);
    }
  }

  private async loadModel(url: string): Promise<THREE.Group> {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        reject
      );
    });
  }

  private async loadTexture(url: string): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.textureLoader.load(url, resolve, undefined, reject);
    });
  }

  private async loadAudio(url: string): Promise<AudioBuffer> {
    return new Promise((resolve, reject) => {
      this.audioLoader.load(url, resolve, undefined, reject);
    });
  }

  /**
   * Get cached asset
   */
  get(id: string): any | undefined {
    return this.cache.get(id);
  }

  /**
   * Check if asset is cached
   */
  has(id: string): boolean {
    return this.cache.has(id);
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.cache.clear();
    this.loading.clear();
  }

  /**
   * Dispose specific asset
   */
  dispose(id: string): void {
    const asset = this.cache.get(id);
    if (asset) {
      if (asset instanceof THREE.Object3D) {
        asset.traverse((child: THREE.Object3D) => {
          if (child instanceof THREE.Mesh) {
            child.geometry?.dispose();
            if (Array.isArray(child.material)) {
              child.material.forEach(m => m?.dispose());
            } else {
              child.material?.dispose();
            }
          }
        });
      } else if (asset instanceof THREE.Texture) {
        asset.dispose();
      }
      this.cache.delete(id);
    }
  }
}

/**
 * Polyfork.dev asset catalog - commonly used models
 */
export const POLYFORK_ASSETS: AssetConfig[] = [
  // Bottles and glasses
  { id: 'bottle-wine', url: 'https://polyfork.dev/assets/wine-bottle.glb', type: 'model', category: 'bottle' },
  { id: 'bottle-beer', url: 'https://polyfork.dev/assets/beer-bottle.glb', type: 'model', category: 'bottle' },
  { id: 'glass-wine', url: 'https://polyfork.dev/assets/wine-glass.glb', type: 'model', category: 'glass' },
  { id: 'glass-beer', url: 'https://polyfork.dev/assets/beer-mug.glb', type: 'model', category: 'glass' },
  { id: 'glass-cocktail', url: 'https://polyfork.dev/assets/cocktail-glass.glb', type: 'model', category: 'glass' },
  
  // Hats and accessories
  { id: 'hat-fedora', url: 'https://polyfork.dev/assets/fedora.glb', type: 'model', category: 'hat' },
  { id: 'hat-cap', url: 'https://polyfork.dev/assets/baseball-cap.glb', type: 'model', category: 'hat' },
  { id: 'hat-beanie', url: 'https://polyfork.dev/assets/beanie.glb', type: 'model', category: 'hat' },
  { id: 'hat-tophat', url: 'https://polyfork.dev/assets/top-hat.glb', type: 'model', category: 'hat' },
  
  // Furniture additions
  { id: 'plant-pot', url: 'https://polyfork.dev/assets/potted-plant.glb', type: 'model', category: 'decor' },
  { id: 'plant-cactus', url: 'https://polyfork.dev/assets/cactus.glb', type: 'model', category: 'decor' },
  { id: 'lamp-table', url: 'https://polyfork.dev/assets/table-lamp.glb', type: 'model', category: 'lighting' },
  { id: 'lamp-floor', url: 'https://polyfork.dev/assets/floor-lamp.glb', type: 'model', category: 'lighting' },
  
  // Bar equipment
  { id: 'shaker', url: 'https://polyfork.dev/assets/cocktail-shaker.glb', type: 'model', category: 'equipment' },
  { id: 'ice-bucket', url: 'https://polyfork.dev/assets/ice-bucket.glb', type: 'model', category: 'equipment' },
  { id: 'tray', url: 'https://polyfork.dev/assets/serving-tray.glb', type: 'model', category: 'equipment' },
  
  // Food items
  { id: 'food-pizza', url: 'https://polyfork.dev/assets/pizza.glb', type: 'model', category: 'food' },
  { id: 'food-burger', url: 'https://polyfork.dev/assets/burger.glb', type: 'model', category: 'food' },
  { id: 'food-fries', url: 'https://polyfork.dev/assets/fries.glb', type: 'model', category: 'food' },
];

/**
 * Kenney texture asset list
 */
export const KENNEY_TEXTURES: AssetConfig[] = [
  { id: 'texture-brick-wall', url: 'textures/kenney/brick_wall.png', type: 'texture', category: 'wall' },
  { id: 'texture-wood-floor', url: 'textures/kenney/wood_floor.png', type: 'texture', category: 'floor' },
  { id: 'texture-stone', url: 'textures/kenney/stone.png', type: 'texture', category: 'wall' },
  { id: 'texture-metal', url: 'textures/kenney/metal.png', type: 'texture', category: 'metal' },
  { id: 'texture-fabric', url: 'textures/kenney/fabric.png', type: 'texture', category: 'fabric' },
  { id: 'texture-carpet', url: 'textures/kenney/carpet.png', type: 'texture', category: 'floor' },
];

/**
 * Global asset manager instance
 */
export const globalAssetManager = new AssetManager();
