// Packs .models/*.glb into one compact file for the game: public/models.pack (gzip).
// People are split into outfits, faces, hair, hats, beards and glasses so players can mix them.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const root = new URL('../', import.meta.url);
const list = JSON.parse(readFileSync(new URL('scripts/models.json', root)));
const SIZE = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, DIM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, READ = { 5121: 'readUInt8', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' };

function load(key) {
  const b = readFileSync(new URL(`.models/${key}.glb`, root)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], d = DIM[a.type], s = SIZE[a.componentType], step = v.byteStride ?? d * s, out = new Float32Array(a.count * d);
    for (let e = 0; e < a.count; e++) for (let k = 0; k < d; k++) out[e * d + k] = bin[READ[a.componentType]]((v.byteOffset ?? 0) + (a.byteOffset ?? 0) + e * step + k * s);
    return out;
  };
  const pal = j.asset.extras.polymolly.palette;
  return { j, acc, pal, swatch: (u) => Math.min(pal.swatches.length - 1, Math.floor((u * pal.width) / pal.cell_px)) };
}
function compose(node) {
  const t = node.translation ?? [0, 0, 0], [x, y, z, w] = node.rotation ?? [0, 0, 0, 1], s = node.scale ?? [1, 1, 1];
  return [[(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y - z * w) * s[1], 2 * (x * z + y * w) * s[2], t[0]], [2 * (x * y + z * w) * s[0], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z - x * w) * s[2], t[1]], [2 * (x * z - y * w) * s[0], 2 * (y * z + x * w) * s[1], (1 - 2 * (x * x + y * y)) * s[2], t[2]]];
}
const apply = (m, p, w) => m.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3] * w);

const chunks = []; let size = 0;
function store(arr) { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), at = size; chunks.push(b); size += b.length; const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } return [at, arr.length]; }
/** tris: [{p,n,c,j?,w?} x3]; welds equal corners and quantises. */
function piece(tris, skinned) {
  if (!tris.length) return null;
  let ext = 0; for (const t of tris) for (const v of t) for (const c of v.p) ext = Math.max(ext, Math.abs(c));
  const q = ext / 32760, map = new Map(), P = [], N = [], C = [], J = [], W = [], I = [];
  for (const t of tris) for (const v of t) {
    const p = v.p.map((x) => Math.round(x / q)), nn = v.n.map((x) => Math.round(x * 127)), row = [...p, ...nn, v.c, ...(v.s ?? [])], k = row.join();
    let i = map.get(k);
    if (i === undefined) { i = map.size; map.set(k, i); P.push(...p); N.push(...nn); C.push(v.c); if (skinned) { J.push(v.s[0], v.s[1]); W.push(v.s[2]); } }
    I.push(i);
  }
  return { q, p: store(new Int16Array(P)), n: store(new Int8Array(N)), c: store(new Uint8Array(C)), i: store(map.size > 65535 ? new Uint32Array(I) : new Uint16Array(I)), ...(skinned ? { j: store(new Uint8Array(J)), w: store(new Uint8Array(W)) } : {}) };
}
const out = { assets: {}, bodies: {}, faces: {}, hair: {}, hats: {}, beards: {}, glasses: {}, clips: {} };

for (const key of Object.keys(list.assets)) {
  const m = load(key), tris = [];
  const visit = (i, parents) => {
    const node = m.j.nodes[i], leaf = key === 'apron-bus-open' && /^door_\d+_([rf])/.exec(node.name ?? '');
    // The site opens these doors while drawing; here every leaf is swung out for good.
    if (leaf) { const a = ((leaf[1] === 'r') === node.translation[0] > 0 ? 1 : -1) * Math.SQRT1_2; node.rotation = [0, a, 0, Math.SQRT1_2]; }
    const chain = [compose(node), ...parents];
    if (node.mesh !== undefined && !/^col_/.test(node.name ?? '')) for (const pr of m.j.meshes[node.mesh].primitives) {
      const P = m.acc(pr.attributes.POSITION), N = m.acc(pr.attributes.NORMAL), U = m.acc(pr.attributes.TEXCOORD_0), I = m.acc(pr.indices);
      for (let t = 0; t < I.length; t += 3) tris.push([0, 1, 2].map((k) => {
        const v = I[t + k]; let p = [...P.subarray(v * 3, v * 3 + 3)], n = [...N.subarray(v * 3, v * 3 + 3)];
        for (const c of chain) { p = apply(c, p, 1); n = apply(c, n, 0); }
        return { p, n, c: m.swatch(U[v * 2]), part: node.name };
      }));
    }
    for (const c of node.children ?? []) visit(c, chain);
  };
  for (const i of m.j.scenes[m.j.scene ?? 0].nodes) visit(i, []);
  const meta = JSON.parse(readFileSync(new URL(`.models/${key}.json`, root)));
  // Pets walk: their head, tail and each leg stay separate.
  if (/^(dog|cat)-/.test(key)) {
    const bags = {};
    for (const t of tris) { const mid = (i) => t.reduce((a, v) => a + v.p[i], 0), n = t[0].part; (bags[n === 'legs' ? `leg${+(mid(0) > 0) + 2 * +(mid(2) > 0)}` : n === 'collar' ? 'body' : n] ??= []).push(t); }
    for (const [part, list] of Object.entries(bags)) {
      const lo = [0, 1, 2].map((i) => Math.min(...list.flat().map((v) => v.p[i]))), hi = [0, 1, 2].map((i) => Math.max(...list.flat().map((v) => v.p[i])));
      out.assets[`${key}:${part}`] = { ...piece(list), pal: m.pal.swatches.map((s) => s.hex), slots: m.pal.swatches.map((s) => s.slot), size: hi.map((v, i) => v - lo[i]), min: lo };
    }
    continue;
  }
  out.assets[key] = { ...piece(tris), pal: m.pal.swatches.map((s) => s.hex), slots: m.pal.swatches.map((s) => s.slot), size: Object.values(meta.size_m), min: Object.values(meta.bounds_m.min) };
}

// Which part of the look each palette colour belongs to: 0 fixed, 1 skin, 2 hair, 3 top, 4 layer, 5 bottom, 6 shoes, 7 hat, 8 glasses
const HAIR = /^(hair|hairTie|hairAcc)$/, HAT = /^(hatColor|cap[A-Z]|beanie|headphones|eyeshade)/, DROP = /^(satchel|pack|lanyard|propR|glassesColor|headphones|bowTie\$)/;
const cls = (s, skin) => (s.hex === skin || /^(skin|lips)$/.test(s.slot) ? 1 : /^(hair|brow|stubble)$/.test(s.slot) ? 2 : HAT.test(s.slot) ? 7 : s.slot === 'glassesColor' ? 8
  : /Button|Cord|Buckle|^bowTie|^tie|Panel|scarf/.test(s.slot) ? 0 : /^(tshirt|shirt|hoodie|dress|slRoll)/.test(s.slot) ? 3 : /^(jacket|blazer|vest|cardigan|skiJacket|shawl|apron)/.test(s.slot) ? 4
  : /^(jeans|trousers|shorts|trunks|skirt|waistband|legwear)/.test(s.slot) ? 5 : /^(shoes|shoeVamp|sneakers|boots|sandals)$/.test(s.slot) ? 6 : 0);
const USE = {
  faces: ['commuter', 'commuter-f'], hair: ['commuter', 'suburban-mom', 'commuter-f', 'metalhead-f', 'roller-skater-f', 'power-suit-f', 'villager-f'],
  hats: ['session-player-f', 'apres-guest-f', 'bartender', 'jazz-elder', 'trucker'], beards: ['shop-clerk', 'van-cruiser', 'metalhead'], glasses: ['student-m', 'professor', 'van-cruiser'],
};
const BONES = [];
for (const key of Object.keys(list.characters)) {
  const m = load(key), { j } = m, skin = m.pal.swatches.find((s) => s.slot === 'skin').hex, joints = j.skins[0].joints;
  const parent = new Map(); j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
  const names = joints.map((i) => j.nodes[i].name.replace('mixamorig:', ''));
  const local = joints.map((i) => (j.nodes[i].translation ?? [0, 0, 0]).map((v) => +v.toFixed(4)));
  const par = joints.map((i) => joints.indexOf(parent.get(i)));
  if (!BONES.length) BONES.push(...names); else if (names.join() !== BONES.join()) throw new Error(`bones differ: ${key}`);
  out.parents = par;
  const world = local.map((_, i) => { let p = [0, 0, 0]; for (let k = i; k >= 0; k = par[k]) p = p.map((v, d) => v + local[k][d]); return p; });
  const H = names.indexOf('Head'), head = world[H], len = local[names.indexOf('HeadTop_End')][1];
  const bags = { body: [], face: [], hair: [], hat: [], beard: [], glasses: [] };
  for (const node of j.nodes) if (node.mesh !== undefined) for (const pr of j.meshes[node.mesh].primitives) {
    const P = m.acc(pr.attributes.POSITION), N = m.acc(pr.attributes.NORMAL), U = m.acc(pr.attributes.TEXCOORD_0), JJ = m.acc(pr.attributes.JOINTS_0), WW = m.acc(pr.attributes.WEIGHTS_0), I = m.acc(pr.indices);
    for (let t = 0; t < I.length; t += 3) {
      const c = m.swatch(U[I[t] * 2]), slot = m.pal.swatches[c].slot;
      const bag = slot === 'stubble' ? 'beard' : slot === 'glassesColor' ? 'glasses' : HAT.test(slot) ? 'hat' : HAIR.test(slot) ? 'hair' : node.name === 'head' ? 'face' : 'body';
      if (bag === 'body' && DROP.test(slot)) continue;
      bags[bag].push([0, 1, 2].map((k) => {
        const v = I[t + k], p = [...P.subarray(v * 3, v * 3 + 3)], n = [...N.subarray(v * 3, v * 3 + 3)];
        if (bag !== 'body') return { p: p.map((x, d) => (x - head[d]) / len), n, c };
        const inf = [0, 1, 2, 3].map((q) => [WW[v * 4 + q], JJ[v * 4 + q]]).sort((a, b) => b[0] - a[0]);
        return { p, n, c, s: [inf[0][1], inf[1][0] ? inf[1][1] : inf[0][1], Math.round((inf[0][0] / (inf[0][0] + inf[1][0])) * 255)] };
      }));
    }
  }
  // Moustaches and beards are modelled as hair: low on the front of the face.
  if (['metalhead', 'van-cruiser', 'bartender'].includes(key)) { const front = (t) => (t[0].p[1] + t[1].p[1] + t[2].p[1]) / 3 < 0.42 && (t[0].p[2] + t[1].p[2] + t[2].p[2]) / 3 > 0.02; bags.beard = bags.hair.filter(front); bags.hair = bags.hair.filter((t) => !front(t)); }
  const pal = m.pal.swatches.map((s) => [s.hex, s.slot === 'lips' ? 9 : cls(s, skin), s.slot]);
  out.bodies[key] = { ...piece(bags.body, true), pal, bones: local, len };
  const kinds = { faces: bags.face, hair: bags.hair, hats: [...bags.hat, ...bags.hair], beards: bags.beard, glasses: bags.glasses };
  for (const [kind, keys] of Object.entries(USE)) if (keys.includes(key)) out[kind][key] = { ...piece(kinds[kind]), pal };
  // Animation clips come from one person; everybody shares the same rest pose.
  if (j.animations.length > 2) for (const a of j.animations) {
    const fps = 15, dur = Math.max(...a.samplers.map((s) => j.accessors[s.input].max[0])), frames = Math.max(1, Math.round(dur * fps)), tracks = {}; let hips = null;
    for (const c of a.channels) {
      const s = a.samplers[c.sampler], T = m.acc(s.input), V = m.acc(s.output), name = names[joints.indexOf(c.target.node)], d = c.target.path === 'rotation' ? 4 : 3, o = [];
      for (let f = 0; f < frames; f++) {
        const t = f / fps; let k = 0; while (k < T.length - 2 && T[k + 1] < t) k++;
        const k2 = Math.min(k + 1, T.length - 1), u = k2 === k ? 0 : Math.min(1, Math.max(0, (t - T[k]) / (T[k2] - T[k])));
        let dot = 0; for (let q = 0; q < d; q++) dot += V[k * d + q] * V[k2 * d + q];
        for (let q = 0; q < d; q++) o.push(V[k * d + q] * (1 - u) + V[k2 * d + q] * (d === 4 && dot < 0 ? -u : u));
      }
      if (d === 4) tracks[name] = store(new Int16Array(o.map((v) => Math.round(v * 32767)))); else if (name === 'Hips') hips = o.map((v) => +(v / local[0][1]).toFixed(4));
    }
    out.clips[a.name] = { frames, fps, tracks, hips };
  }
}
// Embroidered shirts: white cloth with cherry-red collar, front and cuffs.
const embroider = (from, trousers) => ({ ...out.bodies[from], pal: out.bodies[from].pal.map(([hex, part, slot]) => (/Trim|Placket/.test(slot) ? ['#b3123d', 0, slot] : part === 3 && /shirt|tshirt|slRoll/.test(slot) ? [slot.startsWith('slRoll') ? '#b3123d' : '#f4f0e6', slot.startsWith('slRoll') ? 0 : 3, slot] : part === 5 ? [trousers, 5, slot] : slot === 'wristbandArm' ? ['#b3123d', 0, slot] : /snkCollar|soleColor/.test(slot) ? ['#d9cfbb', 0, slot] : [hex, part, slot])) });
out.bodies['vyshyvanka'] = embroider('trucker', '#2a2a30'); out.bodies['vyshyvanka-f'] = embroider('roller-skater-f', '#8a2034');
out.bones = BONES;
const head = Buffer.from(JSON.stringify(out)), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad.length);
const all = gzipSync(Buffer.concat([len, head, pad, ...chunks]), { level: 9 });
mkdirSync(new URL('public/', root), { recursive: true });
writeFileSync(new URL('public/models.pack', root), all);
console.log('models.pack', (all.length / 1024).toFixed(0), 'KB; raw', (size / 1024).toFixed(0), 'KB;', Object.keys(out.hair).length, 'hair,', Object.keys(out.hats).length, 'hats,', Object.keys(out.beards).length, 'beards,', Object.keys(out.glasses).length, 'glasses; clips', Object.keys(out.clips).join(' '), JSON.stringify(Object.fromEntries(Object.entries(out.clips).map(([k, v]) => [k, !!v.hips]))));
