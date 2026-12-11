/** What the server tells a browser during a raid (types only). */
import type { ItemKind, MonsterKind, WeaponId } from './rules';

/** The body's own state, five times a second, and the monsters it can see: [id, first letter of the kind, x, z, hit points]. */
export interface RaidSnap {
  t: 'rw'; hp: number; alive: boolean; w: WeaponId; has: Record<WeaponId, boolean>; mag: number; size: number; reserve: number;
  medkits: number; bombs: number; scrap: number; kills: number; reloading: boolean; healing: boolean; exit: number;
  /** Milliseconds left in the raid, and whether this body stands in the storm. */
  left: number; out: boolean;
  /** Where this body stands, and the living members of its own team: [id, nick, hit points, x, z]. */
  x: number; z: number; /** The armour level from the workbench, 0 to 3: each level takes 10 % off the damage. */ armor: number; mates: [string, string, number, number, number][];
  mons: [string, string, number, number, number][];
}
export interface RaidShotMsg { t: 'rs'; id: string; w: WeaponId; x: number; z: number; ends: { x: number; z: number }[] }
export interface RaidBoomMsg { t: 'rk'; x: number; z: number; fuse?: number; boom?: boolean }
/** How a raid ended for this body. */
export interface RaidEnd { t: 'rend'; why: 'exit' | 'dead' | 'time' | 'moves' | 'match_win' | 'match_loss'; /** A round match: the score of team a and team b, which one this body was in, and how many rounds were played. */ score?: [number, number]; mine?: 'a' | 'b'; rounds?: number; pay?: number; scrap?: number; kills?: number; early?: boolean; /** The name of whoever brought this body down, when it was a body. */ by?: string }
/** What a fallen body left on the floor: a pile anybody may pick up (the id is taken with `rg` like any loot). */
export interface RaidPileMsg { t: 'rd'; id: string; x: number; z: number }
/** A word from the server about a pick-up: the pack is full of that kind, or a crate was opened (scrap and maybe one more thing). */
export interface RaidNote { t: 'rn'; what: 'full' | 'crate'; kind?: ItemKind; scrap?: number; extra?: ItemKind; id?: string }
/** A body fell: who, what from, and whether this receiver was the killer or the fallen one (the server works that out, the browser does not know its own id). */
export interface RaidFeedMsg {
  t: 'rx'; id: string; victim: string;
  /** The name of whoever brought it down; absent for the storm and for monsters. */
  killer?: string;
  by: 'pistol' | 'shotgun' | 'bomb' | 'storm' | 'monster';
  you?: boolean;
}
export const KIND_OF: Record<string, MonsterKind> = { c: 'crawler', s: 'spitter', b: 'boss' };
export type { ItemKind };

/** A person in a team. */
/** A person in a team or in the bar. `look` draws their face; `ready` is the team's ready check (the leader always is). */
export interface RaidMate { id: string; nick: string; look?: unknown; ready?: boolean }
/**
 * The team of this player and the queue, as the server last said it. `wait` is the milliseconds until the raid starts once the team is queued
 * (the browser counts it down itself), `teams` how many teams are queued now. `near` is the people in the bar who can be asked, sent when it was asked for.
 */
export interface RaidLobbyMsg {
  t: 'rt'; on: boolean;
  /** The id of whoever this is told to. */
  you: string;
  team: { lead: string; members: RaidMate[]; queued: boolean; wait: number; teams: number; size: number } | null;
  invite: { from: string; nick: string } | null;
  near?: RaidMate[];
  /** The lobby is for a round match (three against three, roles) and not for the extraction raid. */
  round?: boolean;
  /** A short reason for something that did not happen (see the copy in the browser). */
  note?: 'full' | 'gone' | 'busy' | 'late' | 'lead' | 'declined' | 'left' | 'unready';
}
