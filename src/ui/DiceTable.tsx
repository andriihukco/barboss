import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lightStudio } from '../scene/studio';
import { knock } from './sound';

/** Opposite faces add up to seven. Order: +x, -x, +y, -y, +z, -z. */
const FACES = [3, 4, 1, 6, 2, 5], UP = new THREE.Vector3(0, 1, 0), SIZE = 0.62;
const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => new THREE.Vector3(...n));
const DOTS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function face(n: number, body: string, dot: string): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = 128;
  const c = el.getContext('2d')!; c.fillStyle = body; c.fillRect(0, 0, 128, 128);
  for (const i of DOTS[n]) { const x = 34 + (i % 3) * 30, y = 34 + Math.floor(i / 3) * 30; c.fillStyle = dot; c.beginPath(); c.arc(x, y, 11.5, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Two dice that give this sum. */
const split = (sum: number): number[] => { const lo = Math.max(1, sum - 6), hi = Math.min(6, sum - 1), a = lo + Math.floor(Math.random() * (hi - lo + 1)); return [a, sum - a]; };
/** A sum is split into two random faces; exact faces are shown as they are. A side left out stays where it lies. */
export interface Roll { mine?: number | number[]; house?: number | number[] }
const pair = (v: number | number[] | undefined) => (v === undefined ? null : Array.isArray(v) ? v : split(v));

/** Four real dice on a felt tray: red for the player, ivory for the rival. */
export function DiceTable({ roll, onRest }: { roll: Roll | null; onRest: () => void }) {
  const ref = useRef<HTMLDivElement>(null), toss = useRef<(r: Roll) => void>(() => undefined), rest = useRef(onRest);
  rest.current = onRest;
  useEffect(() => {
    const el = ref.current!, r = new THREE.WebGLRenderer({ alpha: true, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.shadowMap.enabled = true; r.domElement.className = 'absolute inset-0'; el.append(r.domElement);
    lightStudio(r, scene);
    // From above; on a tall screen the tray lies along it, and the camera steps back until all of it is in view.
    const fit = () => { const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), tall = h > w, far = tall ? Math.max(1.62, h / w) : Math.max(1, (1.62 * h) / w); r.setSize(w, h); cam.aspect = w / h; cam.position.set(tall ? -1.9 * far : 0, 7.6 * far, tall ? 0.05 : 1.9 * far); cam.lookAt(0, 0, 0.05); cam.updateProjectionMatrix(); r.render(scene, cam); };
    const lamp = new THREE.SpotLight('#ffe2b0', 60, 14, 0.7, 0.6); lamp.position.set(1.5, 6, 1); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.radius = 5; scene.add(lamp);
    const felt = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.1, 2.9).translate(0, -0.05, 0), new THREE.MeshStandardMaterial({ color: '#1f5a40', roughness: 1, envMapIntensity: 0.4 })); felt.receiveShadow = true; scene.add(felt);
    const wood = new THREE.MeshPhysicalMaterial({ color: '#5b3018', roughness: 0.4, clearcoat: 0.6 });
    for (const [w, d, x, z] of [[5.1, 0.2, 0, 1.55], [5.1, 0.2, 0, -1.55], [0.2, 2.9, 2.45, 0], [0.2, 2.9, -2.45, 0]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(w, 0.42, d, 3, 0.06), wood); b.position.set(x, 0.1, z); b.castShadow = b.receiveShadow = true; scene.add(b); }
    const dice = [0, 1, 2, 3].map((i) => {
      const mine = i < 2, m = new THREE.Mesh(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 5, 0.08), FACES.map((n) => new THREE.MeshPhysicalMaterial({ map: face(n, mine ? '#b3123d' : '#f3ead6', mine ? '#fff7ea' : '#2a1712'), roughness: 0.22, clearcoat: 0.8 })));
      m.castShadow = m.receiveShadow = true; scene.add(m);
      return { m, from: new THREE.Vector3(), to: new THREE.Vector3((mine ? -1.15 : 1.15) + (i % 2 ? 0.45 : -0.45), SIZE / 2, i % 2 ? 0.35 : -0.3), q: new THREE.Quaternion(), axis: new THREE.Vector3(), spin: 0, wait: 0, hits: 0, still: false };
    });
    const settle = (d: (typeof dice)[0], v: number) => { d.q.setFromUnitVectors(NORMALS[FACES.indexOf(v)], UP).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * 1.2 - 0.6)); };
    dice.forEach((d, i) => { settle(d, [5, 3, 2, 6][i]); d.m.position.copy(d.to); d.m.quaternion.copy(d.q); });
    const spin = new THREE.Quaternion();
    let raf = 0, start = 0;
    const frame = (t: number) => {
      start ||= t;
      let moving = false;
      for (const d of dice) {
        if (d.still) continue;
        const k = Math.min(1, Math.max(0, ((t - start) / 1000 - d.wait) / 1.25)), far = 1 - (1 - k) ** 2.2, hop = Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 1.6;
        d.m.position.lerpVectors(d.from, d.to, far); d.m.position.y = SIZE / 2 + hop * 1.5 + Math.sin(Math.min(1, (1 - k) * 2.5) * Math.PI / 2) * 0.17;
        d.m.quaternion.copy(d.q).premultiply(spin.setFromAxisAngle(d.axis, d.spin * (1 - far)));
        if (k * 2.5 > d.hits + 0.5 && d.hits < 3) { d.hits++; knock(); }
        moving ||= k < 1;
      }
      r.render(scene, cam);
      if (moving) raf = requestAnimationFrame(frame); else rest.current();
    };
    toss.current = (v) => {
      const all = [pair(v.mine), pair(v.house)];
      dice.forEach((d) => { d.still = true; });
      all.flatMap((p, k) => (p ? p.map((n, j) => [k * 2 + j, n]) : [])).forEach(([i, n]) => { const d = dice[i], s = i < 2 ? -1 : 1; d.still = false; settle(d, n); d.from.set(s * 2.9, 0, 1.2 - (i % 2) * 0.7); d.axis.set(Math.random() - 0.5, 0.3, s).normalize(); d.spin = 11 + Math.random() * 5; d.wait = (i % 2) * 0.09 + (i > 1 ? 0.25 : 0); d.hits = 0; });
      cancelAnimationFrame(raf); start = 0; raf = requestAnimationFrame(frame);
    };
    const watch = new ResizeObserver(fit); watch.observe(el); fit();
    return () => { watch.disconnect(); cancelAnimationFrame(raf); scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); } } }); scene.environment?.dispose(); r.dispose(); r.forceContextLoss(); r.domElement.remove(); };
  }, []);
  useEffect(() => { if (roll) toss.current(roll); }, [roll]);
  return <div ref={ref} className="absolute inset-0 overflow-hidden" />;
}
