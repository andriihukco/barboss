import * as THREE from 'three';
import { NOISE_GLSL } from './noise';

/** Shells of fur: the body drawn again a little larger each time, with more and more of it cut away into strands. */
export const SHELLS = 6;
const LENGTH = 0.014;

/** One material per shell, for one pet (a pet's own tint is copied into them every frame, see Pet). */
export function furMaterials(): THREE.MeshLambertMaterial[] {
  return Array.from({ length: SHELLS }, (_, i) => {
    const k = (i + 1) / SHELLS, m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.furK = { value: k };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float furK;\nvarying vec3 vFur;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFur = position; transformed += objectNormal * furK * ${LENGTH.toFixed(4)};`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float furK;\nvarying vec3 vFur;\n${NOISE_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        // Strands: a block of space is a hair, and it is long enough to reach this shell or not. The base is darker than the tip.
        if (h3(floor(vFur * 230.0)) < furK * 0.9) discard;
        diffuseColor.rgb *= mix(0.72, 1.06, furK);`);
    };
    m.customProgramCacheKey = () => 'fur-shell';
    return m;
  });
}

/** Where the camera is: set once a frame, so a pet far from it does not draw its fur (it would be a few pixels). */
export const furEye = new THREE.Vector3();
/** Which shells to draw at a squared distance: all of them close by, every second one in the middle distance, none far away. */
export const shellShown = (i: number, d2: number): boolean => (d2 < 9 ? true : d2 < 36 ? i % 2 === 1 : false);
