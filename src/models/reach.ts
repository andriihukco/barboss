import * as THREE from 'three';
import type { Person } from './Person';

export type Side = 'Right' | 'Left';
const e = new THREE.Euler(), from = new THREE.Vector3(), dir = new THREE.Vector3(), want = new THREE.Vector3();
const armWas = new THREE.Quaternion(), foreWas = new THREE.Quaternion(), turn = new THREE.Quaternion(), world = new THREE.Quaternion(), parent = new THREE.Quaternion();

export function nearestHand(p: Person, to: THREE.Vector3): Side {
  const far = (s: Side) => p.bones[`${s}Arm`].getWorldPosition(from).distanceTo(to);
  return far('Right') <= far('Left') ? 'Right' : 'Left';
}
/** Puts a foot on a point in the world, knee forward. */
export function tread(p: Person, side: Side, to: THREE.Vector3): void {
  const up = p.bones[`${side}UpLeg`], low = p.bones[`${side}Leg`], foot = p.bones[`${side}Foot`];
  up.getWorldPosition(from);
  const a = low.position.length(), b = foot.position.length(), d = Math.min(from.distanceTo(to), (a + b) * 0.995);
  up.quaternion.setFromEuler(e.set(-0.9, 0, 0));
  low.quaternion.setFromEuler(e.set(Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)), 0, 0));
  foot.getWorldPosition(dir).sub(from).normalize();
  turn.setFromUnitVectors(dir, want.copy(to).sub(from).normalize());
  up.getWorldQuaternion(world); up.parent!.getWorldQuaternion(parent).invert();
  up.quaternion.copy(world.premultiply(turn).premultiply(parent));
}
/** Puts a hand on a point in the world: bends the elbow to the right length, then aims the whole arm. `k` blends with the current pose. */
export function reach(p: Person, side: Side, to: THREE.Vector3, k: number): void {
  const arm = p.bones[`${side}Arm`], fore = p.bones[`${side}ForeArm`], hand = p.bones[`${side}Hand`], s = side === 'Right' ? 1 : -1;
  armWas.copy(arm.quaternion); foreWas.copy(fore.quaternion);
  arm.quaternion.setFromEuler(e.set(-0.8, 0, 1.2 * s));
  arm.getWorldPosition(from);
  const a = fore.position.length(), b = hand.position.length(), d = Math.min(from.distanceTo(to), (a + b) * 0.995);
  const bend = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  fore.quaternion.setFromEuler(e.set(0, bend * s, 0));
  hand.getWorldPosition(dir).sub(from).normalize();
  turn.setFromUnitVectors(dir, want.copy(to).sub(from).normalize());
  arm.getWorldQuaternion(world); arm.parent!.getWorldQuaternion(parent).invert();
  world.premultiply(turn).premultiply(parent);
  arm.quaternion.copy(armWas).slerp(world, k);
  world.copy(fore.quaternion); fore.quaternion.copy(foreWas).slerp(world, k);
}
