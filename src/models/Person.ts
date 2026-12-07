import * as THREE from 'three';
import type { Appearance } from './look';
import { extra } from './extras';
import { outerMesh } from './outer';
import { chestPrint } from './print';
import type { Pack, Piece } from './pack';

export const personMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
export const personOutside = new THREE.MeshLambertMaterial({ vertexColors: true });
const lum = (c: THREE.Color) => Math.max(0.004, c.r * 0.3 + c.g * 0.59 + c.b * 0.11);

/** Colours of one piece after the player's choices. Shades keep their distance from the main colour. */
function palette(p: Piece, a: Appearance): THREE.Color[] {
  const skin = new THREE.Color(a.skin), pick = [, a.skin, a.hairColor, a.topColor, a.layerColor, a.bottomColor, a.shoeColor, a.layerColor];
  const main = new Map<number, THREE.Color>();
  for (const [hex, part, slot] of p.pal) if (part && (!main.has(part) || /^(tshirt|shirt|hoodie|dress|jacket|blazer|vest|cardigan|skiJacket|jeans|trousers|shorts|skin|hair)$/.test(slot))) main.set(part, new THREE.Color(hex));
  return p.pal.map(([hex, part, slot]) => {
    const c = new THREE.Color(hex);
    if (part === 9) { const s = main.get(1) ?? c; return new THREE.Color(skin.r * (c.r / s.r), skin.g * (c.g / s.g), skin.b * (c.b / s.b)); }
    const to = pick[part];
    if (!part || !to) return c;
    const u = new THREE.Color(to);
    if (slot === 'stubble') return u.lerp(skin, 0.35);
    return u.multiplyScalar(Math.min(1.35, Math.max(0.45, lum(c) / lum(main.get(part)!))));
  });
}

export const STANDING = { female: 1.64, male: 1.74 };

/** One person: a single skinned mesh of about 3 000 triangles. */
export class Person {
  readonly group = new THREE.Group();
  readonly bones: Record<string, THREE.Bone> = {};
  readonly mesh: THREE.SkinnedMesh;
  readonly hip: number;
  /** Standing height in metres: the same for every outfit of a gender, so clothes never change how tall a person is. */
  readonly height: number;
  /** How much the body was scaled to reach that height. */
  readonly fit: number;
  /** Size of the head: what accessories and faces are measured in. */
  readonly len: number;
  private skeleton: THREE.Skeleton;

  constructor(pack: Pack, readonly look: Appearance) {
    const h = pack.head, body = h.bodies[look.outfit], list = h.bones.map((name) => { const b = new THREE.Bone(); b.name = name; this.bones[name] = b; return b; });
    list.forEach((b, i) => { b.position.fromArray(body.bones[i]); if (h.parents[i] >= 0) list[h.parents[i]].add(b); else this.group.add(b); });
    this.group.updateMatrixWorld(true);
    const H = h.bones.indexOf('Head'), at = list[H].getWorldPosition(new THREE.Vector3());
    this.hip = body.bones[0][1]; this.len = body.len;
    const raw = at.y + body.len; this.fit = (look.gender === 'female' ? STANDING.female : STANDING.male) / raw; this.height = raw * this.fit;
    this.group.scale.setScalar(this.fit);

    const face = h.faces[look.gender === 'female' ? 'commuter-f' : 'commuter'];
    const parts: [Piece, boolean][] = [[body, true], [face, false]];
    const hat = h.hats[look.hat], hair = hat ?? h.hair[look.hair];
    if (hair) parts.push([hair, false]);
    if (h.glasses[look.glasses]) parts.push([h.glasses[look.glasses], false]);
    if (h.beards[look.beard]) parts.push([h.beards[look.beard], false]);
    const coat = outerMesh(look, (n) => h.bones.indexOf(n));
    const verts = parts.reduce((s, [p]) => s + p.c[1], 0) + (coat ? coat.col.length / 3 : 0), tris = parts.reduce((s, [p]) => s + p.i[1], 0) + (coat ? coat.idx.length : 0);
    const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), col = new Float32Array(verts * 3), ji = new Uint8Array(verts * 4), wi = new Uint8Array(verts * 4), idx = new Uint16Array(tris);
    let v0 = 0, t0 = 0;
    for (const [p, own] of parts) {
      const P = pack.positions(p), N = pack.i8(p.n), C = pack.u8(p.c), I = pack.u16(p.i), cols = palette(p, look), J = own ? pack.u8(p.j!) : null, W = own ? pack.u8(p.w!) : null;
      for (let i = 0; i < C.length; i++) {
        const o = (v0 + i) * 3, q = (v0 + i) * 4;
        for (let k = 0; k < 3; k++) { pos[o + k] = own ? P[i * 3 + k] : P[i * 3 + k] * body.len + at.getComponent(k); nor[o + k] = N[i * 3 + k] / 127; }
        cols[C[i]].toArray(col, o);
        if (J && W) { ji[q] = J[i * 2]; ji[q + 1] = J[i * 2 + 1]; wi[q] = W[i]; wi[q + 1] = 255 - W[i]; } else { ji[q] = H; wi[q] = 255; }
      }
      for (let i = 0; i < I.length; i++) idx[t0 + i] = I[i] + v0;
      v0 += C.length; t0 += I.length;
    }
    if (coat) {
      pos.set(coat.pos, v0 * 3); nor.set(coat.nor, v0 * 3); col.set(coat.col, v0 * 3); ji.set(coat.ji, v0 * 4); wi.set(coat.wi, v0 * 4);
      // The garment moves with the body under it: every point takes the bones and weights of the nearest body vertex, so a seated or bent hero does not stretch or fold the cloth.
      const nb = body.c[1];
      for (let c = 0, n = coat.col.length / 3; c < n; c++) {
        let best = 0, bd = Infinity;
        const x = coat.pos[c * 3], y = coat.pos[c * 3 + 1], z = coat.pos[c * 3 + 2];
        for (let b = 0; b < nb; b++) { const dx = pos[b * 3] - x, dy = pos[b * 3 + 1] - y, dz = pos[b * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = b; } }
        for (let k = 0; k < 4; k++) { ji[(v0 + c) * 4 + k] = ji[best * 4 + k]; wi[(v0 + c) * 4 + k] = wi[best * 4 + k]; }
      }
      for (let i = 0; i < coat.idx.length; i++) idx[t0 + i] = coat.idx[i] + v0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wi, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.SkinnedMesh(g, personMaterial);
    // Fixed bounds: cheaper than measuring the pose, and wide enough for every pose.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
    this.group.add(this.mesh);
    const worn = extra(look.extra, body.len);
    if (worn) list[H].add(worn);
    this.skeleton = new THREE.Skeleton(list);
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    // Staff wear the bar's T-shirt: the BB on the chest.
    if (look.uniform) { this.print = chestPrint(pos, body.c[1], h.bones.indexOf('Spine2'), at.y); if (this.print) { this.group.add(this.print); this.print.bind(this.skeleton, new THREE.Matrix4()); } }
  }
  private print: THREE.SkinnedMesh | null = null;
  dispose(): void { this.group.removeFromParent(); this.mesh.geometry.dispose(); this.print?.geometry.dispose(); this.skeleton.dispose(); }
}
