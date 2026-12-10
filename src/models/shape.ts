import type { Appearance } from './look';

/**
 * The size of a body. The rig has no morph targets, so the shape is made by moving the body's own points before it is skinned (see `reshape`):
 * the bones, the walk and the seat stay exactly as they were. Height scales the whole figure. Every value is a whole number from -100 to 100,
 * and 0 is the pack's own body.
 */
export type Shape = Pick<Appearance, 'height' | 'build' | 'muscle'>;
export const SHAPE_MIN = -100, SHAPE_MAX = 100;
/** The five build steps and what each one means on the build scale. */
export const BUILDS: readonly (readonly [value: number, label: string])[] = [[-100, 'XS'], [-50, 'S'], [0, 'M'], [50, 'L'], [100, 'XL']];
/** Height at the ends of the scale: 8 % either way (about 13 cm). */
const HEIGHT_SPAN = 0.08;

export const clampShape = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(SHAPE_MIN, Math.min(SHAPE_MAX, Math.round(v))) : 0);
export const heightFactor = (s: Shape): number => 1 + (clampShape(s.height) / SHAPE_MAX) * HEIGHT_SPAN;
/** True for the pack's own body: nothing to reshape. */
export const isPlain = (s: Shape): boolean => !clampShape(s.build) && !clampShape(s.muscle);

/** How much each part is thicker (above 1) or thinner (below 1) than the pack's body. */
export function girth(s: Shape): { torsoX: number; torsoZ: number; arm: number; leg: number } {
  const b = clampShape(s.build) / SHAPE_MAX, m = clampShape(s.muscle) / SHAPE_MAX;
  return { torsoX: 1 + 0.15 * b + 0.1 * m, torsoZ: 1 + 0.17 * b + 0.05 * m, arm: 1 + 0.12 * b + 0.3 * m, leg: 1 + 0.14 * b + 0.07 * m };
}

type Region = 0 | 1 | 2 | 3;
const NONE: Region = 0, TORSO: Region = 1, ARM: Region = 2, LEG: Region = 3;
/** Which part of the body a bone belongs to. The neck, the head and the toes stay as they are. */
export const regionOf = (bone: string): Region => /^(Hips|Spine\d?|(Left|Right)Shoulder)$/.test(bone) ? TORSO : /^(Left|Right)(Arm|ForeArm|Hand)$/.test(bone) ? ARM : /^(Left|Right)(UpLeg|Leg|Foot)$/.test(bone) ? LEG : NONE;

/**
 * A copy of the rest-pose points with the build and the muscles applied. Each point moves by the weighted sum of what its two bones ask,
 * so there are no seams where parts meet. `arm` is the rest position of a shoulder joint (its height and depth, and how far out it is),
 * `legX` how far out the hip joints are.
 */
export function reshape(pos: Float32Array, ji: ArrayLike<number>, wi: ArrayLike<number>, count: number, regions: ArrayLike<number>, arm: { y: number; z: number; x: number }, legX: number, s: Shape): Float32Array {
  const out = Float32Array.from(pos);
  if (isPlain(s)) return out;
  const g = girth(s);
  for (let i = 0; i < count; i++) {
    const w = wi[i] / 255, a = regions[ji[i * 2]] as Region, b = regions[ji[i * 2 + 1]] as Region, k = [0, 0, 0, 0];
    k[a] += w; k[b] += 1 - w;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], side = x < 0 ? -1 : 1;
    let dx = 0, dy = 0, dz = 0;
    if (k[TORSO]) { dx += k[TORSO] * (x * g.torsoX - x); dz += k[TORSO] * (z * g.torsoZ - z); }
    if (k[ARM]) {
      // The whole arm moves out with the wider shoulder, and gets thicker round its own length.
      dx += k[ARM] * side * arm.x * (g.torsoX - 1);
      dy += k[ARM] * ((y - arm.y) * g.arm - (y - arm.y)); dz += k[ARM] * ((z - arm.z) * g.arm - (z - arm.z));
    }
    if (k[LEG]) {
      const cx = side * legX;
      dx += k[LEG] * (cx + (x - cx) * g.leg - x) + k[LEG] * side * legX * (g.torsoX - 1) * 0.5; dz += k[LEG] * (z * g.leg - z);
    }
    out[i * 3] = x + dx; out[i * 3 + 1] = y + dy; out[i * 3 + 2] = z + dz;
  }
  return out;
}
