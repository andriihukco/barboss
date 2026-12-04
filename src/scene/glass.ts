import * as THREE from 'three';
import type { Cocktail } from '../game/content';

const glass = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 });
/** Simple glass in the same blocky style as everything else. */
export function glassMesh(c: Pick<Cocktail, 'color' | 'glass'>): THREE.Group {
  const g = new THREE.Group(), [r, h, y] = c.glass === 'coupe' ? [0.05, 0.05, 0.09] : c.glass === 'highball' ? [0.033, 0.14, 0.07] : [0.042, 0.085, 0.043];
  const low = c.glass === 'coupe' ? 0.35 : 0.88;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * low, h, 8, 1, true), glass), drink = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * low * 0.88, h * 0.75, 8), new THREE.MeshLambertMaterial({ color: c.color }));
  body.position.y = y; drink.position.y = y - h * 0.08; g.add(body, drink);
  if (c.glass === 'coupe') { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.03, 0.065, 8), glass); s.position.y = 0.032; g.add(s); }
  return g;
}
