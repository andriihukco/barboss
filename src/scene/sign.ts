import * as THREE from 'three';

/** A sign drawn on a canvas, for the entrance room. */
export function sign(text: string, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = '#2b2116'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#ffe9a8'; g.font = `700 ${Math.round(c.height * 0.5)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
}
