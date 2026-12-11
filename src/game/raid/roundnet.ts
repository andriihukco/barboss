/** Messages of the round mode, server to browser. (The browser's side, `ra`, `rb` and the rest, comes with the abilities and the HUD.) */
import type { WeaponId } from './rules';
import type { AbilityId } from './roles';
import type { RoundWhy, Phase, Side } from './round';

/** The state of the match, once a second and at every change. `you` is the receiver's side now; `mine` and `theirs` count their team's and the other's round wins. */
export interface RoundPhaseMsg {
  t: 'rp'; round: number; phase: Phase; you: Side; mine: number; theirs: number;
  /** Milliseconds until the phase ends. */
  left: number;
  /** The result of the round just played, during the pause after it. */
  win?: { side: Side; why: RoundWhy; you: boolean };
  /** Set when the match is over: whether the receiver's team won it. */
  over?: { won: boolean };
  /** Alive on the receiver's team and on the other. */
  alive: [number, number];
}
/** The device: being put down, down (with `left` ms to its fuse), being defused, gone off, defused. */
export interface RoundSiteMsg { t: 'rsite'; state: 'planting' | 'planted' | 'defusing' | 'detonated' | 'defused' | 'stopped'; site?: number; by?: string; left?: number }
/** A body was put out. `you` is set when the receiver was the killer or the fallen one. */
export interface RoundFeedMsg { t: 'rx'; id: string; victim: string; killer: string; by: WeaponId; you?: boolean }
/** A body put back on its last good spot after a step the server refused. */
export interface RoundBackMsg { t: 'rb'; x: number; z: number }

/** An ability was used. Sent to the user's own team only for the quiet ones (`echo`, `bluff`, `trump`, `break`, `chalk`), to everybody for what can be seen and heard
 * (`shout`, `cocktail`, `bottle`). `hit` names the bodies a shout slowed (each browser slows itself when it finds its own id there); `ready` is the ms until the user may use the slot again. */
export interface RoundEffectMsg { t: 're'; ability: AbilityId; slot: 0 | 1; by: string; x: number; z: number; ms: number; r?: number; hit?: string[]; ready?: number }
/** What the user's team can see through walls right now: enemies in an echo's reach, and the fake bodies a bluff shows to the other team. Replaces the last list; an empty one clears it. */
export interface RoundRevealMsg { t: 'rv'; foes: { id: string; x: number; z: number }[] }
/** An ability was refused. */
export interface RoundRefuseMsg { t: 'rr'; slot: number; why: 'no_role' | 'cooldown' | 'phase' | 'dead' | 'bad_slot' }
