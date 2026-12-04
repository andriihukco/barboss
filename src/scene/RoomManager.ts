import * as THREE from 'three';
import { ALL_ROOMS, type RoomConfig, type RoomType } from '../game/rooms';
import type { Pack } from '../models/pack';

/**
 * Manages dynamic room loading and unloading
 * Handles asset instantiation from Polymolly packs
 */
export class RoomManager {
  private rooms = new Map<RoomType, THREE.Group>();
  private currentRoom: RoomType | null = null;

  constructor(private scene: THREE.Scene, _pack: Pack) {}

  /**
   * Load a room into the scene
   */
  async loadRoom(roomType: RoomType): Promise<THREE.Group> {
    // Check if already loaded
    if (this.rooms.has(roomType)) {
      return this.rooms.get(roomType)!;
    }

    const roomConfig = ALL_ROOMS[roomType];
    const roomGroup = new THREE.Group();
    roomGroup.name = `room-${roomType}`;

    // Load all assets from the room config
    for (const asset of roomConfig.assets) {
      try {
        const mesh = this.createAssetMesh(asset);
        mesh.position.set(asset.x, asset.y ?? 0, asset.z);
        if (asset.yaw) mesh.rotation.y = asset.yaw;
        if (asset.scale) mesh.scale.multiplyScalar(asset.scale);
        roomGroup.add(mesh);
      } catch (e) {
        console.warn(`Failed to load asset ${asset.model}:`, e);
      }
    }

    this.rooms.set(roomType, roomGroup);
    return roomGroup;
  }

  /**
   * Create a THREE.Mesh from a Polymolly asset
   */
  private createAssetMesh(asset: any): THREE.Mesh {
    // For now, create placeholder meshes
    // In production, these would load from actual Polymolly models
    const geometry = this.createGeometryForModel(asset.model);
    const material = new THREE.MeshStandardMaterial({
      color: 0x888888,
      roughness: 0.8,
      metalness: 0.1,
    });

    const mesh = new THREE.Mesh(geometry, material);
    return mesh;
  }

  /**
   * Create basic geometry based on model type
   * This would be replaced with actual Polymolly model loading
   */
  private createGeometryForModel(modelName: string): THREE.BufferGeometry {
    // Map common model names to basic geometries for now
    const models: Record<string, () => THREE.BufferGeometry> = {
      'pool-table': () => new THREE.BoxGeometry(2.25, 0.8, 1.3),
      'air-hockey-table': () => new THREE.BoxGeometry(1.22, 0.8, 2.38),
      'arcade-cabinet': () => new THREE.BoxGeometry(0.6, 1.8, 0.6),
      'claw-crane': () => new THREE.BoxGeometry(0.95, 2, 1),
      'pinball-machine': () => new THREE.BoxGeometry(0.78, 1.5, 1.4),
      'foosball-table': () => new THREE.BoxGeometry(1.47, 0.9, 1.35),
      'bar-counter': () => new THREE.BoxGeometry(3.08, 0.9, 0.76),
      'kitchen-stove': () => new THREE.BoxGeometry(0.6, 0.9, 0.6),
      'kitchen-fridge': () => new THREE.BoxGeometry(0.7, 1.8, 0.65),
      'kitchen-sink': () => new THREE.BoxGeometry(0.8, 0.9, 0.5),
      'dining-table': () => new THREE.BoxGeometry(1, 0.75, 0.6),
      'shelves-kitchen': () => new THREE.BoxGeometry(1.5, 1.8, 0.4),
      'storage-shelves': () => new THREE.BoxGeometry(1.68, 1.8, 0.44),
      'vending-machine': () => new THREE.BoxGeometry(0.9, 1.6, 0.84),
      'table-lamp': () => new THREE.BoxGeometry(0.3, 1.2, 0.3),
      'neon-sign': () => new THREE.BoxGeometry(1.5, 0.3, 0.1),
      'prize-counter': () => new THREE.BoxGeometry(1.5, 1, 0.5),
      'stool': () => new THREE.BoxGeometry(0.34, 0.76, 0.34),
    };

    const factory = models[modelName];
    return factory ? factory() : new THREE.BoxGeometry(0.5, 0.5, 0.5);
  }

  /**
   * Transition between rooms
   */
  async enterRoom(roomType: RoomType): Promise<void> {
    // Unload current room if exists
    if (this.currentRoom && this.rooms.has(this.currentRoom)) {
      const oldRoom = this.rooms.get(this.currentRoom);
      if (oldRoom) this.scene.remove(oldRoom);
    }

    // Load and show new room
    const newRoom = await this.loadRoom(roomType);
    this.scene.add(newRoom);
    this.currentRoom = roomType;
  }

  /**
   * Get the current room config
   */
  getCurrentRoomConfig(): RoomConfig | null {
    return this.currentRoom ? ALL_ROOMS[this.currentRoom] : null;
  }

  /**
   * Get a specific room config
   */
  getRoomConfig(roomType: RoomType): RoomConfig {
    return ALL_ROOMS[roomType];
  }

  /**
   * Dispose all rooms
   */
  dispose(): void {
    this.rooms.forEach((room) => {
      room.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      this.scene.remove(room);
    });
    this.rooms.clear();
  }
}

// Re-export types for convenience
export type { RoomType, RoomConfig };
