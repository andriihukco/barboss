import { BASE, zoneOf, type Group } from './layout';
import { EMPTY_PLAN, type PlanConfig } from './plan-types';

/** The rooms of the venue, in the order they open. The hall also grows by sections on its own (see `stageFor`). */
export type RoomId = 'hall' | 'games' | 'lounge';
export const ROOMS: { id: RoomId; label: string }[] = [{ id: 'hall', label: 'Хол і бар' }, { id: 'games', label: 'Ігрова' }, { id: 'lounge', label: 'Лаунж' }];
export const PLAN_COUNT = 10;
/** Which room a door belongs to: the room it leads into. */
const DOOR_ROOM: Record<string, RoomId> = { games: 'games', gamesBack: 'games', loungeBack: 'lounge', passageSide: 'lounge' };

export interface GrowthRoom { room: RoomId; /** Registered players needed before the room opens. */ at: number; /** Which of the 10 plans the room shows (0 to 9). */ plan: number }
export interface Growth { enabled: boolean; rooms: GrowthRoom[] }
export const DEFAULT_GROWTH: Growth = { enabled: false, rooms: [{ room: 'hall', at: 0, plan: 0 }, { room: 'games', at: 25, plan: 0 }, { room: 'lounge', at: 75, plan: 0 }] };

/** Checks growth settings from the network or the database. Throws 'bad_growth'. The hall is always open. */
export function sanitizeGrowth(value: unknown): Growth {
  const v = value as { enabled?: unknown; rooms?: unknown } | null;
  if (!v || typeof v !== 'object' || typeof v.enabled !== 'boolean' || !Array.isArray(v.rooms)) throw new Error('bad_growth');
  const rooms = ROOMS.map(({ id }): GrowthRoom => {
    const r = (v.rooms as GrowthRoom[]).find((x) => x && x.room === id);
    if (!r || !Number.isInteger(r.at) || r.at < 0 || r.at > 1_000_000 || !Number.isInteger(r.plan) || r.plan < 0 || r.plan >= PLAN_COUNT) throw new Error('bad_growth');
    return { room: id, at: id === 'hall' ? 0 : r.at, plan: r.plan };
  });
  return { enabled: v.enabled, rooms };
}

const groupOf = new Map(BASE.map((b) => [b.id, b.group]));
const inRoom = (g: Group | undefined, room: RoomId) => g === room;

/** The part of a plan that belongs to one room. */
function slice(plan: PlanConfig, room: RoomId): PlanConfig {
  const mine = (id: string) => inRoom(groupOf.get(id), room), pick = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([id]) => mine(id)));
  return {
    version: 1, removed: plan.removed.filter(mine), moved: pick(plan.moved), swapped: pick(plan.swapped),
    added: plan.added.filter((a) => (zoneOf(a.x, a.z)?.group ?? 'hall') === room),
    doors: Object.fromEntries(Object.entries(plan.doors).filter(([id]) => (DOOR_ROOM[id] ?? 'hall') === room)),
  };
}

/** The plan the guests see: every room takes its part from the plan chosen for it, and a room that is not open yet is empty. */
export function composePlan(plans: PlanConfig[], growth: Growth, players: number): PlanConfig {
  const out: PlanConfig = { ...EMPTY_PLAN, removed: [], moved: {}, swapped: {}, added: [], doors: {} }, ids = new Set<string>();
  for (const { room, at, plan } of growth.rooms) {
    if (growth.enabled && players < at) {
      for (const b of BASE) if (b.group === room && !b.locked) out.removed.push(b.id);
      continue;
    }
    const part = slice(plans[plan] ?? EMPTY_PLAN, room);
    out.removed.push(...part.removed); Object.assign(out.moved, part.moved); Object.assign(out.swapped, part.swapped); Object.assign(out.doors, part.doors);
    for (const a of part.added) if (!ids.has(a.id)) { ids.add(a.id); out.added.push(a); }
  }
  return out;
}
