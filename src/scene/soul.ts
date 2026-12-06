import * as THREE from 'three';
import type { Pack } from '../models/pack';
import { Person } from '../models/Person';
import type { Appearance } from '../models/look';

/**
 * The spirit that leaves a body: the same person, made of pale light. It is built from the player's own look, so it reads as them and
 * not as a cartoon sheet. The edges glow (a rim against the view), the middle is nearly clear, the legs thin out into mist below the knees,
 * and a slow shimmer runs up it. One skinned mesh with one material, made once per death.
 */
const fadeFrom = 0.12, fadeTo = 0.78;

function soulMaterial(): THREE.MeshLambertMaterial & { userData: { time: { value: number } } } {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#ffffff', emissive: '#6f9fe0', transparent: true, depthWrite: false, fog: false, flatShading: true, opacity: 0 });
  const time = { value: 0 };
  m.userData.time = time;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSoulY;')
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvSoulY = transformed.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vSoulY;\nuniform float uTime;`)
      // Clothes still show, washed almost white-blue, so the spirit keeps who it was.
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.91, 1.0), 0.74);')
      .replace('#include <dithering_fragment>', `
        float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.5);
        float legs = smoothstep(${fadeFrom.toFixed(2)}, ${fadeTo.toFixed(2)}, vSoulY);
        float shimmer = 0.88 + 0.12 * sin(uTime * 6.0 - vSoulY * 14.0);
        gl_FragColor.rgb += vec3(0.5, 0.72, 1.0) * rim * 0.85;
        gl_FragColor.a *= (0.3 + 0.7 * rim) * legs * shimmer;
        #include <dithering_fragment>`);
  };
  return m as THREE.MeshLambertMaterial & { userData: { time: { value: number } } };
}

const eu = new THREE.Euler(), qa = new THREE.Quaternion();
/** Bone rotations, as in the Animator: a body that floats, arms a little away from it, the head bowed to look at what it left. */
const FLOAT: Record<string, [number, number, number]> = { LeftArm: [0, 0, -1.05], RightArm: [0, 0, 1.05], LeftForeArm: [0, -0.25, 0], RightForeArm: [0, 0.25, 0], LeftUpLeg: [0.12, 0, 0.04], RightUpLeg: [0.05, 0, -0.04], LeftLeg: [0.3, 0, 0], RightLeg: [0.22, 0, 0], LeftFoot: [0.5, 0, 0], RightFoot: [0.5, 0, 0] };
/** Rising: arms open wide and up, the head lifted towards the sky. */
const OPEN: Record<string, [number, number, number]> = { LeftArm: [0, 0, -0.45], RightArm: [0, 0, 0.45], LeftForeArm: [0, -0.15, 0], RightForeArm: [0, 0.15, 0], Head: [-0.35, 0, 0], Spine: [-0.08, 0, 0] };

export class Soul {
  readonly group = new THREE.Group();
  private person: Person;
  private mat = soulMaterial();

  constructor(pack: Pack, look: Appearance) {
    this.person = new Person(pack, look);
    this.person.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = this.mat; m.renderOrder = 6; m.frustumCulled = false; } });
    this.group.add(this.person.group);
    this.group.visible = false;
  }

  /** `bow` 0..1 looks down at the body, `open` 0..1 spreads the arms and lifts the head; `alpha` is how much of it there is. */
  pose(t: number, bow: number, open: number, alpha: number): void {
    this.mat.opacity = alpha; this.mat.userData.time.value = t; this.group.visible = alpha > 0.01;
    const b = this.person.bones, breathe = Math.sin(t * 1.7) * 0.04;
    for (const name of new Set([...Object.keys(FLOAT), ...Object.keys(OPEN), 'Head', 'Spine'])) {
      const bone = b[name];
      if (!bone) continue;
      const f = FLOAT[name] ?? [0, 0, 0], o = OPEN[name] ?? f;
      let x = f[0] + (o[0] - f[0]) * open, y = f[1] + (o[1] - f[1]) * open, z = f[2] + (o[2] - f[2]) * open;
      if (name === 'Head') x += 0.55 * bow * (1 - open);
      if (name === 'Spine') x += 0.15 * bow * (1 - open) + breathe;
      if (name.endsWith('Arm') && !name.includes('Fore')) z += (name.startsWith('Left') ? -1 : 1) * breathe;
      bone.quaternion.copy(qa.setFromEuler(eu.set(x, y, z)));
    }
  }

  dispose(): void { this.group.removeFromParent(); this.person.dispose(); this.mat.dispose(); }
}
