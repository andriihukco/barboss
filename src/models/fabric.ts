import type * as THREE from 'three';
import { tier } from '../scene/quality';
import { NOISE_GLSL } from '../scene/noise';

/**
 * High tier: cloth gets depth. Soft folds and a fine weave are worked out in the model's own space (so they stay on the body when it moves),
 * and the edge facing away catches a little light, as fabric does. Both fade with distance, so far people stay clean.
 * Keeps whatever `onBeforeCompile` the material already has (the knitted designs).
 */
export function fabric<M extends THREE.MeshLambertMaterial>(m: M): M {
  if (tier() !== 'high') return m;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFab;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFab = transformed;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFab;\n${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float near = 1.0 - smoothstep(5.0, 14.0, length(vViewPosition));
        float weave = sin(vFab.x * 150.0) * sin(vFab.y * 150.0 + vFab.z * 60.0);
        float folds = (vn(vFab * 11.0) - 0.5) * 0.22 + (vn(vFab * 41.0) - 0.5) * 0.11;
        diffuseColor.rgb *= 1.0 + (folds + weave * 0.04) * near;
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0) * 0.17;`);
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${key()}+fabric`;
  return m;
}
