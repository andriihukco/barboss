import * as THREE from 'three';

/**
 * A player who is in the wardrobe stays in the hall but is not quite there: drawn see-through, with the pale blue ripples of the
 * invisible wall at the end of the street (src/scene/barrier.ts) running up the body. One material for all of them; `tick` moves the ripples.
 */
const time = { value: 0 };
export const seeThrough = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, emissive: new THREE.Color(0.6, 0.82, 1), emissiveIntensity: 0.45 });
seeThrough.onBeforeCompile = (s) => {
  s.uniforms.ripple = time;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvUp = (modelMatrix * vec4(transformed, 1.0)).y;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform float ripple;')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat w = 0.5 + 0.5 * sin(vUp * 22.0 - ripple * 4.0); gl_FragColor.rgb += vec3(0.6, 0.82, 1.0) * w * 0.35; gl_FragColor.a *= 0.75 + w * 0.5;');
};
export const tickSeeThrough = (dt: number): void => { time.value += dt; };
