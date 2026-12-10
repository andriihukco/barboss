import * as THREE from 'three';
import type { Beverage, Vessel } from '../game/content';
import { tier } from './quality';

/** A glass in the hand is a little larger than life: it reads across the hall. */
export const GLASS_SCALE = 1.2;

type Pt = [number, number]; // [r, y] in metres
interface VD {
  W: Pt[]; // wall profile (revolution curve, starts on axis)
  L: Pt[]; // liquid profile (inner surface, start and end are the fill bounds)
  at: number; // grip height from foot
  wall: number; // grip radius
  tilt: number; // sip-tilt factor
  mat?: 'ceramic' | 'copper'; // default: glass
  saucer?: number; // saucer outer radius
  handle?: [number, number, number]; // [R, tube, centerY] for TorusGeometry half-ring
  handleBrass?: boolean; // true = brass, else same as body mat
  ice?: [number, number]; // [count, edge]
  salt?: boolean; // salt rim (caballito)
  straw?: boolean; // paper straw (jar)
  topT?: number; // top-layer thickness (foam, crema…)
  topDome?: number; // small cone above surface
}

// All measurements in metres. W and L begin on the axis at (.001, first_y).
const V: Record<Vessel, VD> = {
  rocks:    {W:[[.001,0],[.039,0],[.040,.012],[.043,.085]],               L:[[.036,.018],[.039,.062]],                                                     at:.045,wall:.042,tilt:1.0,ice:[2,.024]},
  coupe:    {W:[[.001,0],[.032,0],[.004,.006],[.004,.072],[.018,.079],[.042,.092],[.051,.104],[.052,.115]], L:[[.003,.079],[.016,.083],[.039,.093],[.048,.105],[.048,.109]],           at:.090,wall:.039,tilt:0.8},
  highball: {W:[[.001,0],[.030,0],[.033,.150]],                           L:[[.027,.008],[.029,.130]],                                                     at:.068,wall:.031,tilt:1.2,ice:[3,.020],topT:.035},
  copper:   {W:[[.001,0],[.036,0],[.044,.025],[.044,.060],[.040,.085],[.043,.095]], L:[[.034,.008],[.041,.025],[.041,.060],[.038,.087]],                      at:.050,wall:.044,tilt:1.1,mat:'copper',handle:[.026,.006,.052],handleBrass:true,ice:[3,.022]},
  demitasse:{W:[[.001,.006],[.017,.006],[.020,.014],[.027,.052]],          L:[[.015,.014],[.024,.047]],                                                     at:.034,wall:.024,tilt:1.2,mat:'ceramic',saucer:.052,handle:[.012,.004,.033],topT:.006},
  cup:      {W:[[.001,.006],[.034,.006],[.037,.012],[.037,.088]],          L:[[.033,.016],[.034,.081]],                                                     at:.048,wall:.037,tilt:1.0,mat:'ceramic',saucer:.072,handle:[.022,.0055,.047]},
  cappuccino:{W:[[.001,.006],[.024,.006],[.027,.016],[.044,.030],[.053,.050],[.056,.072]], L:[[.022,.018],[.040,.031],[.049,.050],[.052,.068]],                at:.045,wall:.051,tilt:0.9,mat:'ceramic',saucer:.082,handle:[.018,.0055,.050],topT:.016,topDome:.012},
  latte:    {W:[[.001,0],[.030,0],[.030,.006],[.020,.018],[.029,.050],[.042,.155]], L:[[.018,.022],[.026,.050],[.038,.140]],                                  at:.075,wall:.032,tilt:1.1,topT:.028,topDome:.008},
  tea:      {W:[[.001,.006],[.022,.006],[.030,.022],[.031,.032],[.020,.060],[.022,.070],[.031,.092]], L:[[.020,.012],[.027,.024],[.027,.033],[.017,.060],[.019,.070],[.025,.082]], at:.060,wall:.020,tilt:1.0,mat:'ceramic',saucer:.050},
  juice:    {W:[[.001,0],[.029,0],[.039,.115]],                           L:[[.026,.008],[.035,.100]],                                                     at:.058,wall:.034,tilt:1.1},
  jar:      {W:[[.001,0],[.036,0],[.043,.010],[.043,.096],[.033,.110],[.033,.130]], L:[[.039,.010],[.040,.096],[.031,.108]],                                  at:.055,wall:.043,tilt:1.1,handle:[.027,.006,.060],ice:[3,.022],straw:true},
  pint:     {W:[[.001,0],[.030,0],[.040,.105],[.046,.118],[.043,.132],[.043,.155]], L:[[.027,.010],[.037,.105],[.042,.118],[.040,.132],[.040,.148]],           at:.075,wall:.037,tilt:1.2,topT:.022,topDome:.008},
  mug:      {W:[[.001,0],[.047,0],[.047,.018],[.044,.022],[.044,.132],[.047,.138]], L:[[.039,.024],[.040,.134]],                                             at:.070,wall:.044,tilt:1.1,handle:[.034,.008,.070],topT:.024,topDome:.020},
  tulip:    {W:[[.001,0],[.032,0],[.005,.006],[.005,.034],[.032,.050],[.041,.075],[.030,.120],[.038,.150]], L:[[.004,.038],[.029,.051],[.037,.075],[.027,.120],[.030,.132]],           at:.068,wall:.038,tilt:1.0},
  redwine:  {W:[[.001,0],[.036,0],[.004,.006],[.004,.082],[.034,.095],[.047,.122],[.043,.155],[.035,.190]], L:[[.003,.088],[.031,.097],[.044,.122],[.043,.130]],                       at:.108,wall:.041,tilt:0.9},
  whitewine:{W:[[.001,0],[.032,0],[.004,.006],[.004,.100],[.024,.110],[.033,.135],[.032,.165],[.028,.195]], L:[[.003,.105],[.021,.112],[.030,.135],[.029,.155]],                       at:.125,wall:.029,tilt:1.0},
  flute:    {W:[[.001,0],[.030,0],[.004,.006],[.004,.075],[.017,.095],[.024,.140],[.023,.230]], L:[[.003,.082],[.014,.096],[.021,.140],[.020,.210]],           at:.125,wall:.023,tilt:1.3},
  shot:     {W:[[.001,0],[.019,0],[.026,.062]],                          L:[[.017,.013],[.023,.055]],                                                     at:.034,wall:.023,tilt:1.4},
  tumbler:  {W:[[.001,0],[.030,0],[.036,.082],[.039,.086],[.039,.105]], L:[[.027,.009],[.033,.082],[.035,.092]],                                            at:.052,wall:.033,tilt:1.1},
  balloon:  {W:[[.001,0],[.036,0],[.004,.006],[.004,.070],[.040,.085],[.061,.115],[.060,.140],[.052,.170]], L:[[.003,.076],[.037,.087],[.058,.115],[.057,.138]],                       at:.098,wall:.050,tilt:0.9,ice:[3,.022]},
  copita:   {W:[[.001,0],[.027,0],[.004,.005],[.004,.058],[.021,.070],[.027,.087],[.018,.125]], L:[[.003,.063],[.018,.071],[.024,.087],[.022,.100]],           at:.086,wall:.027,tilt:1.2},
  caballito:{W:[[.001,0],[.018,0],[.027,.105]],                          L:[[.016,.014],[.024,.088]],                                                     at:.055,wall:.023,tilt:1.4,salt:true},
  snifter:  {W:[[.001,0],[.034,0],[.006,.006],[.006,.028],[.038,.040],[.053,.065],[.046,.095],[.032,.122]], L:[[.005,.033],[.035,.042],[.050,.065],[.049,.073]],                       at:.058,wall:.050,tilt:0.8},
};

/** Tilt factor for sipping: how far each vessel tips at the lips. */
export const vesselTilt = (v: Vessel): number => V[v].tilt;

// ─── Shared materials ────────────────────────────────────────────────────────
/** The high tier swaps the flat Lambert of a shared material for a standard one that reflects the room; `pbr` says how glossy and how metallic. */
const high = tier() === 'high';
const mk = (color: string, o: THREE.MeshLambertMaterialParameters = {}, pbr?: { metalness: number; roughness: number }): THREE.Material => {
  const m = high && pbr ? new THREE.MeshStandardMaterial({ color, ...o, ...pbr }) : new THREE.MeshLambertMaterial({ color, ...o });
  m.userData.shared = true; return m;
};
const matGlass   = mk('#ffffff', { transparent: true, opacity: 0.35 }, { metalness: 0, roughness: 0.06 });
const matCeramic = mk('#f4efe4', { side: THREE.DoubleSide }, { metalness: 0, roughness: 0.28 });
const matCopper  = mk('#c87941', { side: THREE.DoubleSide }, { metalness: 0.85, roughness: 0.32 });
const matBrass   = mk('#d9b25a', {}, { metalness: 0.85, roughness: 0.3 });
const matMetal   = mk('#b9c0c6', {}, { metalness: 0.85, roughness: 0.28 });
const matIce     = mk('#eaf7ff', { transparent: true, opacity: 0.55 }, { metalness: 0, roughness: 0.12 });
// Glass is clearer face-on and shows its edge and the room's reflection at a slant, as real glass does.
if (high) matGlass.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    gl_FragColor.a = mix(diffuseColor.a, 0.92, pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0));`);
};
if (high) matGlass.customProgramCacheKey = () => 'glass-fresnel';
/** A drink's liquid: glossy on the high tier, so the surface and the glass edge pick up the light. */
const liquid = (color: string): THREE.Material => (high ? new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.14 }) : new THREE.MeshLambertMaterial({ color }));
const matSalt    = mk('#ffffff');
const matStraw   = mk('#e8483f');
const matLime    = mk('#4f8f2a');
const matOrange  = mk('#f08a0c');
const matLemon   = mk('#f2d21f');
const matCherry  = mk('#9c0f2c');
const matMint    = mk('#3f8a3c');
const matStem    = mk('#4d6b2a');
const matPepper  = mk('#c71f16');

// ─── Helpers ─────────────────────────────────────────────────────────────────
const profileH = (pts: Pt[]) => pts[pts.length - 1][1];
function interpProfile(pts: Pt[], y: number): number {
  if (y <= pts[0][1]) return pts[0][0];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][1] >= y) {
      const t = (y - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1]);
      return pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]);
    }
  }
  return pts[pts.length - 1][0];
}
const v2s = (pts: Pt[]) => pts.map(([r, y]) => new THREE.Vector2(r, y));
const lathe = (pts: Pt[], m: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(v2s(pts), 8), m);

// ─── Liquid-level geometry cache ─────────────────────────────────────────────
const STEPS = 8;
const liquidGeos = new Map<string, THREE.BufferGeometry>();

function buildLiquidGeo(vessel: Vessel, step: number): THREE.BufferGeometry {
  const L = V[vessel].L;
  const k = step / STEPS;
  const y0 = L[0][1], y1 = L[L.length - 1][1];
  const yClip = y0 + k * (y1 - y0);
  const pts: Pt[] = [[.001, y0]];
  for (let i = 0; i < L.length; i++) {
    const [r, y] = L[i];
    if (y < yClip) {
      pts.push([r, y]);
    } else {
      const [pr, py] = i > 0 ? L[i - 1] : L[0];
      const dy = y - py;
      const t = dy > 1e-9 ? (yClip - py) / dy : 0;
      pts.push([pr + t * (r - pr), yClip]);
      break;
    }
  }
  if (Math.abs(pts[pts.length - 1][1] - yClip) > 1e-6) pts.push([pts[pts.length - 1][0], yClip]);
  pts.push([.001, yClip]);
  const geo = new THREE.LatheGeometry(v2s(pts), 8);
  geo.userData.shared = true;
  return geo;
}

function getLiquidGeo(vessel: Vessel, k: number): THREE.BufferGeometry {
  const step = Math.max(1, Math.round(k * STEPS));
  const key = `${vessel}|${step}`;
  let g = liquidGeos.get(key);
  if (!g) liquidGeos.set(key, (g = buildLiquidGeo(vessel, step)));
  return g;
}

// ─── Public geometry sizes ───────────────────────────────────────────────────
/** Radius at the rim, total height, centre height and bottom-taper factor. */
export function glassSize(c: Pick<Beverage, 'glass'>): { r: number; h: number; y: number; low: number } {
  const d = V[c.glass], H = profileH(d.W), rimR = d.W[d.W.length - 1][0];
  const footR = d.W.find(([r]) => r > 0.01)?.[0] ?? rimR;
  return { r: rimR, h: H, y: H / 2, low: footR / rimR };
}

/** Where a hand holds a glass, in metres up from its foot, and the outer radius there. */
export function gripAt(c: Pick<Beverage, 'glass'>): { at: number; wall: number } {
  const d = V[c.glass];
  return { at: d.at, wall: d.wall };
}

// ─── Small parts, one geometry each however many glasses carry them ───────────
const parts = new Map<string, THREE.BufferGeometry>();
const shape = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => { let g = parts.get(key); if (!g) parts.set(key, (g = make())); return g; };
const slice = (r: number, t: number) => shape(`slice|${r}|${t}`, () => new THREE.CylinderGeometry(r, r, t, 8));

// ─── Garnish helpers ──────────────────────────────────────────────────────────
function addGarnish(g: THREE.Group, garnish: string, d: VD): void {
  const Rr = d.W[d.W.length - 1][0], H = profileH(d.W);
  if (garnish === 'Лайм') {
    const m = new THREE.Mesh(slice(.015, .005), matLime);
    m.rotation.set(Math.PI / 2, 0, 0.42); m.position.set(Rr + .002, H + .004, 0);
    g.add(m);
  } else if (garnish === 'Апельсин') {
    const m = new THREE.Mesh(slice(.026, .005), matOrange);
    m.rotation.set(Math.PI / 2, 0, 0.42); m.position.set(Rr + .002, H + .006, 0);
    g.add(m);
  } else if (garnish === 'Лимон') {
    const m = new THREE.Mesh(slice(.019, .007), matLemon);
    m.rotation.set(0, 0, Math.PI / 2); m.position.set(Rr, H + .004, 0);
    g.add(m);
  } else if (garnish === 'Вишня') {
    const cherry = new THREE.Mesh(shape('cherry', () => new THREE.SphereGeometry(.010, 6, 4)), matCherry);
    cherry.position.set(Rr * .6, H + .002, 0); g.add(cherry);
    const stem = new THREE.Mesh(shape('stem', () => new THREE.CylinderGeometry(.001, .001, .028, 4)), matStem);
    stem.position.set(Rr * .6, H + .016, 0); g.add(stem);
  } else if (garnish === 'М’ята') {
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(shape('leaf', () => new THREE.SphereGeometry(.011, 5, 3)), matMint);
      leaf.scale.set(.55, .14, 1); leaf.rotation.y = i * 2.1;
      leaf.position.set(Rr * .4 + Math.cos(i * 2.1) * .009, H + i * .004, Math.sin(i * 2.1) * .009);
      g.add(leaf);
    }
  } else if (garnish === 'Стручок перцю') {
    const pepper = new THREE.Mesh(shape('pepper', () => new THREE.ConeGeometry(.007, .060, 5)), matPepper);
    pepper.rotation.z = .44; pepper.position.set(Rr * .6 + .020, H - .010, 0);
    g.add(pepper);
  }
}

// ─── Glass mesh construction ──────────────────────────────────────────────────
const made = new Map<string, THREE.Group>();
const cached = (key: string, build: () => THREE.Group): THREE.Group => {
  let t = made.get(key);
  if (!t) {
    made.set(key, (t = build()));
    t.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.userData.shared = true;
        (m.material as THREE.Material).userData.shared = true;
      }
    });
  }
  return t.clone(true);
};

/** Glasses and grips are built once per vessel + colour; every instance is a clone sharing geometry and materials. */
export const glassMesh = (c: Pick<Beverage, 'color' | 'glass'> & { top?: string; garnish?: string }): THREE.Group =>
  cached(`${c.glass}|${c.color}|${c.top ?? ''}|${c.garnish ?? ''}`, () => buildGlass(c));

function buildGlass(c: Pick<Beverage, 'color' | 'glass'> & { top?: string; garnish?: string }): THREE.Group {
  const g = new THREE.Group();
  const d = V[c.glass];
  const H = profileH(d.W);
  const bodyMat = d.mat === 'ceramic' ? matCeramic : d.mat === 'copper' ? matCopper : matGlass;

  // Body
  const body = lathe(d.W, bodyMat);
  body.name = 'body';
  g.add(body);

  // Liquid (initial: full)
  const liq = new THREE.Mesh(getLiquidGeo(c.glass, 1), liquid(c.color));
  liq.name = 'liquid'; liq.userData.vessel = c.glass;
  g.add(liq);

  // Top layer (foam / crema / milk foam)
  if (c.top && d.topT) {
    const L = d.L, surfY = L[L.length - 1][1], topR = L[L.length - 1][0] + .0005;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(topR, topR, d.topT, 8), new THREE.MeshLambertMaterial({ color: c.top }));
    top.name = 'top'; top.position.y = surfY;
    g.add(top);
    if (d.topDome) {
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(.001, topR, d.topDome, 8), new THREE.MeshLambertMaterial({ color: c.top }));
      dome.position.y = surfY + d.topDome / 2 + d.topT / 2; dome.name = 'topDome';
      g.add(dome);
    }
  }

  // Saucer (ceramic cups; a hand takes the cup without it)
  if (d.saucer) {
    const R = d.saucer;
    const saucer = lathe([[.001,0],[R*.6,0],[R,.010],[R-.004,.010],[R*.55,.006],[.001,.006]], matCeramic);
    saucer.name = 'saucer';
    g.add(saucer);
  }

  // Handle (a half ring on +x)
  if (d.handle) {
    const [R, tube, cy] = d.handle;
    const hMat = d.handleBrass ? matBrass : bodyMat;
    // Upright, bulging away from the wall.
    const hGeo = new THREE.TorusGeometry(R, tube, 4, 6, Math.PI).rotateZ(-Math.PI / 2);
    const handle = new THREE.Mesh(hGeo, hMat);
    handle.name = 'handle'; handle.position.set(d.wall, cy, 0);
    g.add(handle);
  }

  // Ice cubes
  if (d.ice) {
    const [count, e] = d.ice;
    const L = d.L, surfY = L[L.length - 1][1];
    const iy = Math.max(surfY - e * .35, L[0][1] + e * .5);
    for (let i = 0; i < count; i++) {
      const cube = new THREE.Mesh(shape(`ice|${e}`, () => new THREE.BoxGeometry(e, e, e)), matIce);
      cube.rotation.set(i * 1.1, i * .9 + .5, i * .7);
      cube.position.set(Math.cos(i * 2.1) * d.wall * .5, iy, Math.sin(i * 2.1) * d.wall * .5);
      g.add(cube);
    }
  }

  // Salt rim (caballito)
  if (d.salt) {
    const rr = d.W[d.W.length - 1][0] + .001;
    const salt = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, .006, 8, 1, true), matSalt);
    salt.name = 'salt'; salt.position.y = H - .003;
    g.add(salt);
  }

  // Straw (jar only) – 5-sided cylinder, tilted 15° outward
  if (d.straw) {
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .160, 5, 1, true), matStraw);
    straw.name = 'straw'; straw.rotation.z = -Math.PI * 15 / 180; straw.position.set(.006, .089, 0);
    g.add(straw);
  }

  // Metal band (jar neck ring)
  if (c.glass === 'jar') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .010, 8, 1, true), matMetal);
    band.name = 'band'; band.position.y = .119;
    g.add(band);
  }

  // Garnish
  if (c.garnish) addGarnish(g, c.garnish, d);

  return g;
}

/** A cup is taken off its saucer: whoever holds one in the hand calls this on their own copy. */
export const offSaucer = (g: THREE.Group): THREE.Group => { g.getObjectByName('saucer')?.removeFromParent(); return g; };

/** How much drink is left, 0–1: liquid clips from the top down. */
export function setLevel(g: THREE.Object3D, k: number): void {
  const lm = g.getObjectByName('liquid') as THREE.Mesh | undefined;
  if (!lm) return;
  lm.visible = k > 0.02;
  if (k > 0.02) {
    const vessel = lm.userData.vessel as Vessel;
    const geo = getLiquidGeo(vessel, k);
    if (lm.geometry !== geo) lm.geometry = geo;
  }
  const tm = g.getObjectByName('top') as THREE.Mesh | undefined, dome = g.getObjectByName('topDome');
  if (dome) dome.visible = k > 0.02;
  if (tm) {
    tm.visible = k > 0.02;
    if (k > 0.02) {
      const vessel = lm.userData.vessel as Vessel;
      const L = V[vessel].L, y0 = L[0][1], y1 = L[L.length - 1][1];
      tm.position.y = y0 + k * (y1 - y0);
      const dm = g.getObjectByName('topDome') as THREE.Mesh | undefined;
      if (dm && V[vessel].topT && V[vessel].topDome) {
        dm.position.y = tm.position.y + (V[vessel].topDome! + V[vessel].topT!) / 2;
      }
    }
  }
}

// ─── Grip mesh ───────────────────────────────────────────────────────────────
/** Fingers round a glass: four curled arcs on the far side, a thumb on the near side, a palm block.
 *  `palm` = angle round the glass where the palm rests (0=+x, positive towards -z). */
export const gripMesh = (c: Pick<Beverage, 'glass'>, skin: string, palm: number, wrap: 1 | -1 = 1): THREE.Group =>
  cached(`grip|${c.glass}|${skin}|${palm}|${wrap}`, () => buildGrip(c, skin, palm, wrap));

function buildGrip(c: Pick<Beverage, 'glass'>, skin: string, palm: number, wrap: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const d = V[c.glass], H = profileH(d.W);
  const at = d.at, step = Math.min(0.017, H / 5);
  const rr = (y: number) => interpProfile(d.W, y) + 0.008;
  const mat = new THREE.MeshLambertMaterial({ color: skin, flatShading: true });
  const arc = (rad: number, tube: number, len: number, from: number, yy: number) => {
    const geo = shape(`finger|${rad}|${tube}|${len}|${from}`, () => new THREE.TorusGeometry(rad, tube, 4, 6, len).rotateX(-Math.PI / 2).rotateY(from));
    const m = new THREE.Mesh(geo, mat); m.position.y = yy; return m;
  };
  ([2.3, 2.15, 1.95, 1.6] as const).forEach((len, i) => {
    const yy = at + step * (1.5 - i);
    g.add(arc(rr(yy), 0.0085 - i * 0.0007, len, wrap > 0 ? palm + 0.15 : palm - 0.15 - len, yy));
  });
  g.add(arc(rr(at + step * 2), 0.0095, 1.25, wrap > 0 ? palm - 1.4 : palm + 0.15, at + step * 2));
  const palmBlock = new THREE.Mesh(shape(`palm|${step}`, () => new THREE.BoxGeometry(0.024, step * 4 + 0.03, 0.07)), mat);
  const dist = rr(at) + 0.012;
  palmBlock.position.set(Math.cos(palm) * dist, at, -Math.sin(palm) * dist);
  palmBlock.rotation.y = palm;
  g.add(palmBlock);
  return g;
}

/** Export vessel data for use in goods.ts studio thumbnails. */
export { V as VESSEL_DATA };

/**
 * Map a Vessel to the string that HandShape expects.
 * The 'cup' vessel (Americano mug) would collide with the 'cup' HandShape (a cupped-palm
 * resting pose), so it maps to 'cappuccino' — a similar ceramic cup grip.
 * No import from hands.ts: that module already imports from glass.ts.
 */
export const vesselShape = (v: Vessel): string => v === 'cup' ? 'cappuccino' : v;
