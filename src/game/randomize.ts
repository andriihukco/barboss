import { BASE, DOORWAYS, SIZE, ZONES, applyPlan, checkPlan, currentPlanConfig, planItems, sanitizePlan } from './layout';
import { CATALOG_BY_MODEL, DOOR_MATERIALS, EMPTY_PLAN, sameKind, type PlanConfig } from './plan-types';

export type Rng = () => number;
const pick = <T>(rng: Rng, list: T[]): T => list[Math.floor(rng() * list.length)];
const dims = (model: string): [number, number] => SIZE[model] ?? CATALOG_BY_MODEL.get(model)?.size ?? [0.6, 0.6];
const radius = (model: string) => Math.hypot(...dims(model)) / 2;
/** Two models of one kind that take about the same floor space can trade places without anything overlapping. */
const alike = (a: string, b: string) => { const [aw, ad] = dims(a), [bw, bd] = dims(b); return sameKind(a, b) && bw <= aw * 1.15 && bd <= ad * 1.15 && bw >= aw * 0.7 && bd >= ad * 0.7; };
/** What may be added to an empty spot of a room. */
const EXTRAS = ['parlour-plant', 'floor-planter', 'torchiere-lamp', 'coat-stand', 'planter-box', 'flower-stand', 'bistro-table', 'carpet', 'carpet-blue'];
const newId = (taken: Set<string>, rng: Rng): string => { for (;;) { const id = `n${Math.floor(rng() * 36 ** 6).toString(36).padStart(6, '0')}`; if (!taken.has(id)) { taken.add(id); return id; } } };

/** Seats stay around their tables and machines stay at their stations, so only these kinds are shuffled or swapped. */
const LOOSE = new Set(['decor', 'wall']), SWAPPABLE = new Set(['seat', 'decor', 'wall']);
/** How bold a try is: 1 is the boldest, 0 changes nothing but the doors. A try that blocks a passage is repeated with half of it. */
function attempt(rng: Rng, boldness: number): PlanConfig {
  const cfg: PlanConfig = { ...EMPTY_PLAN, removed: [], moved: {}, swapped: {}, added: [], doors: {} };
  const movable = BASE.filter((b) => !b.locked && b.group !== 'street' && CATALOG_BY_MODEL.has(b.model));
  const kindOf = (m: string) => CATALOG_BY_MODEL.get(m)?.kind;
  const byModel = new Map<string, typeof movable>();
  for (const b of movable) if (LOOSE.has(kindOf(b.model) ?? '')) byModel.set(b.model, [...(byModel.get(b.model) ?? []), b]);
  for (const list of byModel.values()) {
    const poses = list.map((b) => ({ x: b.x, z: b.z, yaw: b.yaw })).sort(() => rng() - 0.5);
    list.forEach((b, i) => { if (rng() < 0.8 * boldness && (poses[i].x !== b.x || poses[i].z !== b.z)) cfg.moved[b.id] = poses[i]; });
  }
  for (const b of movable) {
    if (!SWAPPABLE.has(kindOf(b.model) ?? '')) continue;
    const options = [...CATALOG_BY_MODEL.keys()].filter((m) => m !== b.model && alike(b.model, m));
    if (options.length && rng() < 0.4 * boldness) cfg.swapped[b.id] = pick(rng, options);
  }
  for (const b of movable) if (!b.sit && !b.table && kindOf(b.model) === 'decor' && rng() < 0.2 * boldness) { cfg.removed.push(b.id); delete cfg.moved[b.id]; delete cfg.swapped[b.id]; }
  const taken = new Set<string>(), placed = planItems(cfg).filter((i) => i.group !== 'street' && i.y === undefined).map((i) => ({ model: i.model, x: i.x, z: i.z }));
  for (const zone of ZONES) {
    const area = (zone.x1 - zone.x0) * (zone.z1 - zone.z0), want = Math.min(8, Math.round((area / 18 + rng() * 2) * boldness));
    for (let n = 0, tries = 0; n < want && tries < 60; tries++) {
      const model = pick(rng, EXTRAS), r = radius(model) + 0.6, rug = model.startsWith('carpet');
      const x = zone.x0 + 0.4 + rng() * (zone.x1 - zone.x0 - 0.8), z = zone.z0 + 0.4 + rng() * (zone.z1 - zone.z0 - 0.8);
      if (!rug && placed.some((p) => Math.hypot(p.x - x, p.z - z) < r + radius(p.model))) continue;
      cfg.added.push({ id: newId(taken, rng), model, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, yaw: Math.floor(rng() * 4) * Math.PI / 2 - Math.PI });
      if (!rug) placed.push({ model, x, z });
      n++;
    }
  }
  for (const d of DOORWAYS) if (rng() < 0.5) { const m = pick(rng, DOOR_MATERIALS); if (m !== 'open') cfg.doors[d.id] = m; }
  return cfg;
}

/** A random interior that the guests can still walk around in. If a try blocks a seat or a machine, the next one is less bold; the last one only changes doors. */
export function randomPlan(rng: Rng = Math.random): PlanConfig {
  const before = currentPlanConfig();
  try {
    for (const boldness of [1, 0.6, 0.3, 0]) {
      const cfg = sanitizePlan(attempt(rng, boldness));
      applyPlan(cfg);
      if (!checkPlan().problems.length) return cfg;
    }
    return EMPTY_PLAN;
  } finally { applyPlan(before); }
}
