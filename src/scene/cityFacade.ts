/**
 * Facades of the city ride in the look of the bar's own street (src/scene/street.ts): a ground floor with shop windows in wooden frames,
 * and upper floors with stone window frames. Near the rider the house models of cityHouses.ts stand in front of them. Walls are tinted per building; what is
 * painted on them (glass, frames) keeps its own colour, because the paint is an opaque part of the texture and the wall a transparent one.
 */
import * as THREE from 'three';
import type { BuildingTile, RoadTile } from '../game/osmTile';
import { BUILD_INDUSTRIAL } from '../game/osmTile';

/** A window bay is this wide and a storey this high, as on the bar's street; the ground floor is a little taller. */
export const BAY = 3, FLOOR = 3.2, GROUND = 3.6;
/** The narrowest street a pillar must not stand in. */
const STREET = 4, NEAR_ROAD = 1;

/** The walls of the house models along the bar's street, so a painted house far away and the model near the rider are the same house. */
export const WALLS: { upper: string; ground: string; tint: Record<string, string> }[] = [
  { upper: '#97573a', ground: '#97573a', tint: {} },
  { upper: '#c9a227', ground: '#bd9624', tint: { wall0: '#c39d26', wall1: '#c9a227', wall2: '#bd9624', wall3: '#cfa92f', wall4: '#b99222' } },
  { upper: '#b8a58a', ground: '#ad9a80', tint: { wall0: '#b3a085', wall1: '#b8a58a', wall2: '#ad9a80', wall3: '#bfac91', wall4: '#a9967c' } },
  { upper: '#7f8f86', ground: '#76867d', tint: { wall0: '#7b8b82', wall1: '#7f8f86', wall2: '#76867d', wall3: '#86968d', wall4: '#72827a' } },
];
/** How often each wall comes up: mostly brick and stone, a yellow house now and then, as on the bar's street. */
const PICK = [0, 2, 0, 3, 2, 0, 3, 1];
export interface Style { wall: number; upper: string; ground: string; shop: boolean; inset: number }
/** The same building always looks the same: its style comes from where it stands. */
export function styleOf(b: BuildingTile, ox: number, oz: number): Style {
  const h = Math.abs(Math.sin((b.x + ox) * 12.9898 + (b.z + oz) * 78.233) * 43758.5453), wall = PICK[Math.floor(h * 1000) % PICK.length];
  return { wall, upper: WALLS[wall].upper, ground: WALLS[wall].ground, shop: b.type !== BUILD_INDUSTRIAL, inset: h % 1 };
}

function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); if (!x) return null;
  x.clearRect(0, 0, w, h); draw(x);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false;
  return t;
}
/** One bay of an upper floor: a window with a stone frame, a cross and a sill. */
const upperTexture = () => paint(64, 64, (x) => {
  x.fillStyle = '#d9cbb0'; x.fillRect(14, 10, 36, 42); x.fillRect(11, 50, 42, 5);
  x.fillStyle = '#33445a'; x.fillRect(18, 14, 28, 34);
  x.fillStyle = '#6f8ba6'; x.fillRect(18, 14, 28, 10);
  x.fillStyle = '#d9cbb0'; x.fillRect(31, 14, 2, 34); x.fillRect(18, 29, 28, 2);
});
/** One bay of a ground floor: a big shop window in a wooden frame over a stone base. */
const shopTexture = () => paint(64, 128, (x) => {
  // Canvas y goes down.
  const y = (m: number) => 128 * (1 - m / GROUND);
  x.fillStyle = '#d9cbb0'; x.fillRect(0, y(0.35), 64, y(0) - y(0.35));
  x.fillStyle = '#5a3a26'; x.fillRect(5, y(2.85), 54, y(0.75) - y(2.85));
  x.fillStyle = '#3b4f5c'; x.fillRect(8, y(2.75), 48, y(0.85) - y(2.75));
  x.fillStyle = '#7fa0ad'; x.fillRect(8, y(2.75), 48, y(2.3) - y(2.75));
  x.fillStyle = '#5a3a26'; x.fillRect(23, y(2.75), 2, y(0.85) - y(2.75)); x.fillRect(39, y(2.75), 2, y(0.85) - y(2.75)); x.fillRect(8, y(2.32), 48, 2);
});

/** Walls keep their vertex colour where the texture is transparent and take the paint where it is opaque. */
function painted(m: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 paintTexel = texture2D(map, vMapUv);\n#endif')
      .replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb = mix(diffuseColor.rgb, paintTexel.rgb, paintTexel.a);\n#endif');
  };
  return m;
}
export const upperMat = painted(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const groundMat = painted(new THREE.MeshLambertMaterial({ vertexColors: true }));
let dressed = false;
/** The textures are drawn on the first tile, so nothing is painted for players who never ride out. */
export function dressFacades(): void {
  if (dressed) return; dressed = true;
  upperMat.map = upperTexture(); groundMat.map = shopTexture();
  upperMat.needsUpdate = groundMat.needsUpdate = true;
}
/** A corner of the texture that is bare wall. */
const BARE_UPPER: [number, number] = [0.02, 0.02];

class Faces {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = []; private idx: number[] = [];
  private c = new THREE.Color();
  get triangles(): number { return this.idx.length / 3; }
  /** A quad whose first edge runs from (ax, az) to (bx, bz), at the height y0 and, on the far side, y1 and pushed out by `out`. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, uv: [number, number][], hex: string): void {
    const k = this.pos.length / 3; this.c.set(hex);
    for (const [i, v] of [a, b, c, d].entries()) { this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.uv.push(...uv[i]); this.col.push(this.c.r, this.c.g, this.c.b); }
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  build(): THREE.BufferGeometry | null {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx);
    return g;
  }
}

/** Streets of one tile by 20 m cells, to ask whether a spot is on one. */
class Roads {
  private cells = new Map<string, [RoadTile['points'][0], RoadTile['points'][0], number][]>();
  constructor(roads: readonly RoadTile[]) {
    for (const r of roads) if (r.width >= STREET) for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1], b = r.points[i], pad = r.width / 2 + NEAR_ROAD;
      for (let p = Math.floor((Math.min(a.x, b.x) - pad) / 20); p <= Math.floor((Math.max(a.x, b.x) + pad) / 20); p++) for (let q = Math.floor((Math.min(a.z, b.z) - pad) / 20); q <= Math.floor((Math.max(a.z, b.z) + pad) / 20); q++) {
        const k = `${p},${q}`; (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push([a, b, r.width / 2]);
      }
    }
  }
  /** A pillar at this spot would stand in the way of traffic. */
  on(x: number, z: number): boolean {
    return (this.cells.get(`${Math.floor(x / 20)},${Math.floor(z / 20)}`) ?? []).some(([a, b, half]) => {
      const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < half + 0.6;
    });
  }
}

const UP = new THREE.Vector3(0, 1, 0);
/**
 * The houses of one tile as two meshes: everything above the ground floor, and the ground floors.
 * A `raised` house has a street under it: it starts above the ground floor, on pillars (a low one has nothing above and is not drawn).
 */
export function buildFacades(buildings: readonly BuildingTile[], raised: ReadonlySet<BuildingTile>, roads: readonly RoadTile[], ox: number, oz: number, winter: boolean): { upper: THREE.BufferGeometry | null; ground: THREE.BufferGeometry | null; triangles: number } {
  const up = new Faces(), down = new Faces(), near = new Roads(roads), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const b of buildings) {
    const s = styleOf(b, ox, oz), c = Math.cos(b.yaw), n = Math.sin(b.yaw), tall = b.h > GROUND + 1, over = raised.has(b), shop = s.shop && tall && !over, split = shop || over ? GROUND : 0;
    if (over && !tall) continue;
    // Local (u along w, v along d) to the tile: the same turn as three.js rotateY.
    const at = (u: number, v: number, y: number) => V(b.x + u * c + v * n, y, b.z - u * n + v * c);
    const roof = new THREE.Color(s.upper).multiplyScalar(0.78);
    const roofHex = winter ? '#f8fafc' : `#${roof.getHexString()}`;
    // Houses that share a wall on the map would flicker there: each is a few centimetres smaller than its neighbour.
    const inset = 0.02 + s.inset * 0.12, hw = b.w / 2 - inset, hd = b.d / 2 - inset;
    up.quad(at(-hw, hd, b.h), at(hw, hd, b.h), at(hw, -hd, b.h), at(-hw, -hd, b.h), UP, [BARE_UPPER, BARE_UPPER, BARE_UPPER, BARE_UPPER], roofHex);
    if (over) {
      up.quad(at(-hw, -hd, GROUND), at(hw, -hd, GROUND), at(hw, hd, GROUND), at(-hw, hd, GROUND), UP.clone().negate(), [BARE_UPPER, BARE_UPPER, BARE_UPPER, BARE_UPPER], '#8d867b');
      for (const [u, v] of [[-hw + 0.3, -hd + 0.3], [hw - 0.3, -hd + 0.3], [hw - 0.3, hd - 0.3], [-hw + 0.3, hd - 0.3]]) { const foot = at(u, v, 0); if (near.on(foot.x, foot.z)) continue; for (const [a0, b0, a1, b1] of [[-0.3, 0.3, 0.3, 0.3], [0.3, -0.3, -0.3, -0.3], [0.3, 0.3, 0.3, -0.3], [-0.3, -0.3, -0.3, 0.3]]) {
        const p = at(u + a0, v + b0, 0), q = at(u + a1, v + b1, 0), e = q.clone().sub(p).normalize();
        up.quad(p, q, at(u + a1, v + b1, GROUND), at(u + a0, v + b0, GROUND), V(-e.z, 0, e.x).negate(), [BARE_UPPER, BARE_UPPER, BARE_UPPER, BARE_UPPER], '#d9cbb0');
      } }
    }
    // Each side: its two ends going round so that the outside is in front, its outward direction, and its length.
    for (const [u0, v0, u1, v1, ou, ov] of [[-hw, hd, hw, hd, 0, 1], [hw, -hd, -hw, -hd, 0, -1], [hw, hd, hw, -hd, 1, 0], [-hw, -hd, -hw, hd, -1, 0]] as const) {
      const len = Math.hypot(u1 - u0, v1 - v0), out = V(ou * c + ov * n, 0, -ou * n + ov * c), bays = Math.max(1, Math.round(len / BAY)), floors = Math.max(1, Math.round((b.h - split) / FLOOR));
      up.quad(at(u0, v0, split), at(u1, v1, split), at(u1, v1, b.h), at(u0, v0, b.h), out, [[0, 0], [bays, 0], [bays, floors], [0, floors]], s.upper);
      if (!shop) continue;
      down.quad(at(u0, v0, 0), at(u1, v1, 0), at(u1, v1, GROUND), at(u0, v0, GROUND), out, [[0, 0], [bays, 0], [bays, 1], [0, 1]], s.ground);
    }
  }
  return { upper: up.build(), ground: down.build(), triangles: up.triangles + down.triangles };
}
