import * as THREE from 'three';

/**
 * A player who is busy in an interface (the wardrobe, the music machine, karaoke, a game screen...) stays in the hall but is "in the
 * screen": the body turns into a digital projection. Green-cyan code runs down it in columns, glyphs flicker cell by cell, a scan line
 * sweeps up and the whole figure crackles now and then like a bad signal. One material for all of them; `tickSeeThrough` runs the clock.
 */
const time = { value: 0 };
export const seeThrough = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, emissive: new THREE.Color(0.1, 0.9, 0.55), emissiveIntensity: 0.25 });
seeThrough.onBeforeCompile = (s) => {
  s.uniforms.clock = time;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAt; uniform float clock;
float hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
{
  // Columns of code across the body (by its place in the world, so every figure gets its own), cells down each column.
  float col = floor((vAt.x + vAt.z) * 28.0), cell = floor(vAt.y * 36.0);
  float speed = 0.6 + hash1(vec2(col, 1.0)) * 1.4;
  float fall = fract(vAt.y * 0.55 + clock * speed + hash1(vec2(col, 7.0)));
  float trail = pow(fall, 6.0);
  float glyph = step(0.45, hash1(vec2(col, cell + floor(clock * 9.0 + hash1(vec2(col, 3.0)) * 9.0))));
  float scan = smoothstep(0.06, 0.0, abs(fract(vAt.y * 0.35 - clock * 0.45) - 0.5) - 0.44);
  float crackle = step(0.93, hash1(vec2(floor(clock * 14.0), 0.0)));
  vec3 code = vec3(0.25, 1.0, 0.6) * (trail * 1.4 + glyph * 0.18) + vec3(0.6, 1.0, 0.95) * scan * 0.5;
  gl_FragColor.rgb = gl_FragColor.rgb * 0.35 + code;
  gl_FragColor.a = clamp(gl_FragColor.a + trail * 0.55 + glyph * 0.12 + scan * 0.3, 0.0, 1.0) * (1.0 - crackle * 0.6);
}`);
};
export const tickSeeThrough = (dt: number): void => { time.value += dt; };
