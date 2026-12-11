import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { Builder, solidMaterial } from './build';

export interface TvSet { root: THREE.Group; update(dt: number): void; /** A live picture shows through the glass from behind the canvas; the worn tape is hidden. */ live(on: boolean): void }
const CALM = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** An old wooden television on a low stand. Its screen shows a worn tape: snow, a rolling bar and the channel's name. It faces -z. */
export function tvSet(pack: Pack): TvSet {
  const root = new THREE.Group(), b = new Builder(pack, solidMaterial);
  b.box('#4a2f20', 1.36, 0.46, 0.5, 0, 0.23, 0); b.box('#c79a4e', 1.1, 0.02, 0.02, 0, 0.3, -0.26);
  b.box('#6b4228', 1.26, 0.84, 0.42, 0, 0.9, 0.02); b.box('#2a1b12', 0.94, 0.7, 0.02, -0.12, 0.9, -0.19);
  for (const y of [1.1, 0.94]) b.box('#d8d2c4', 0.09, 0.09, 0.05, 0.5, y, -0.2);
  for (let i = 0; i < 5; i++) b.box('#1a110b', 0.18, 0.015, 0.02, 0.5, 0.6 + i * 0.045, -0.2);
  // Rabbit ears.
  b.rod('#cfd3da', [-0.1, 1.32, 0.05], [-0.45, 1.75, 0.05], 0.008); b.rod('#cfd3da', [0.1, 1.32, 0.05], [0.4, 1.78, 0.05], 0.008);
  b.build(root, false);
  const c = document.createElement('canvas'); c.width = 128; c.height = 96; const x = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.62), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(-0.12, 0.9, -0.205); screen.rotation.y = Math.PI; root.add(screen);
  // A live picture is a page layer behind the canvas: the glass is cut out of the canvas (it writes nothing, not even opacity), so people and furniture in front of the set stay in front of the picture.
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.62), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor }));
  hole.position.copy(screen.position); hole.rotation.copy(screen.rotation); hole.visible = false; root.add(hole);
  let wait = 0, roll = 0, lit = false;
  const draw = () => {
    x.fillStyle = '#1b2433'; x.fillRect(0, 0, 128, 96);
    for (let i = 0; i < 420; i++) { const v = 90 + Math.random() * 150; x.fillStyle = `rgb(${v},${v},${v + 12})`; x.fillRect(Math.random() * 128, Math.random() * 96, 1 + Math.random() * 3, 1); }
    roll = (roll + 7) % 120; x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, roll - 12, 128, 10);
    x.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 96; y += 3) x.fillRect(0, y, 128, 1);
    x.font = '900 14px monospace'; x.fillStyle = '#ff4fa0'; x.fillText('РЕКЛАМА', 9, 20); x.fillStyle = '#4ff0ff'; x.fillText('РЕКЛАМА', 7, 20);
    tex.needsUpdate = true;
  };
  draw();
  // Eight pictures a second is how a bad tape looks anyway; with reduced motion the picture stands still.
  return { root, live: (on) => { lit = on; hole.visible = on; screen.visible = !on; if (!on) draw(); }, update: (dt) => { if (lit || (wait -= dt) > 0 || CALM()) return; wait = 0.125; draw(); } };
}
