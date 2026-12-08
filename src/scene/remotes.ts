import type * as THREE from 'three';
import { ALL_FLOORS, navForFloor } from '../game/interior';
import type { Pack } from '../models/pack';
import type { Seat } from '../game/layout';
import { RIDE, RUN, WALK } from './constants';
import { Sim } from './Sim';
import { isSmoking } from './smoke';
import { heldThing, sameGlass } from './held';
import type { Bikes } from './Bikes';
import type { Puffs } from './puff';
import type { PlayerState } from './Engine';

/** Another player's figure, when it was last heard from and the last thing it was told. */
export type Remote = { sim: Sim; seen: number; last: string; /** Riding the bus: not on the street for the others. */ away?: boolean };
/** People heard from whose figure is not built yet, with the newest thing they said. */
export type Waiting = Map<string, PlayerState>;
type Env = { scene: THREE.Scene; pack: Pack; stage: number; bikes: Bikes; puffs: Puffs };
/** Building a figure takes a few milliseconds; a whole hall arriving at once would freeze a frame for a third of a second. */
const BUILD_MS = 4;

/** Others announce where they are going; their figure walks there by itself. A newcomer waits in `waiting` until `buildWaiting` makes them. */
export function syncRemote(remotes: Map<string, Remote>, s: PlayerState, env: Env, waiting: Waiting): void {
  const floor = ALL_FLOORS.includes(s.floor) ? s.floor : 'ground', nav = navForFloor(floor, env.stage);
  const r = remotes.get(s.id);
  if (!r) { if (s.a) waiting.set(s.id, s); return; }
  // The look object only changes when the player changes clothes: comparing the reference is enough.
  if (s.a && s.a !== r.sim.appearance) r.sim.setAppearance(s.a);
  r.seen = performance.now();
  // Somebody riding the bus is not on the street for the others.
  const away = (s.pose as string) === 'away';
  r.away = away; r.sim.holder.visible = !away;
  if (away) return;
  // What is in the hand: the same phone, glass or cigarette the player sees, so the hands close round it the same way.
  const held = heldThing(s.held, s.pose);
  if (held !== undefined) { if (r.sim.holding !== held.right) r.sim.hold(held.right); if (!sameGlass(r.sim.glass, held.glass)) r.sim.holdGlass(held.glass); }
  // On the stairs: the figure walks to the spot heard; off them, it steps down where it was told.
  if (typeof s.st === 'number') {
    const at = { x: s.x, y: s.st, z: s.z };
    if (!r.sim.stair || r.sim.floor !== floor) { r.sim.stop(); r.sim.floor = floor; r.sim.pos.set(at.x, at.y, at.z); }
    r.sim.onSteps(at); r.last = ''; return;
  }
  if (r.sim.stair) { r.sim.onSteps(null); r.sim.setFloor(floor); r.sim.place(s, s.yaw); }
  if (r.sim.floor !== floor) { r.sim.setFloor(floor); r.sim.place(s, s.yaw); }
  const key = `${floor},${s.tx},${s.tz},${s.pose},${s.h},${s.held ?? ''}`;
  if (key === r.last) return;
  r.last = key;
  const sim = r.sim, gap = Math.hypot(s.x - sim.pos.x, s.z - sim.pos.z), far = Math.hypot(s.tx - sim.pos.x, s.tz - sim.pos.z);
  const rides = !!env.bikes.of(s.id);
  if (gap > (rides ? 9 : 4)) sim.place(s);
  sim.speed = rides ? RIDE * (gap > 3 ? 1.3 : 1) : far > 3.5 || gap > 1 ? RUN : WALK;
  const act = () => {
    sim.yaw = s.yaw;
    if (s.h) sim.sit({ x: s.tx, z: s.tz, yaw: s.yaw, h: s.h, kind: 'bar', stage: 0 } satisfies Seat);
    sim.animator.pose = s.pose; sim.smoking = isSmoking(s.pose); if (s.held === undefined) { if (sim.smoking) sim.hold('cig'); else if (s.pose === 'flick') sim.hold(null); }
  };
  if (far > 0.25 && !(s.h && sim.seat)) sim.walk(nav, { x: s.tx, z: s.tz }, act); else { if (!s.h) sim.stop(); act(); }
}

/** Builds waiting figures until the frame's budget is spent, at least one a frame, oldest first. Each appears out of a ghostly puff where they really are. */
export function buildWaiting(remotes: Map<string, Remote>, waiting: Waiting, env: Env): void {
  const began = performance.now();
  for (const [id, s] of waiting) {
    waiting.delete(id);
    if (remotes.size >= 40 || !s.a) continue;
    const floor = ALL_FLOORS.includes(s.floor) ? s.floor : 'ground', sim = new Sim(env.pack, s.a, s.id);
    sim.speed = WALK; sim.setFloor(floor); sim.place(s, s.yaw); env.scene.add(sim.holder); env.puffs.burst(sim.pos.clone(), sim.holder, true);
    remotes.set(id, { sim, seen: 0, last: '' });
    syncRemote(remotes, s, env, waiting);
    if (performance.now() - began > BUILD_MS) break;
  }
}
