import * as THREE from 'three';
import { loading } from '../loading';

type Ref = [offset: number, length: number];
export interface Piece { q: number; p: Ref; n: Ref; c: Ref; i: Ref; j?: Ref; w?: Ref; pal: [hex: string, part: number, slot: string][] }
interface AssetPiece extends Omit<Piece, 'pal'> { pal: string[]; slots: string[]; size: number[]; min: number[] }
interface Clip { frames: number; fps: number; tracks: Record<string, Ref>; hips: number[] | null }
interface Head {
  assets: Record<string, AssetPiece>; bodies: Record<string, Piece & { bones: number[][]; len: number }>;
  faces: Record<string, Piece>; hair: Record<string, Piece>; hats: Record<string, Piece>; beards: Record<string, Piece>; glasses: Record<string, Piece>;
  clips: Record<string, Clip>; parents: number[]; bones: string[];
}

/** Parts of a model that stand higher than this are left out: the air hockey table loses its two scoreboard posts. */
const TRIM_ABOVE: Record<string, number> = { 'air-hockey-table': 0.9 };
function trimmed(index: Uint16Array, pos: Float32Array, top: number): Uint32Array {
  const keep: number[] = [];
  for (let t = 0; t < index.length; t += 3) if (index[t] !== undefined && [0, 1, 2].every((k) => pos[index[t + k] * 3 + 1] <= top)) keep.push(index[t], index[t + 1], index[t + 2]);
  return new Uint32Array(keep);
}

/** All polymolly.dev models of the game, packed by scripts/pack-models.mjs. */
export class Pack {
  private constructor(readonly head: Head, private buf: ArrayBuffer, private base: number) {}

  static async load(url = '/models.pack'): Promise<Pack> {
    const res = await fetch(url);
    if (!res.ok || !res.body) throw new Error('models');
    // Read piece by piece, so the loading bar shows the real download.
    const total = Number(res.headers.get('content-length')) || 1.5e6, reader = res.body.getReader(), parts: BlobPart[] = [];
    for (let got = 0; ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; loading.progress(0.25 + 0.55 * Math.min(1, got / total)); }
    let buf = await new Blob(parts).arrayBuffer();
    // Some servers unpack gzip on their own.
    if (new Uint8Array(buf, 0, 2)[0] === 0x1f) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true);
    return new Pack(JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head, buf, 4 + n);
  }

  i8([o, n]: Ref) { return new Int8Array(this.buf, this.base + o, n); }
  u8([o, n]: Ref) { return new Uint8Array(this.buf, this.base + o, n); }
  i16([o, n]: Ref) { return new Int16Array(this.buf, this.base + o, n); }
  u16([o, n]: Ref) { return new Uint16Array(this.buf, this.base + o, n); }
  positions(p: { q: number; p: Ref }): Float32Array { const s = this.i16(p.p), o = new Float32Array(s.length); for (let i = 0; i < o.length; i++) o[i] = s[i] * p.q; return o; }

  /** Furniture with its colours baked into the corners. `tint` replaces palette slots. */
  asset(key: string, tint: Record<string, string> = {}): THREE.BufferGeometry {
    const a = this.head.assets[key];
    if (!a) throw new Error(`No model ${key}`);
    const cols = a.pal.map((hex, i) => new THREE.Color(tint[a.slots[i]] ?? hex)), c = this.u8(a.c), col = new Float32Array(c.length * 3), n8 = this.i8(a.n), nor = new Float32Array(n8.length);
    for (let i = 0; i < c.length; i++) cols[c[i]].toArray(col, i * 3);
    for (let i = 0; i < nor.length; i++) nor[i] = n8[i] / 127;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.positions(a), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const index = this.u16(a.i), top = TRIM_ABOVE[key];
    g.setIndex(new THREE.BufferAttribute(top === undefined ? new Uint32Array(index) : trimmed(index, g.getAttribute('position').array as Float32Array, top), 1));
    return g;
  }
  /** Palette slot name for every corner, used to pick out screens and windows. */
  slotOf(key: string): (corner: number) => string { const a = this.head.assets[key], c = this.u8(a.c); return (i) => a.slots[c[i]]; }
}
