import * as THREE from 'three';
import { HAND, buildHand, handIndex, plainWrist, type HandBody, type HandShape } from '../models/hands';
import type { Appearance } from '../models/look';

/**
 * One of the player's own hands seen in first person: the same five-finger hand the others see on the body (models/hands.ts),
 * with the forearm in its sleeve behind it. Its group is the hand bone's own frame in metres, so held things are placed exactly as on
 * the body (Sim.hold): right hand fingers along -x, palm towards -y, thumb towards +z; the left hand is its mirror (fingers along +x).
 *
 * It is placed in the camera's frame by where the held thing should be (`grip`), which way the fingers point and which way the palm faces.
 */
export type Side = 'Right' | 'Left';
/** A hand's place in the camera's frame: x to the right, y up, z towards the viewer (forward is -z). */
export interface Place { grip: THREE.Vector3; fingers: THREE.Vector3; palm: THREE.Vector3 }
export const place = (gx: number, gy: number, gz: number, f: [number, number, number], p: [number, number, number]): Place => ({ grip: new THREE.Vector3(gx, gy, gz), fingers: new THREE.Vector3(...f).normalize(), palm: new THREE.Vector3(...p).normalize() });

/** Length of a hand seen this close: an average adult's, in metres. */
const LEN = 0.2;
const BODY: HandBody = { len: LEN, wrist: plainWrist(0.38 * LEN, 0.33 * LEN), fit: 1 };
const BLEND = 0.14;
const m4 = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), o = new THREE.Vector3();
export const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };

export class ViewHand {
  /** The hand bone's frame: held things are added here. */
  readonly bone = new THREE.Group();
  private geo = new THREE.BufferGeometry();
  private shapeNow: HandShape;
  private from = new Float32Array(HAND.verts * 6);
  private to: Float32Array = new Float32Array(HAND.verts * 6);
  private k = 1;
  private mirror: number;

  constructor(readonly side: Side, look: Appearance, shape: HandShape) {
    this.mirror = side === 'Right' ? -1 : 1;
    const ix = handIndex(), idx = new Uint16Array(ix.length);
    // The left hand is mirrored, so its triangles turn the other way.
    for (let i = 0; i < ix.length; i += 3) { idx[i] = ix[i]; idx[i + 1] = ix[i + (side === 'Left' ? 2 : 1)]; idx[i + 2] = ix[i + (side === 'Left' ? 1 : 2)]; }
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HAND.verts * 3), 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(HAND.verts * 3), 3));
    this.shapeNow = shape; this.to = buildHand(BODY, shape); this.write(this.to, null, 1);
    const skin = new THREE.MeshLambertMaterial({ color: look.skin || '#eab38c' });
    const hand = new THREE.Mesh(this.geo, skin);
    // The forearm, back from the wrist towards the elbow (canonical -a), a little wider at the elbow, in its sleeve.
    const sleeveCol = look.outer ? look.outerColor || '#4a4b52' : look.topColor || '#56677a';
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.32, 10).rotateZ(Math.PI / 2).translate(-0.16 - 0.006, 0, 0), new THREE.MeshLambertMaterial({ color: sleeveCol }));
    fore.scale.x = this.mirror; fore.scale.y = 0.88;
    fore.position.set(0, -BODY.wrist.reduce((s, p) => s + p.y, 0) / BODY.wrist.length, BODY.wrist.reduce((s, p) => s + p.z, 0) / BODY.wrist.length);
    this.bone.add(hand, fore);
  }

  /** The shape of the fingers; changes blend over a moment. */
  shape(s: HandShape): void {
    if (s === this.shapeNow) return;
    const P = this.geo.getAttribute('position').array as Float32Array, N = this.geo.getAttribute('normal').array as Float32Array;
    for (let i = 0; i < HAND.verts * 3; i += 3) { this.from[i] = P[i] * this.mirror; this.from[i + 1] = -P[i + 1]; this.from[i + 2] = P[i + 2]; const r = HAND.verts * 3 + i; this.from[r] = N[i] * this.mirror; this.from[r + 1] = -N[i + 1]; this.from[r + 2] = N[i + 2]; }
    this.shapeNow = s; this.to = buildHand(BODY, s); this.k = 0;
  }

  update(dt: number): void {
    if (this.k >= 1) return;
    this.k = Math.min(1, this.k + dt / BLEND);
    this.write(this.to, this.from, ease(this.k));
  }

  /** Puts the hand so that the point `offset` of its own frame (where it holds something) is at `at.grip`, turned as `at` says. */
  put(at: Place, offset: THREE.Vector3): void {
    // Right: x = -fingers, y = -palm, z = thumb = fingers × palm. Left: x = fingers, y = -palm, z = palm × fingers.
    y.copy(at.palm).negate();
    x.copy(at.fingers).addScaledVector(at.palm, -at.fingers.dot(at.palm)).normalize();
    if (this.side === 'Right') x.negate();
    z.crossVectors(x, y).normalize();
    m4.makeBasis(x, y, z);
    this.bone.quaternion.setFromRotationMatrix(m4);
    this.bone.position.copy(at.grip).sub(o.copy(offset).applyQuaternion(this.bone.quaternion));
  }

  private write(to: Float32Array, from: Float32Array | null, k: number): void {
    const P = this.geo.getAttribute('position') as THREE.BufferAttribute, N = this.geo.getAttribute('normal') as THREE.BufferAttribute;
    const pos = P.array as Float32Array, nor = N.array as Float32Array, V = HAND.verts * 3, f = from ?? to, mix = (j: number) => f[j] + (to[j] - f[j]) * k;
    for (let i = 0; i < V; i += 3) {
      pos[i] = mix(i) * this.mirror; pos[i + 1] = -mix(i + 1); pos[i + 2] = mix(i + 2);
      o.set(mix(V + i) * this.mirror, -mix(V + i + 1), mix(V + i + 2)).normalize();
      nor[i] = o.x; nor[i + 1] = o.y; nor[i + 2] = o.z;
    }
    P.needsUpdate = true; N.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }

  dispose(): void {
    this.bone.removeFromParent();
    this.bone.traverse((c) => { const m = c as THREE.Mesh, mat = m.material as THREE.Material | undefined; if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (mat && !mat.userData.shared) mat.dispose(); });
  }
}
