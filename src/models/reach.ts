import * as THREE from 'three';
import type { Person } from './Person';

/**
 * Arms and legs placed on points in the world.
 *
 * The rig rests in a T-pose with every bone's own axes equal to the body's: the arms lie along x (the right arm towards -x), the elbow bends
 * round the forearm's own y, and the hand's fingers point along the arm with the palm down (-y) and the thumb forward (+z). Everything below
 * is built on those facts, so the same code fits every body: no angles tuned to one figure.
 */
export type Side = 'Right' | 'Left';
const e = new THREE.Euler(), from = new THREE.Vector3(), dir = new THREE.Vector3(), want = new THREE.Vector3(), off = new THREE.Vector3();
const world = new THREE.Quaternion(), parent = new THREE.Quaternion(), turn = new THREE.Quaternion(), was = new THREE.Quaternion(), wasFore = new THREE.Quaternion();
const S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), T = new THREE.Vector3(), u = new THREE.Vector3(), pp = new THREE.Vector3();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), L = new THREE.Vector3(), m = new THREE.Matrix4(), poleW = new THREE.Vector3();

export function nearestHand(p: Person, to: THREE.Vector3): Side {
  const far = (s: Side) => p.bones[`${s}Arm`].getWorldPosition(from).distanceTo(to);
  return far('Right') <= far('Left') ? 'Right' : 'Left';
}

/** A direction given in the body's own frame (x to its left, y up, z forward) turned into the world. */
export function bodyDir(p: Person, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(x, y, z).applyQuaternion(p.group.getWorldQuaternion(parent)).normalize();
}
/** A point given in the body's own frame, in metres from a bone, turned into the world. */
export function bodyPoint(p: Person, bone: string, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  p.bones[bone].getWorldPosition(out);
  return out.add(off.set(x, y, z).applyQuaternion(p.group.getWorldQuaternion(parent)));
}

/** Sets a bone's rotation from one in the world, mixing `k` of it into the pose it has now. */
function setWorld(bone: THREE.Bone, q: THREE.Quaternion, k: number): void {
  bone.parent!.getWorldQuaternion(parent).invert();
  const local = parent.multiply(q);
  if (k >= 1) bone.quaternion.copy(local); else bone.quaternion.slerp(local, k);
  bone.updateMatrixWorld(true);
}

/**
 * Puts the wrist on a point in the world with the elbow towards `pole` (a direction in the world, such as down and out to the side).
 * Two bones solved exactly: the shoulder stays, the elbow bends to the right length, and the arm turns so the elbow lies on the pole's side.
 * `k` mixes the result into the current pose, so a hand can ease in and out of a grip.
 */
export function solveArm(p: Person, side: Side, to: THREE.Vector3, pole: THREE.Vector3, k = 1): void {
  if (k <= 0) return;
  const arm = p.bones[`${side}Arm`], fore = p.bones[`${side}ForeArm`], hand = p.bones[`${side}Hand`];
  arm.updateMatrixWorld(true);
  arm.getWorldPosition(S); fore.getWorldPosition(E); hand.getWorldPosition(H);
  const a = S.distanceTo(E), b = E.distanceTo(H);
  u.copy(to).sub(S);
  const d = THREE.MathUtils.clamp(u.length(), Math.abs(a - b) + 1e-3, (a + b) * 0.999);
  u.normalize();
  const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  pp.copy(pole).addScaledVector(u, -pole.dot(u));
  if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0).addScaledVector(u, u.y);
  pp.normalize();
  E.copy(S).addScaledVector(u, a * cosA).addScaledVector(pp, a * sinA);
  T.copy(S).addScaledVector(u, d);
  // Upper arm: its own x along it to the elbow, its own z where the forearm folds to.
  const U = dir.copy(E).sub(S).normalize();
  L.copy(T).sub(E).normalize();
  X.copy(U).multiplyScalar(side === 'Right' ? -1 : 1);
  Z.copy(L).addScaledVector(U, -L.dot(U));
  if (Z.lengthSq() < 1e-8) Z.copy(pp).multiplyScalar(-1);
  Z.normalize(); Y.crossVectors(Z, X);
  world.setFromRotationMatrix(m.makeBasis(X, Y, Z));
  was.copy(arm.quaternion); wasFore.copy(fore.quaternion);
  setWorld(arm, world, 1);
  const bend = Math.acos(THREE.MathUtils.clamp(U.dot(L), -1, 1));
  fore.quaternion.setFromEuler(e.set(0, side === 'Right' ? bend : -bend, 0));
  if (k < 1) { world.copy(arm.quaternion); arm.quaternion.copy(was).slerp(world, k); world.copy(fore.quaternion); fore.quaternion.copy(wasFore).slerp(world, k); }
  arm.updateMatrixWorld(true);
}

/**
 * Turns a hand in the world: `thumb` is where the thumb side points (for a glass held upright, up), `fingers` where the fingers point.
 * The two are squared to each other, thumb first. Without finger bones this is all a hand can do, and it is what makes a held thing sit right.
 */
export function orientHand(p: Person, side: Side, thumb: THREE.Vector3, fingers: THREE.Vector3, k = 1): void {
  if (k <= 0) return;
  const hand = p.bones[`${side}Hand`];
  Z.copy(thumb).normalize();
  X.copy(fingers).addScaledVector(Z, -fingers.dot(Z));
  if (X.lengthSq() < 1e-8) return;
  X.normalize();
  // The palm faces thumb × fingers on the right hand and fingers × thumb on the left; the bone's own y is the back of the hand.
  if (side === 'Right') { Y.crossVectors(Z, X).negate(); X.negate(); } else Y.crossVectors(X, Z).negate();
  world.setFromRotationMatrix(m.makeBasis(X, Y, Z));
  setWorld(hand, world, k);
}

/** Where an elbow goes when nothing says otherwise: down, out to its own side and a little back, as a relaxed arm hangs. */
export function restPole(p: Person, side: Side, out: THREE.Vector3 = poleW): THREE.Vector3 {
  return bodyDir(p, side === 'Right' ? -0.55 : 0.55, -1, -0.25, out);
}

/** Puts a hand on a point in the world (a door handle, a handlebar, a key): the elbow hangs naturally. `k` blends with the current pose. */
export function reach(p: Person, side: Side, to: THREE.Vector3, k: number): void {
  solveArm(p, side, to, restPole(p, side), k);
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
