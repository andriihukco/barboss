import * as THREE from 'three';

/** Heaven's skies, loaded after the first screen: over the upper floor, and over the maze behind the cellar's mirror. */

/** The sky over the upper floor: an open-ended dome of pale blue (no bottom, so it never covers the floor) and low-poly clouds drifting nowhere. */
export function heavenSky(HEIGHT: number): THREE.Group {
  const g = new THREE.Group(), sky = new THREE.MeshBasicMaterial({ color: '#cfe8ff', side: THREE.BackSide, fog: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 16, 24, 1, true), sky); wall.position.set(0, HEIGHT - 0.3 + 8, -4.75); g.add(wall);
  const top = new THREE.Mesh(new THREE.CircleGeometry(26, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b9ddff', fog: false })); top.position.set(0, HEIGHT - 0.3 + 16, -4.75); g.add(top);
  const puff = new THREE.IcosahedronGeometry(1, 0), white = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), soft = new THREE.MeshBasicMaterial({ color: '#eef3fb', fog: false });
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, r = 3 + rnd() * 15, x = Math.cos(a) * r, z = -4.75 + Math.sin(a) * r, y = HEIGHT + 2.2 + rnd() * 3.5;
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(puff, k % 2 ? soft : white), sz = 0.7 + rnd() * 0.9;
      m.scale.set(sz * 1.5, sz * 0.75, sz * 1.2); m.position.set(x + (k - 1.5) * 0.9, y + rnd() * 0.3, z + (rnd() - 0.5) * 0.8); g.add(m);
    }
  }
  return g;
}

/** A pale sky lid and soft low-poly clouds, `y` the height of the rooms' tops below them: heaven's ceiling. */
export function skyClouds(y: number): THREE.Group {
  const g = new THREE.Group(), lid = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b9ddff', fog: false }));
  lid.position.y = y + 14; g.add(lid);
  const puff = new THREE.IcosahedronGeometry(1, 0), white = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), soft = new THREE.MeshBasicMaterial({ color: '#eef4fc', fog: false });
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2, r = 2 + rnd() * 22, x = Math.cos(a) * r, z = Math.sin(a) * r, cy = y + 2.5 + rnd() * 5;
    for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(puff, k % 2 ? soft : white), sz = 0.8 + rnd(); m.scale.set(sz * 1.6, sz * 0.7, sz * 1.2); m.position.set(x + (k - 1.5), cy + rnd() * 0.3, z + (rnd() - 0.5)); g.add(m); }
  }
  return g;
}
