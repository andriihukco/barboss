import * as THREE from 'three';
import type { Builder } from './build';

/** The seat in front of a grand piano: where the player sits down to play. It is 1.55 m from the piano's middle, the same place as the play spot. */
export function pianoBench(b: Builder, p: { x: number; z: number; yaw: number; y?: number }): void {
  const n = Math.sin(p.yaw), c = Math.cos(p.yaw), at = (across: number, along: number) => [p.x + n * along + c * across, p.z + c * along - n * across] as const;
  const part = (color: string, w: number, h: number, d: number, across: number, along: number, y: number) => {
    const [x, z] = at(across, along);
    b.add(new THREE.BoxGeometry(w, h, d).rotateY(p.yaw).translate(x, (p.y ?? 0) + y, z), color);
  };
  part('#2a1810', 0.92, 0.07, 0.36, 0, 1.55, 0.4);
  part('#7a1f2b', 0.84, 0.06, 0.3, 0, 1.55, 0.465);
  for (const s of [-0.4, 0.4]) for (const d of [-0.14, 0.14]) part('#2a1810', 0.05, 0.38, 0.05, s, 1.55 + d, 0.19);
}
