import * as THREE from 'three';

/** An ad counts as seen after two seconds in front of the camera, close enough to read. */
export class AdWatcher {
  /** Seconds each ad has been in view, and which ones were already reported. */
  private look = new Map<number, number>();
  private seen = new Set<number>();
  private frustum = new THREE.Frustum();
  private mat = new THREE.Matrix4();
  private at = new THREE.Vector3();
  private to = new THREE.Vector3();

  update(dt: number, camera: THREE.Camera, ads: THREE.Object3D[], onSeen: (slot: number) => void): void {
    this.mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.mat);
    for (const m of ads) {
      const slot = m.userData.slot as number; if (this.seen.has(slot) || !m.visible) continue;
      m.getWorldPosition(this.at); this.to.copy(this.at).sub(camera.position);
      const d = this.to.length(), facing = Math.sin(m.rotation.y) * this.to.x + Math.cos(m.rotation.y) * this.to.z < 0;
      if (d < 10 && facing && this.frustum.containsPoint(this.at)) {
        const t = (this.look.get(slot) ?? 0) + dt; this.look.set(slot, t);
        if (t > 2) { this.seen.add(slot); onSeen(slot); }
      }
    }
  }
}
