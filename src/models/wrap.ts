import * as THREE from 'three';

/**
 * A garment cut from the body's own surface: the outfit's triangles between the hem and the collar (and along the arms to the
 * cuffs) are clipped there, split once, pushed a little outwards and smoothed. The cloth then has the body's real shape (chest,
 * waist, shoulder blades) instead of a tube's, every point takes the exact skin of the place it was cut from, so it bends, sits and
 * breathes with the body, and the outfit under a closed garment can be hidden.
 */
export interface WrapBody { pos: ArrayLike<number>; ji: ArrayLike<number>; wi: ArrayLike<number>; count: number; idx: ArrayLike<number>; /** 1 for the vertices of the outfit's shirt or jacket: under a closed garment they are hidden below its hem too, so a long shirt does not hang out. */ upper?: ArrayLike<number> }
export type Part = 'torso' | 'left' | 'right';
export interface WrapOptions {
  /** Main bone of every body vertex to the part it belongs to, or null for parts never covered (head, hands, lower legs). */
  part: (bone: number) => Part | null;
  /** Lowest and highest height of the torso cloth, and how far along each arm (|x|) the sleeves reach; 0 for no sleeves. */
  hem: number; collar: number; cuff: number;
  /** How far the cloth stands off the body, on the torso and on the arms; `puff` adds quilted channels of that depth. */
  pad: number; armPad: number; puff?: number;
}
export interface WrapPoint { p: THREE.Vector3; n: THREE.Vector3; part: Part; skin: [number[], number[]] }
export interface Wrap { tris: WrapPoint[][]; /** 1 for every body vertex the cloth covers, so the outfit under it can be left out. */ hidden: Uint8Array }

type Skin = Map<number, number>;
const dominant = (b: WrapBody, i: number) => (b.wi[i] >= 128 ? b.ji[i * 2] : b.ji[i * 2 + 1]);

export function wrapBody(body: WrapBody, o: WrapOptions): Wrap {
  // Welded points: the outfit is flat-shaded, so each corner is stored once per face; weld them to smooth across faces.
  const pos: THREE.Vector3[] = [], skin: Skin[] = [], part: Part[] = [], key = new Map<string, number>();
  const weld = (i: number) => {
    const k = `${Math.round(body.pos[i * 3] * 2e4)},${Math.round(body.pos[i * 3 + 1] * 2e4)},${Math.round(body.pos[i * 3 + 2] * 2e4)}`;
    let w = key.get(k);
    if (w === undefined) {
      w = pos.length; key.set(k, w);
      pos.push(new THREE.Vector3(body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]));
      const s: Skin = new Map(), a = body.wi[i] / 255;
      s.set(body.ji[i * 2], a); if (a < 1) s.set(body.ji[i * 2 + 1], (s.get(body.ji[i * 2 + 1]) ?? 0) + 1 - a);
      skin.push(s); part.push(o.part(dominant(body, i)) ?? 'torso');
    }
    return w;
  };
  const mix = (a: number, b: number, t: number, k: string) => {
    let w = key.get(k);
    if (w !== undefined) return w;
    w = pos.length; key.set(k, w);
    pos.push(pos[a].clone().lerp(pos[b], t));
    const s: Skin = new Map();
    for (const [j, x] of skin[a]) s.set(j, (s.get(j) ?? 0) + x * (1 - t));
    for (const [j, x] of skin[b]) s.set(j, (s.get(j) ?? 0) + x * t);
    skin.push(s); part.push(part[a]);
    return w;
  };
  // Inside the garment: the torso between hem and collar, an arm up to its cuff.
  const planes = (p: Part): [axis: 0 | 1, sign: 1 | -1, at: number][] => (p === 'torso' ? [[1, 1, o.hem], [1, -1, o.collar]] : p === 'left' ? [[0, -1, o.cuff]] : [[0, 1, -o.cuff]]);
  const side = (v: THREE.Vector3, [axis, sign, at]: [0 | 1, 1 | -1, number]) => sign * ((axis ? v.y : v.x) - at);

  let tris: number[][] = [];
  for (let t = 0; t < body.idx.length; t += 3) {
    const c = [body.idx[t], body.idx[t + 1], body.idx[t + 2]], parts = c.map((i) => o.part(dominant(body, i)));
    if (parts.some((p) => p === null)) continue;
    // A triangle across the shoulder joint belongs to the torso, so the shoulder is covered in one piece.
    const p: Part = parts.includes('torso') ? 'torso' : (parts[0] as Part);
    if (p !== 'torso' && !o.cuff) continue;
    let poly = c.map(weld);
    for (const [k, pl] of planes(p).entries()) {
      const next: number[] = [];
      for (let e = 0; e < poly.length; e++) {
        const a = poly[e], b = poly[(e + 1) % poly.length], da = side(pos[a], pl), db = side(pos[b], pl);
        if (da >= 0) next.push(a);
        if ((da >= 0) !== (db >= 0)) next.push(mix(a, b, da / (da - db), `c${Math.min(a, b)}-${Math.max(a, b)}-${p}${k}`));
      }
      poly = next;
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    for (let k = 1; k + 1 < poly.length; k++) tris.push([poly[0], poly[k], poly[k + 1]]);
  }
  // Split each triangle in four, so the smoothing has points to bend.
  tris = tris.flatMap(([a, b, c]) => {
    const m = (x: number, y: number) => mix(x, y, 0.5, `m${Math.min(x, y)}-${Math.max(x, y)}`), ab = m(a, b), bc = m(b, c), ca = m(c, a);
    return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
  });
  const normals = (at: THREE.Vector3[]) => {
    const n = at.map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (const [a, b, c] of tris) { e1.subVectors(at[b], at[a]); e2.subVectors(at[c], at[a]); const f = e1.cross(e2); n[a].add(f); n[b].add(f); n[c].add(f); }
    return n.map((v) => (v.lengthSq() ? v.normalize() : v.set(0, 1, 0)));
  };
  // Out from the body, then smoothed; smoothing pulls corners in, so no point may end up nearer the body than it was pushed.
  const n0 = normals(pos), out = pos.map((p, i) => {
    const pad = part[i] === 'torso' ? o.pad : o.armPad, along = part[i] === 'torso' ? p.y : Math.abs(p.x);
    return p.clone().addScaledVector(n0[i], pad + (o.puff ? o.puff * (0.5 + 0.5 * Math.cos((along * Math.PI * 2) / 0.085)) : 0));
  });
  const near = tris.reduce((m, [a, b, c]) => { for (const [x, y] of [[a, b], [b, c], [c, a]]) { m[x].add(y); m[y].add(x); } return m; }, pos.map(() => new Set<number>()));
  let cur = out;
  for (let it = 0; it < 3; it++) cur = cur.map((p, i) => { if (!near[i].size) return p; const c = new THREE.Vector3(); for (const j of near[i]) c.add(cur[j]); return p.clone().lerp(c.divideScalar(near[i].size), 0.5); });
  cur = cur.map((p, i) => p.addScaledVector(n0[i], Math.max(0, out[i].clone().sub(p).dot(n0[i]))));
  const nn = normals(cur);

  const top = (s: Skin): [number[], number[]] => {
    const e = [...s].filter(([, w]) => w > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = e.reduce((x, [, w]) => x + w, 0) || 1, j = [0, 0, 0, 0], w = [0, 0, 0, 0];
    e.forEach(([b, x], k) => { j[k] = b; w[k] = Math.round((x / sum) * 255); });
    w[0] += 255 - w.reduce((x, y) => x + y, 0);
    return [j, w];
  };
  const skins = skin.map(top);
  const hidden = new Uint8Array(body.count);
  for (let i = 0; i < body.count; i++) {
    const p = o.part(dominant(body, i)), x = Math.abs(body.pos[i * 3]), y = body.pos[i * 3 + 1];
    if (p === 'torso' ? (y > o.hem + 0.012 || (o.cuff && body.upper?.[i] && y > o.hem - 0.3)) && y < o.collar - 0.012 : p && o.cuff ? x < o.cuff - 0.012 : false) hidden[i] = 1;
  }
  return { tris: tris.map((t) => t.map((i) => ({ p: cur[i], n: nn[i], part: part[i], skin: skins[i] }))), hidden };
}
