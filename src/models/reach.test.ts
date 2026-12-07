import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SIP_SECONDS, sipReach, sipTilt } from './gesture';
import type { Person } from './Person';
import { orientHand, solveArm } from './reach';

/** A bare rig shaped like the real one (T-pose, arms along x): enough for the arm solver, which only reads bones and the body's frame. */
function rig(yaw = 0): Person {
  const group = new THREE.Group(), bones: Record<string, THREE.Bone> = {};
  const bone = (name: string, parent: THREE.Object3D, x: number, y: number, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones[name] = b; return b; };
  const hips = bone('Hips', group, 0, 0.9), chest = bone('Spine2', hips, 0, 0.35);
  for (const [side, s] of [['Right', -1], ['Left', 1]] as const) {
    const sh = bone(`${side}Shoulder`, chest, s * 0.05, 0.05), arm = bone(`${side}Arm`, sh, s * 0.11, 0), fore = bone(`${side}ForeArm`, arm, s * 0.25, 0);
    bone(`${side}Hand`, fore, s * 0.18, 0);
  }
  group.rotation.y = yaw; group.updateMatrixWorld(true);
  return { group, bones, fit: 1 } as unknown as Person;
}
const at = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());

test('the arm solver puts the wrist on the target, the elbow on the side of the pole, for any facing', () => {
  for (const yaw of [0, 1.1, -2.4]) {
    const p = rig(yaw), turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
    const shoulder = at(p.bones.RightArm);
    // In front of the chest, a little to the right, within reach.
    const target = shoulder.clone().add(new THREE.Vector3(0.05, -0.2, 0.28).applyQuaternion(turn));
    const pole = new THREE.Vector3(-0.6, -1, -0.2).applyQuaternion(turn).normalize();
    solveArm(p, 'Right', target, pole);
    p.group.updateMatrixWorld(true);
    assert.ok(at(p.bones.RightHand).distanceTo(target) < 1e-3, `wrist reaches the target (yaw ${yaw})`);
    const elbow = at(p.bones.RightForeArm), mid = shoulder.clone().lerp(target, 0.5);
    assert.ok(elbow.clone().sub(mid).dot(pole) > 0.02, 'the elbow bends towards the pole');
  }
});

test('a target out of reach stretches the arm towards it without flipping', () => {
  const p = rig(), shoulder = at(p.bones.RightArm), target = shoulder.clone().add(new THREE.Vector3(0, 0, 2));
  solveArm(p, 'Right', target, new THREE.Vector3(0, -1, 0));
  p.group.updateMatrixWorld(true);
  const hand = at(p.bones.RightHand);
  assert.ok(hand.z > shoulder.z + 0.4, 'the hand goes forward');
  assert.ok(Math.abs(hand.y - shoulder.y) < 0.02, 'level with the shoulder');
});

test('a hand turned with thumb up and fingers forward holds a glass upright, on both sides', () => {
  for (const side of ['Right', 'Left'] as const) {
    const p = rig(0.7), up = new THREE.Vector3(0, 1, 0), forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, 0.7);
    orientHand(p, side, up, forward);
    const q = p.bones[`${side}Hand`].getWorldQuaternion(new THREE.Quaternion());
    const thumb = new THREE.Vector3(0, 0, 1).applyQuaternion(q), fingers = new THREE.Vector3(side === 'Right' ? -1 : 1, 0, 0).applyQuaternion(q);
    assert.ok(thumb.dot(up) > 0.999, `${side} thumb points up`);
    assert.ok(fingers.dot(forward) > 0.999, `${side} fingers point forward`);
  }
});

test('a sip goes up, tips while at the lips, and ends where it began', () => {
  assert.equal(sipReach(0), 0); assert.equal(sipTilt(0), 0);
  assert.ok(sipReach(SIP_SECONDS) < 1e-6 && sipTilt(SIP_SECONDS) < 1e-6, 'back down at the end');
  assert.equal(sipReach(0.8), 1);
  assert.ok(sipTilt(0.2) === 0 && sipTilt(0.45) > 0, 'the glass tips only as it nears the lips');
  assert.ok(sipTilt(1.0) > sipTilt(0.55), 'it tips further while drinking');
  // Smooth: no step bigger than a small share between two frames.
  for (let t = 0; t < SIP_SECONDS; t += 1 / 60) {
    assert.ok(Math.abs(sipReach(t + 1 / 60) - sipReach(t)) < 0.1, `reach is smooth at ${t.toFixed(2)}`);
    assert.ok(Math.abs(sipTilt(t + 1 / 60) - sipTilt(t)) < 0.1, `tilt is smooth at ${t.toFixed(2)}`);
  }
});
