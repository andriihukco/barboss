import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FAR, RIGHT } from '../game/layout';
import { daylight, sunAt } from '../game/time';
import type { Pack } from '../models/pack';
import type { Sim } from './Sim';
import { Soul } from './soul';
import { calm } from './emotes';

/** Seconds of film time: the spirit leaves the body at BORN, the sky whitens from FADE_AT, the summary opens at END. */
export const FADE_AT = 12, END = 14, BORN = 2;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const outQuart = (k: number) => 1 - (1 - clamp(k, 0, 1)) ** 4, smooth = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
/** The street between the houses: the camera only moves here while buildings are around, so nothing covers the picture. */
const ZC_MIN = 9.2, ZC_MAX = 12.2, ROOF = 11;

const art = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const el = document.createElement('canvas'); el.width = w; el.height = h; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const glowArt = () => art(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(235,246,255,0.95)'); g.addColorStop(0.35, 'rgba(170,215,255,0.38)'); g.addColorStop(1, 'rgba(170,215,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
const vignetteArt = () => art(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 40, 128, 128, 182); g.addColorStop(0, 'rgba(20,0,0,0)'); g.addColorStop(0.6, 'rgba(20,0,0,0.35)'); g.addColorStop(1, 'rgba(10,0,0,0.92)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });

/** A loose heap of faceted white puffs with a grey-blue belly, in the same flat low-poly style as the rest of the world. */
function cloud(seed: number): THREE.BufferGeometry {
  const r = (n: number) => { const x = Math.sin(seed * 91.7 + n * 12.9898) * 43758.5453; return x - Math.floor(x); }, parts: THREE.BufferGeometry[] = [];
  const n = 5 + Math.floor(r(1) * 3);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), s = (1 - Math.abs(k - 0.5) * 1.1) * (2.1 + r(i + 2) * 1.1), g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
    g.scale(s * 1.25, s * 0.78, s); g.translate((k - 0.5) * 7.5 + (r(i + 9) - 0.5), s * 0.2 + r(i + 5) * 0.5, (r(i + 20) - 0.5) * 2.2);
    parts.push(g);
  }
  const g = mergeGeometries(parts)!, pos = g.getAttribute('position'), col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const k = clamp((pos.getY(i) + 0.4) / 3.2, 0, 1); col[i * 3] = lerp(0.74, 1, k); col[i * 3 + 1] = lerp(0.81, 1, k); col[i * 3 + 2] = lerp(0.93, 1, k); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

/** Limp arms and legs for a body on the ground (the upper arm rests along the side, not up in the air), and the hand pressed to the chest just before a faint. */
const LIMP: Record<string, [number, number, number]> = { RightArm: [0, 0, 1.45], RightForeArm: [0, 0.3, 0], LeftArm: [-0.35, 0, -1.15], LeftForeArm: [0, -0.25, 0], Head: [0.12, 0.55, 0.18], Spine: [0, -0.1, 0.08], LeftUpLeg: [-0.05, 0, 0.28], RightUpLeg: [0.1, 0, -0.22], LeftLeg: [0.25, 0, 0], RightLeg: [0.12, 0, 0] };
/** The knees give way first in a faint, before the body tips over. */
const KNEES: Record<string, [number, number, number]> = { LeftUpLeg: [-0.95, 0, 0.1], RightUpLeg: [-0.75, 0, -0.1], LeftLeg: [1.35, 0, 0], RightLeg: [1.1, 0, 0], Spine: [0.25, 0, 0], Head: [0.35, 0, 0] };
const CLUTCH: Record<string, [number, number, number]> = { RightArm: [-0.8, 0, 1.05], RightForeArm: [0, 2.1, 0], LeftArm: [-0.2, 0, -0.5], Head: [0.3, 0, 0] };
const eu = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qUp = new THREE.Quaternion(), vBody = new THREE.Vector3();
/** Seconds for the spirit to rise from lying in the body to standing over it, and then to look down at it. */
const STAND = 1.4, LOOK = 1.6;

/** The end of a life, as a short film: the body falls, time slows, the picture pulls back along the street, the spirit (the same person,
 *  made of pale light) rises out of the body, looks down at it, opens its arms and climbs through low-poly clouds into the sky of the real time of day. If it happens inside, the spirit drifts through the
 *  wall and the film cuts to the street. */
export class Death {
  t = 0;
  private real = 0;
  private readonly P: THREE.Vector3; private readonly sx: number; private readonly zc: number;
  private readonly indoor: boolean; private readonly hold: number; private readonly cut: number;
  private soul: Soul; private glow: THREE.Sprite; private still = calm();
  /** From where the feet were to the middle of the body on the ground: the spirit stands up over the body, not beside its feet. */
  private mid: THREE.Vector3 | null = null;
  private trail: THREE.InstancedMesh; private history: THREE.Vector3[] = []; private since = 0;
  private clouds: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = [];
  private veil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private vignette: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private cam0: THREE.Vector3; private fov0: number; private away = new THREE.Vector3();
  private day: number; private dusk: number; private start: THREE.Vector3;
  private dummy = new THREE.Object3D();

  constructor(private scene: THREE.Scene, pack: Pack, private sim: Sim, readonly cause: 'car' | 'health', private dir: number, private speed: number, private cam: THREE.PerspectiveCamera, private left: number) {
    this.P = sim.pos.clone(); this.start = sim.pos.clone(); this.cam0 = cam.position.clone(); this.fov0 = cam.fov; this.speed = clamp(speed, 3, 11);
    this.indoor = sim.pos.z < 5.1; this.hold = this.indoor ? 2.4 : 0; this.cut = BORN + STAND + LOOK + this.hold + 0.7;
    this.zc = clamp(sim.pos.z, ZC_MIN, ZC_MAX); this.sx = cam.position.x >= sim.pos.x ? 1 : -1;
    this.away.set(cam.position.x - sim.pos.x, 0, cam.position.z - sim.pos.z); if (this.away.length() < 0.5) this.away.set(0, 0, 1); this.away.normalize();
    if (dir) { sim.yaw = -dir * Math.PI / 2; sim.holder.rotation.y = sim.yaw; }
    sim.animator.pose = 'idle';
    const s = sunAt(new Date()); this.day = daylight(s.height); this.dusk = Math.max(0, 1 - Math.abs(s.height) / 9);

    this.soul = new Soul(pack, sim.appearance);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowArt(), transparent: true, depthWrite: false, fog: false, opacity: 0, blending: THREE.AdditiveBlending })); this.glow.renderOrder = 5;
    this.trail = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: '#d8eeff', transparent: true, opacity: 0.55, depthWrite: false, fog: false }), 22);
    this.trail.frustumCulled = false; this.trail.count = 0; this.trail.renderOrder = 4;
    scene.add(this.soul.group, this.glow, this.trail);

    const tint = new THREE.Color('#46557c').lerp(new THREE.Color('#ffffff'), this.day).lerp(new THREE.Color('#ffd9c0'), this.dusk * 0.22);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(cloud(i + 1), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: tint, emissive: tint.clone().multiplyScalar(0.5), transparent: true, opacity: 0 })), a = i * 2.4, rho = 17 + (i % 4) * 5.5;
      m.position.set(this.P.x + Math.cos(a) * rho, 13 + i * 4.6, this.zc + Math.sin(a) * rho * 0.8); m.rotation.y = a * 0.7; m.scale.setScalar(0.6 + (i % 3) * 0.22);
      scene.add(m); this.clouds.push(m);
    }
    // Everything the camera shows over the picture: a flash or fade, and the dark edges of failing sight.
    const plane = new THREE.PlaneGeometry(1, 1);
    this.veil = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false, depthWrite: false, opacity: 0, fog: false }));
    this.vignette = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: vignetteArt(), transparent: true, depthTest: false, depthWrite: false, opacity: 0, fog: false }));
    for (const m of [this.veil, this.vignette]) { m.renderOrder = 100; m.position.z = -0.2; m.frustumCulled = false; cam.add(m); }
    this.vignette.position.z = -0.19; scene.add(cam);
  }
  get fading() { return this.t > FADE_AT; }
  get done() { return this.t >= END; }
  skip(): void { this.t = Math.max(this.t, END); }

  /** Where the spirit is. */
  private ghostAt(): THREE.Vector3 {
    const u = Math.max(0, this.t - BORN - STAND - LOOK), uh = Math.min(u, this.hold), up = Math.max(0, u - this.hold), p = smooth(u / (this.hold + 2.6));
    const y = 0.7 + 0.32 * uh + 0.5 * up + 0.42 * up * up, sway = Math.min(1, u);
    const x = this.P.x + Math.sin(u * 0.8) * 0.45 * sway, z = this.indoor ? lerp(this.P.z, this.zc, p) : this.P.z + Math.cos(u * 0.9) * 0.3 * sway;
    return new THREE.Vector3(x, y, z);
  }

  update(dt: number): void {
    // Time slows at the moment of the fall.
    this.real += dt; this.t = Math.min(this.t + dt * (this.real < 1.1 ? 0.42 : 1), END + 3);
    const t = this.t, sim = this.sim, g = sim.person.group, bones = sim.person.bones;
    let limp = 0, clutch = 0, knees = 0;
    if (this.dir) {
      // A car throws the body forward along the road: it flies, lands, slides and rocks to a stop.
      const k = outQuart(t / 0.75), slide = (this.speed * (1 - Math.exp(-Math.min(t, 1.6) * 3))) / 3, air = Math.sin(Math.PI * clamp(t / 0.7, 0, 1)), settle = t > 0.7 ? Math.exp(-(t - 0.7) * 5) * Math.sin((t - 0.7) * 16) * 0.05 : 0;
      sim.holder.position.x = this.start.x + this.dir * slide; g.position.y = 0.2 * k + air * 1.15 + Math.abs(settle); g.rotation.x = -(Math.PI / 2) * k - (1 - k) * 3.6; g.rotation.z = (1 - k) * 0.6 + settle;
      limp = outQuart(t / 0.9); clutch = 0;
    } else {
      // Faintness: a hand to the chest, a lean, the knees give way, the body topples to the side and settles.
      const lean = smooth(t / 0.8), fall = clamp((t - 0.7) / 0.95, 0, 1), e = fall * fall, rock = fall >= 1 ? Math.exp(-(t - 1.65) * 5) * Math.sin((t - 1.65) * 14) * 0.06 : 0;
      g.rotation.x = 0.22 * lean * (1 - e) - 0.3 * e; g.rotation.z = -(Math.PI / 2) * e + rock; g.position.y = -0.1 * lean * (1 - e) + (0.19 + 0.05 * Math.abs(rock)) * e;
      sim.holder.position.x = this.start.x - 0.25 * e; clutch = 1 - smooth((t - 0.65) / 0.3); limp = smooth((t - 1.05) / 0.8);
      knees = smooth((t - 0.45) / 0.4) * (1 - limp); g.position.y -= 0.32 * knees * (1 - e);
    }
    // The skeleton goes slack. The animator has already drawn this frame, so the pose is laid over it.
    for (const [name, [x, y, z]] of Object.entries(LIMP)) {
      const b = bones[name], c = CLUTCH[name], kn = KNEES[name];
      if (!b) continue;
      if (kn && knees > 0.01) b.quaternion.slerp(qb.setFromEuler(eu.set(kn[0], kn[1], kn[2])), knees);
      qa.setFromEuler(eu.set(x, y, z));
      if (c && clutch > 0.01) { b.quaternion.setFromEuler(eu.set(c[0], c[1], c[2])); if (limp > 0) b.quaternion.slerp(qa, limp); }
      else if (limp > 0.001) b.quaternion.slerp(qa, limp);
    }
    // The spirit comes out of the chest, glows, and climbs; the trail remembers where it has been.
    const at = this.ghostAt(), born = smooth((t - BORN) / 0.9), gone = 1 - smooth((t - FADE_AT) / 1.8), a = born * gone;
    // It rises out of the body: from lying where the body lies to standing over it, turning about its feet, then bows its head to look.
    const u = t - BORN, up = smooth(u / STAND), bow = smooth((u - STAND) / 0.5) * (1 - smooth((u - STAND - LOOK + 0.3) / 0.5)), open = smooth((u - STAND - LOOK) / 1.2);
    const face = Math.atan2(this.cam.position.x - at.x, this.cam.position.z - at.z), feet = Math.max(0.04, at.y - 0.66);
    g.getWorldQuaternion(qa); g.getWorldPosition(vBody);
    if (!this.mid && u >= 0) { const head = new THREE.Vector3(0, 1, 0).applyQuaternion(qa).setY(0); this.mid = vBody.clone().addScaledVector(head, 0.8).sub(this.P).setY(0); }
    const mx = this.mid?.x ?? 0, mz = this.mid?.z ?? 0;
    qUp.setFromEuler(eu.set(0, sim.yaw, 0)); qb.setFromEuler(eu.set(0, face, 0)); qUp.slerp(qb, open);
    this.soul.group.quaternion.copy(qa).slerp(qUp, up);
    this.soul.group.position.set(lerp(vBody.x, at.x + mx, up), lerp(vBody.y + 0.04, feet, up), lerp(vBody.z, at.z + mz, up));
    this.soul.group.scale.setScalar(1.02 + Math.sin(t * 1.3) * 0.01);
    this.soul.pose(t, bow, open, a * 0.95);
    this.glow.position.copy(this.soul.group.position).y += 1.05 * up + 0.2;
    (this.glow.material as THREE.SpriteMaterial).opacity = a * 0.55; this.glow.scale.setScalar((3.2 + Math.sin(t * 2.2) * 0.2) * (0.5 + born * 0.5));
    this.since += dt;
    if (open > 0.05 && this.since > 0.09) { this.since = 0; this.history.unshift(this.soul.group.position.clone().add(new THREE.Vector3(0, 0.25, 0))); if (this.history.length > 22) this.history.pop(); }
    this.trail.count = this.history.length;
    this.history.forEach((h, i) => { const k = 1 - i / 22; this.dummy.position.set(h.x + Math.sin(i * 1.7 + t) * 0.12, h.y - i * 0.02, h.z + Math.cos(i * 1.3 + t) * 0.12); this.dummy.scale.setScalar(k * k * 0.9 * gone); this.dummy.updateMatrix(); this.trail.setMatrixAt(i, this.dummy.matrix); });
    this.trail.instanceMatrix.needsUpdate = true;
    const show = smooth((t - BORN - STAND - LOOK) / 2);
    this.clouds.forEach((c, i) => { c.material.opacity = show * 0.96; c.visible = show > 0.01; c.position.x += dt * (0.25 + (i % 3) * 0.12); });
  }

  /** Puts the camera where the film wants it; called after the game's own camera. */
  frame(cam: THREE.PerspectiveCamera): void {
    const t = Math.min(this.t, END), P = this.P, ghost = this.ghostAt();
    const outside = !this.indoor || t >= this.cut, te = this.indoor ? t - this.cut : t;
    const pos = new THREE.Vector3(), look = new THREE.Vector3();
    let roll = 0, fov = this.fov0;
    if (!outside) {
      // Inside the bar: pull back a little within the room and watch the spirit float towards the front wall.
      const k = outQuart(t / this.cut), to = P.clone().addScaledVector(this.away, 3.4).setY(1.9);
      pos.copy(this.cam0).lerp(to, k); pos.set(clamp(pos.x, this.left + 0.4, RIGHT - 0.4), clamp(pos.y, 0.4, 2.7), clamp(pos.z, -4.6, 4.6));
      look.copy(P).setY(0.3).lerp(ghost, smooth((t - BORN) / 1.6)); fov = this.fov0 + 18 * Math.sin(Math.PI * clamp(t / 1.4, 0, 1));
    } else {
      // On the street: a slow orbit that climbs with the spirit. Near the houses it stays in the road; above the roofs it is free.
      const swing = 0.27 * Math.max(0, te - 1.4), th = (this.sx > 0 ? 0 : Math.PI) + swing * this.sx, rx = lerp(12, 8.5, smooth(te / 8)), rz = 3.4;
      const cx = P.x + (ghost.x - P.x) * 0.6, y = Math.max(1.8, 2.4 + 0.58 * Math.max(0, ghost.y - 1.2));
      const orbit = new THREE.Vector3(cx + rx * Math.cos(th), y, this.zc + rz * Math.sin(th));
      if (this.indoor) pos.copy(orbit); else pos.copy(this.cam0).lerp(orbit, outQuart(te / 1.6));
      if (pos.y < ROOF) pos.z = clamp(pos.z, 5.7, 15.6 + FAR);
      const w = this.indoor ? 1 : smooth((te - 1.7) / 2.2);
      look.copy(P).setY(0.3).lerp(ghost.clone().setY(ghost.y + 0.5), w);
      roll = 0.07 * Math.sin(te * 0.45) * smooth(te / 3); if (!this.indoor) fov = this.fov0 + 24 * Math.sin(Math.PI * clamp(te / 1.6, 0, 1));
    }
    if (this.cause === 'car' && t < 0.8 && !this.still) pos.add(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(0.12 * (1 - t / 0.8)));
    if (this.still) { roll = 0; fov = this.fov0; }
    cam.position.copy(pos); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(look); cam.fov = fov; cam.updateProjectionMatrix();
    // The cover over the picture: an impact flash, the flash of the cut, the dark edges of sight, the white at the end.
    const h = 2 * 0.2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.06, impact = this.cause === 'car' ? Math.max(0, 1 - this.real / 0.28) * 0.85 : 0;
    const cutFlash = this.indoor ? Math.max(0, 1 - Math.abs(this.t - this.cut) / 0.35) : 0, end = smooth((this.t - FADE_AT) / 1.8);
    for (const m of [this.veil, this.vignette]) m.scale.set(h * cam.aspect, h, 1);
    this.veil.material.opacity = Math.max(impact, cutFlash, end);
    this.vignette.material.opacity = 0.75 * smooth(this.t / 0.9) * (1 - smooth((this.t - 2.6) / 1.5)) + (this.cause === 'health' ? 0.2 * smooth(this.t / 1.5) * (1 - smooth((this.t - 2.6) / 1.5)) : 0);
  }

  dispose(cam: THREE.PerspectiveCamera): void {
    for (const m of [this.veil, this.vignette]) { cam.remove(m); (m.material.map)?.dispose(); m.material.dispose(); }
    this.scene.remove(cam);
    this.soul.dispose();
    for (const o of [this.glow, this.trail, ...this.clouds]) { o.removeFromParent(); if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } else (o.material as THREE.SpriteMaterial).map?.dispose(); }
    this.sim.person.group.rotation.set(0, 0, 0); this.sim.person.group.position.y = 0;
    cam.up.set(0, 1, 0); cam.fov = this.fov0; cam.updateProjectionMatrix();
  }
}
