import type { Decorator } from '@storybook/react-vite';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** A small moving bar behind every story, so glass and contrast are judged the way players see them. `parameters.scene: false` turns it off. */
function Scene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!, renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
    scene.background = new THREE.Color('#2a1712'); camera.position.set(0, 1.8, 6); camera.lookAt(0, 1, 0);
    const box = new THREE.BoxGeometry(), group = new THREE.Group(), add = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = false) => {
      const m = new THREE.Mesh(box, glow ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshLambertMaterial({ color: hex })); m.position.set(x, y, z); m.scale.set(w, h, d); group.add(m);
    };
    add('#5a3624', 0, -0.05, 0, 14, 0.1, 10); add('#7d4527', 0, 0.55, -1, 7, 1.1, 0.8); add('#e9c98a', 0, 2.6, -3, 5, 0.12, 0.1, true);
    ['#b3123d', '#3f7d3a', '#e2a93b', '#8fc6ea', '#f4f0e6'].forEach((c, i) => add(c, i * 1.1 - 2.2, 1.4, -1, 0.22, 0.6, 0.22));
    scene.add(group, new THREE.HemisphereLight('#fff3e0', '#5a3624', 2.5));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setAnimationLoop((t) => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w && h && (el.width !== w || el.height !== h)) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      if (!still) group.rotation.y = Math.sin(t / 4000) * 0.25;
      renderer.render(scene, camera);
    });
    return () => { renderer.setAnimationLoop(null); group.children.forEach((m) => ((m as THREE.Mesh).material as THREE.Material).dispose()); box.dispose(); renderer.dispose(); };
  }, []);
  return <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}

export const overScene: Decorator = (Story, { parameters }) => (
  <div style={{ position: 'relative', height: '100dvh', overflow: 'hidden' }}>
    {parameters.scene !== false && <Scene />}
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 24 }}><Story /></div>
  </div>
);
