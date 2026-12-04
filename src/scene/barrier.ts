import * as THREE from 'three';

const LIFE = 1.7;
/** The invisible wall at the end of the world: touch it and it ripples, with a blurred ribbon running away from the hand. */
export class Barrier {
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private age = LIFE;

  constructor(scene: THREE.Scene) {
    const u = { map: { value: null as THREE.FramebufferTexture | null }, size: { value: new THREE.Vector2(1, 1) }, age: { value: 0 } }, now = new THREE.Vector2();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // The picture behind is already in screen colours, so it goes back unchanged.
      fragmentShader: `varying vec2 p; uniform sampler2D map; uniform vec2 size; uniform float age;
        void main(){
          float d = length(p), r = age * 2.6, fade = 1.0 - smoothstep(0.5, ${LIFE.toFixed(1)}, age);
          float edge = (1.0 - smoothstep(3.2, 4.4, abs(p.x))) * (1.0 - smoothstep(1.4, 1.95, abs(p.y)));
          float ring = exp(-pow((d - r) / 0.3, 2.0)) * fade * edge, wave = sin((d - r) * 20.0) * ring;
          float y = p.y - sin(p.x * 2.4 - age * 7.0) * 0.14 * min(1.0, abs(p.x)), reach = r * 1.35 + 0.15;
          float ribbon = (1.0 - smoothstep(0.1, 0.3, abs(y))) * (1.0 - smoothstep(reach - 0.8, reach, abs(p.x))) * fade * edge;
          vec2 uv = gl_FragCoord.xy / size + p / max(d, 0.01) * wave * 0.02;
          vec3 c = vec3(0.0); float blur = ribbon * 0.02 + ring * 0.005;
          for (int i = 0; i < 20; i++) { float a = float(i) * 2.4; c += texture2D(map, uv + vec2(cos(a) * size.y / size.x, sin(a)) * sqrt(float(i) / 20.0) * blur).rgb; }
          c = c / 20.0 + vec3(0.6, 0.82, 1.0) * (max(wave, 0.0) * 0.22 + ribbon * 0.1);
          gl_FragColor = vec4(c, clamp(ring * 1.6 + ribbon * 1.6, 0.0, 1.0));
        }`,
    }));
    this.mesh.renderOrder = 8; this.mesh.visible = false;
    this.mesh.onBeforeRender = (r) => {
      r.getDrawingBufferSize(now);
      if (!u.map.value || !now.equals(u.size.value)) { u.map.value?.dispose(); u.map.value = new THREE.FramebufferTexture(now.x, now.y); u.size.value.copy(now); }
      r.copyFramebufferToTexture(u.map.value);
    };
    scene.add(this.mesh);
  }
  touch(at: THREE.Vector3, yaw: number): void { this.mesh.position.copy(at); this.mesh.rotation.y = yaw; this.age = 0; this.mesh.visible = true; }
  update(dt: number): void {
    if (!this.mesh.visible) return;
    this.age += dt; this.mesh.material.uniforms.age.value = this.age;
    if (this.age > LIFE) this.mesh.visible = false;
  }
}
