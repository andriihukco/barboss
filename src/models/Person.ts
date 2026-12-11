import * as THREE from 'three';
import type { Appearance } from './look';
import { extra } from './extras';
import { fabric } from './fabric';
import { HAND, HandRig, handIndex, plainWrist, wristRing, type HandBody } from './hands';
import { outerMesh } from './outer';
import { wearDesigns } from './patterns';
import { chestPrint } from './print';
import type { Pack, Piece } from './pack';
import { beard, hairdo } from './hairdo';
import { heightFactor, regionOf, reshape } from './shape';

export const personMaterial = fabric(wearDesigns(new THREE.MeshLambertMaterial({ vertexColors: true })));
export const personOutside = fabric(wearDesigns(new THREE.MeshLambertMaterial({ vertexColors: true })));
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
  /** Both hands, made in code: their shapes are changed through this. */
  readonly hands: HandRig;

  constructor(pack: Pack, readonly look: Appearance) {
    const h = pack.head, body = h.bodies[look.outfit], list = h.bones.map((name) => { const b = new THREE.Bone(); b.name = name; this.bones[name] = b; return b; });
    list.forEach((b, i) => { b.position.fromArray(body.bones[i]); if (h.parents[i] >= 0) list[h.parents[i]].add(b); else this.group.add(b); });
    this.group.updateMatrixWorld(true);
    const H = h.bones.indexOf('Head'), at = list[H].getWorldPosition(new THREE.Vector3());
    this.hip = body.bones[0][1]; this.len = body.len;
    const raw = at.y + body.len; this.fit = (look.gender === 'female' ? STANDING.female : STANDING.male) / raw * heightFactor(look); this.height = raw * this.fit;
    this.group.scale.setScalar(this.fit);

    const face = h.faces[look.gender === 'female' ? 'commuter-f' : 'commuter'];
    const parts: [Piece, boolean][] = [[body, true], [face, false]];
    const hat = h.hats[look.hat], hair = hat ?? h.hair[look.hair];
    if (hair) parts.push([hair, false]);
    if (h.glasses[look.glasses]) parts.push([h.glasses[look.glasses], false]);
    if (h.beards[look.beard]) parts.push([h.beards[look.beard], false]);
    // The lowest point of the shirt or jacket (palette parts 3, 4 and 7), so a jumper over it is long enough to cover it.
    const rest = (b: number) => { const o = new THREE.Vector3(); for (let i = b; i >= 0; i = h.parents[i]) o.add(list[i].position); return o; };
    const bodyCols = pack.u8(body.c), shoulder = rest(h.bones.indexOf('LeftArm')), bodyPos = reshape(pack.positions(body), pack.u8(body.j!), pack.u8(body.w!), body.c[1], h.bones.map(regionOf), { x: shoulder.x, y: shoulder.y, z: shoulder.z }, rest(h.bones.indexOf('LeftUpLeg')).x, look), upper = new Set(body.pal.flatMap(([, part], k) => (part === 3 || part === 4 || part === 7 ? [k] : [])));
    let top = Infinity;
    for (let i = 0; i < bodyCols.length; i++) if (upper.has(bodyCols[i]) && bodyPos[i * 3 + 1] > this.hip - 0.25) top = Math.min(top, bodyPos[i * 3 + 1]);
    // Outerwear and scarves are measured on the outfit under them, in its rest pose, before the body is scaled.
    // The top of the trousers or skirt: a shirt below it lies over them, so it can be hidden under a closed garment without leaving a hole.
    const lower = new Set(body.pal.flatMap(([, part], k) => (part === 5 ? [k] : [])));
    let waist = -Infinity;
    for (let i = 0; i < bodyCols.length; i++) if (lower.has(bodyCols[i])) waist = Math.max(waist, bodyPos[i * 3 + 1]);
    const coat = outerMesh(look, (n) => h.bones.indexOf(n), { pos: bodyPos, top: Number.isFinite(top) ? top : undefined, ji: pack.u8(body.j!), wi: pack.u8(body.w!), count: body.c[1], idx: pack.u16(body.i), upper: Uint8Array.from(bodyCols, (c, i) => (upper.has(c) && bodyPos[i * 3 + 1] < waist - 0.01 ? 1 : 0)), key: body, at: (n) => list[h.bones.indexOf(n)].getWorldPosition(new THREE.Vector3()).divideScalar(this.fit) });
    const verts = parts.reduce((s, [p]) => s + p.c[1], 0) + (coat ? coat.col.length / 3 : 0), tris = parts.reduce((s, [p]) => s + p.i[1], 0) + (coat ? coat.idx.length : 0);
    const all = verts + 2 * HAND.verts, pos = new Float32Array(all * 3), nor = new Float32Array(all * 3), col = new Float32Array(all * 3), ji = new Uint8Array(all * 4), wi = new Uint8Array(all * 4), idx = new Uint16Array(tris + 2 * HAND.index);
    // The pack's hands are fixed lumps: their skin is left out, and hands made in code take their place (see hands.ts).
    const RH = h.bones.indexOf('RightHand'), LH = h.bones.indexOf('LeftHand');
    let skin: THREE.Color | null = null;
    let v0 = 0, t0 = 0;
    for (const [p, own] of parts) {
      const P = own ? bodyPos : pack.positions(p), N = pack.i8(p.n), C = pack.u8(p.c), I = pack.u16(p.i), cols = palette(p, p === hat && look.hatColor ? { ...look, layerColor: look.hatColor } : look), J = own ? pack.u8(p.j!) : null, W = own ? pack.u8(p.w!) : null;
      for (let i = 0; i < C.length; i++) {
        const o = (v0 + i) * 3, q = (v0 + i) * 4;
        for (let k = 0; k < 3; k++) { pos[o + k] = own ? P[i * 3 + k] : P[i * 3 + k] * body.len + at.getComponent(k); nor[o + k] = N[i * 3 + k] / 127; }
        cols[C[i]].toArray(col, o);
        if (J && W) { ji[q] = J[i * 2]; ji[q + 1] = J[i * 2 + 1]; wi[q] = W[i]; wi[q + 1] = 255 - W[i]; } else { ji[q] = H; wi[q] = 255; }
      }
      // Corners of the hand's own skin: mostly on a hand bone and skin coloured. A triangle with all three is left out.
      const hand = J && W ? new Uint8Array(C.length) : null;
      if (hand) for (let i = 0; i < C.length; i++) { const main = W![i] >= 128 ? J![i * 2] : J![i * 2 + 1], part = p.pal[C[i]][1]; hand[i] = +((main === RH || main === LH) && (part === 1 || part === 9)); }
      // The outfit under a closed garment is never seen: its triangles collapse to a point, so it cannot poke through the cloth.
      const hidden = own ? coat?.hidden : undefined;
      let kept = 0;
      for (let i = 0; i < I.length; i += 3) {
        if (hand && hand[I[i]] & hand[I[i + 1]] & hand[I[i + 2]]) { skin ??= cols[C[I[i]]]; continue; }
        const o = t0 + kept; kept += 3;
        idx[o] = I[i] + v0; idx[o + 1] = I[i + 1] + v0; idx[o + 2] = I[i + 2] + v0;
        if (hidden && hidden[I[i]] && hidden[I[i + 1]] && hidden[I[i + 2]]) idx[o + 1] = idx[o + 2] = idx[o];
      }
      v0 += C.length; t0 += kept;
    }
    if (coat) {
      pos.set(coat.pos, v0 * 3); nor.set(coat.nor, v0 * 3); col.set(coat.col, v0 * 3); ji.set(coat.ji, v0 * 4); wi.set(coat.wi, v0 * 4);
      for (let i = 0; i < coat.idx.length; i++) idx[t0 + i] = coat.idx[i] + v0;
    }
    // The hands go last, after everything the pack and the coat put in.
    const vh = v0 + (coat ? coat.col.length / 3 : 0), th = t0 + (coat ? coat.idx.length : 0), ring = handIndex(), hands = {} as Record<'Right' | 'Left', { at: number; root: THREE.Vector3; body: HandBody }>;
    const skinCol = skin ?? new THREE.Color(look.skin);
    for (const [side, bone, mirror, n] of [['Right', RH, -1, 0], ['Left', LH, 1, 1]] as const) {
      const at = vh + n * HAND.verts, root = rest(bone), fore = h.bones.indexOf(`${side}ForeArm`), len = 0.9 * root.distanceTo(rest(fore));
      const wrist = wristRing(pos, ji, wi, body.c[1], bone, fore, root, mirror) ?? plainWrist(0.38 * len, 0.33 * len);
      hands[side] = { at, root, body: { len, wrist, fit: this.fit } };
      for (let i = 0; i < HAND.verts; i++) {
        skinCol.toArray(col, (at + i) * 3);
        // Rigid on the hand bone; the wrist ring, like the pack's, half on the forearm.
        const q = (at + i) * 4; ji[q] = bone; wi[q] = i < 8 ? 128 : 255; ji[q + 1] = fore; wi[q + 1] = i < 8 ? 127 : 0;
      }
      for (let i = 0; i < ring.length; i += 3) {
        const o = th + n * ring.length + i;
        // The left hand is the right one mirrored, so its triangles turn the other way.
        idx[o] = ring[i] + at; idx[o + 1] = ring[i + (mirror > 0 ? 2 : 1)] + at; idx[o + 2] = ring[i + (mirror > 0 ? 1 : 2)] + at;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wi, 4, true)); g.setIndex(new THREE.BufferAttribute(idx.subarray(0, th + 2 * ring.length), 1));
    this.hands = new HandRig(g, `${look.outfit}|${this.fit.toFixed(3)}|${look.build ?? 0}|${look.muscle ?? 0}`, hands);
    // Knitted and printed designs: only the outerwear carries them, the rest of the body stays plain.
    if (coat?.motif.some((m) => m > 0)) {
      const uv = new Float32Array(all * 2), motif = new Float32Array(all);
      uv.set(coat.uv, v0 * 2); motif.set(coat.motif, v0);
      g.setAttribute('wearUv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('wearMotif', new THREE.BufferAttribute(motif, 1));
    }
    this.mesh = new THREE.SkinnedMesh(g, personMaterial);
    // Fixed bounds: cheaper than measuring the pose, and wide enough for every pose.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
    this.group.add(this.mesh);
    const worn = extra(look.extra, body.len);
    if (worn) list[H].add(worn);
    // Hairstyles and beards that the pack does not have are made in code; a hat of the pack covers a made hairstyle.
    for (const made of [hat ? null : hairdo(look.hair, look.hairColor, body.len), beard(look.beard, look.hairColor, body.len)]) if (made) list[H].add(made);
    this.skeleton = new THREE.Skeleton(list);
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    // Staff wear the bar's T-shirt: the BB on the chest.
    if (look.uniform) { this.print = chestPrint(pos, body.c[1], h.bones.indexOf('Spine2'), at.y); if (this.print) { this.group.add(this.print); this.print.bind(this.skeleton, new THREE.Matrix4()); } }
  }
  private print: THREE.SkinnedMesh | null = null;
  dispose(): void { this.group.removeFromParent(); this.mesh.geometry.dispose(); this.print?.geometry.dispose(); this.skeleton.dispose(); }
}
