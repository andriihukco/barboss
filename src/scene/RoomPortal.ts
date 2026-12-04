import * as THREE from 'three';
import { type RoomType } from '../game/rooms';

/**
 * Room portals/doors for navigation between rooms
 * Visual markers that allow players to enter different rooms
 */
export interface PortalConfig {
  position: { x: number; z: number };
  targetRoom: RoomType;
  label: string;
  yaw?: number;
  size?: { w: number; h: number; d: number };
}

export class RoomPortal {
  private mesh: THREE.Mesh;
  private label: THREE.Sprite;
  public targetRoom: RoomType;
  public position: THREE.Vector3;

  constructor(config: PortalConfig) {
    this.targetRoom = config.targetRoom;
    this.position = new THREE.Vector3(config.position.x, 0, config.position.z);

    // Create door frame
    const doorWidth = config.size?.w ?? 1.2;
    const doorHeight = config.size?.h ?? 2.4;
    const doorDepth = config.size?.d ?? 0.3;

    const geometry = new THREE.BoxGeometry(doorWidth, doorHeight, doorDepth);
    const material = new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.6,
      metalness: 0.3,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(this.position);
    this.mesh.position.y = doorHeight / 2;
    if (config.yaw) this.mesh.rotation.y = config.yaw;
    this.mesh.userData = {
      isPortal: true,
      targetRoom: config.targetRoom,
      label: config.label,
    };

    // Add label sprite above door
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.label, 128, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
    this.label = new THREE.Sprite(spriteMaterial);
    this.label.position.copy(this.position);
    this.label.position.y = doorHeight + 0.5;
    this.label.scale.set(2, 1, 1);
  }

  getMesh(): THREE.Mesh {
    return this.mesh;
  }

  getLabel(): THREE.Sprite {
    return this.label;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    if (this.mesh.material instanceof THREE.Material) {
      this.mesh.material.dispose();
    }
    if (this.label.material instanceof THREE.Material) {
      this.label.material.dispose();
    }
    if (this.label.material.map) {
      this.label.material.map.dispose();
    }
  }
}

/**
 * Portal manager - handles all room portals in the bar
 */
export class PortalManager {
  private portals: Map<RoomType, RoomPortal> = new Map();
  private group: THREE.Group;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'portals';
    scene.add(this.group);
  }

  /**
   * Add a portal to the bar
   */
  addPortal(config: PortalConfig): RoomPortal {
    const portal = new RoomPortal(config);
    this.portals.set(config.targetRoom, portal);
    this.group.add(portal.getMesh());
    this.group.add(portal.getLabel());
    return portal;
  }

  /**
   * Get portal for a room
   */
  getPortal(roomType: RoomType): RoomPortal | undefined {
    return this.portals.get(roomType);
  }

  /**
   * Check if a point is on a portal
   */
  checkPortalCollision(point: THREE.Vector3, maxDistance: number = 1): RoomType | null {
    for (const [roomType, portal] of this.portals) {
      const distance = point.distanceTo(portal.position);
      if (distance < maxDistance) {
        return roomType;
      }
    }
    return null;
  }

  /**
   * Dispose all portals
   */
  dispose(): void {
    this.portals.forEach((portal) => portal.dispose());
    this.portals.clear();
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
        this.group.remove(child);
      }
    });
  }
}
