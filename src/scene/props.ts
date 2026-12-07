import * as THREE from 'three';

/** Small things a person holds. Their geometry and materials are made once and shared by every hand, so letting go of one frees nothing and leaks nothing. */
const cig = { paper: new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6), ember: new THREE.SphereGeometry(0.011, 6, 5), white: new THREE.MeshBasicMaterial({ color: '#f4efe4' }), glow: new THREE.MeshBasicMaterial({ color: '#ff6a1f' }) };
const snow = { ball: new THREE.SphereGeometry(0.085, 10, 8), white: new THREE.MeshBasicMaterial({ color: '#ffffff' }) };
for (const o of [...Object.values(cig), ...Object.values(snow)]) o.userData.shared = true;

export function cigarette(): THREE.Group {
  const g = new THREE.Group(), c = new THREE.Mesh(cig.paper, cig.white), e = new THREE.Mesh(cig.ember, cig.glow);
  c.rotation.x = e.rotation.x = Math.PI / 2; c.position.z = 0.05; e.position.z = 0.1; g.add(c, e);
  return g;
}
export const snowball = (): THREE.Mesh => new THREE.Mesh(snow.ball, snow.white);

/** The hero's phone: a dark slab whose screen is unlit-bright, so it reads as light in the hand. Long side along the fingers, screen facing +y of the hand. */
const ph = { body: new THREE.BoxGeometry(0.15, 0.012, 0.075), face: new THREE.PlaneGeometry(0.138, 0.064), dark: new THREE.MeshBasicMaterial({ color: '#15151a' }), lit: new THREE.MeshBasicMaterial({ color: '#bfe0ff' }) };
for (const o of Object.values(ph)) o.userData.shared = true;
export function phoneMesh(): THREE.Group {
  const g = new THREE.Group(), b = new THREE.Mesh(ph.body, ph.dark), f = new THREE.Mesh(ph.face, ph.lit);
  f.rotation.x = -Math.PI / 2; f.position.y = 0.0066; g.add(b, f);
  return g;
}
