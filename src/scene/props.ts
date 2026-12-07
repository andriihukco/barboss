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
