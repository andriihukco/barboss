import type * as THREE from 'three';
import { FLOORS, navForFloor } from '../game/interior';
import type { Pack } from '../models/pack';
import type { Seat } from '../game/layout';
import { RIDE, RUN, WALK } from './constants';
import { Sim } from './Sim';
import { isSmoking } from './smoke';
import type { Bikes } from './Bikes';
import type { PlayerState } from './Engine';

/** Another player's figure, when it was last heard from and the last thing it was told. */
export type Remote = { sim: Sim; seen: number; last: string };

/** Others announce where they are going; their figure walks there by itself. */
export function syncRemote(remotes: Map<string, Remote>, s: PlayerState, env: { scene: THREE.Scene; pack: Pack; stage: number; bikes: Bikes }): void {
  const floor = FLOORS.includes(s.floor) ? s.floor : 'ground', nav = navForFloor(floor, env.stage);
  let r = remotes.get(s.id);
  if (!r) {
    if (!s.a || remotes.size >= 40) return;
    const sim = new Sim(env.pack, s.a, s.id);
    sim.speed = WALK; sim.setFloor(floor); sim.place(s, s.yaw); sim.holder.scale.setScalar(0.05); env.scene.add(sim.holder);
    remotes.set(s.id, (r = { sim, seen: 0, last: '' }));
  } else if (s.a && JSON.stringify(s.a) !== JSON.stringify(r.sim.appearance)) r.sim.setAppearance(s.a);
  r.seen = performance.now();
  // Somebody riding the bus is not on the street for the others.
  const away = (s.pose as string) === 'away';
  r.sim.holder.visible = !away;
  if (away) return;
  if (r.sim.floor !== floor) { r.sim.setFloor(floor); r.sim.place(s, s.yaw); }
  const key = `${floor},${s.tx},${s.tz},${s.pose},${s.h}`;
  if (key === r.last) return;
  r.last = key;
  const sim = r.sim, gap = Math.hypot(s.x - sim.pos.x, s.z - sim.pos.z), far = Math.hypot(s.tx - sim.pos.x, s.tz - sim.pos.z);
  const rides = !!env.bikes.of(s.id);
  if (gap > (rides ? 9 : 4)) sim.place(s);
  sim.speed = rides ? RIDE * (gap > 3 ? 1.3 : 1) : far > 3.5 || gap > 1 ? RUN : WALK;
  const act = () => {
    sim.yaw = s.yaw;
    if (s.h) sim.sit({ x: s.tx, z: s.tz, yaw: s.yaw, h: s.h, kind: 'bar', stage: 0 } satisfies Seat);
    sim.animator.pose = s.pose; sim.smoking = isSmoking(s.pose); if (sim.smoking) sim.hold('cig'); else if (s.pose === 'flick') sim.hold(null);
  };
  if (far > 0.25 && !(s.h && sim.seat)) sim.walk(nav, { x: s.tx, z: s.tz }, act); else { if (!s.h) sim.stop(); act(); }
}
