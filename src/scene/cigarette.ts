import { KIT, lightSeconds, type Lighter, type Smokable } from '../game/smoking';
import type { Sim } from './Sim';

export const SMOKING = ['smoke', 'cig', 'puff', 'ash', 'flick', 'bin', 'light'];
/** Poses a lit one survives: the smoking itself, and a sip from the glass in the other hand. */
const KEEPS = [...SMOKING, 'sip'];
/**
 * `aim`: the player is dragging to throw the butt; `target` is where it would land now (null before the first drag).
 * `lit` goes from 0 to 1 while it is being lit; nothing else can be done until then.
 */
export interface CigState { kind: Smokable; lighter: Lighter; lit: number; left: number; ash: number; busy: boolean; aim: boolean; target: ButtPlace | null }
/** Where a butt ended up: in an urn, on the street, or nowhere that counts (the game reset, the player died). */
export type ButtPlace = 'bin' | 'street';
/**
 * One lit cigarette (or heated stick, or vape) of the player: first it is lit, then it burns down by itself, faster with every puff,
 * and ends with the butt thrown somewhere. A vape leaves no butt: it is put away.
 */
export class Cigarette {
  private left = 1; private ash = 0; private busy = true; private over = false; private lit = 0; private lighting: number;
  /** Aiming the throw: the buttons wait, a drag on the scene draws the path. */
  aim = false;
  target: ButtPlace | null = null;
  /** Where the butt went, once it is gone; null while it is still smoked, or when nobody should hear of it. */
  butt: ButtPlace | null = null;
  /** Where a thrown butt comes down, once it has; the server checks it against the urns. */
  landed: { x: number; z: number } | null = null;
  /** The player finished it (threw the butt or put the vape away), as opposed to a reset or walking off. */
  ended = false;
  constructor(private who: Sim, readonly kind: Smokable = 'cig', readonly lighter: Lighter = 'matches') {
    this.lighting = lightSeconds(kind, lighter);
    who.hold(kind); who.act('light', this.lighting, this.rest);
  }
  get state(): CigState { return { kind: this.kind, lighter: this.lighter, lit: this.lit, left: this.left, ash: this.ash, busy: this.busy, aim: this.aim, target: this.target }; }
  /** The butt is gone, or the player walked away or sat down without throwing it: then it fell on the street. */
  get gone() {
    if (this.over) return true;
    if (KEEPS.includes(this.who.animator.pose)) return false;
    if (KIT[this.kind].butt) this.butt ??= 'street';
    return true;
  }

  rest = (): void => { if (this.over) return; this.busy = false; this.lit = 1; this.who.hold(this.kind); this.who.act('cig', 9999); };
  private burn(n: number): void { const b = Math.min(this.left, n); this.left -= b; if (KIT[this.kind].ash) { this.ash += b; if (this.ash > 0.4) this.ash = 0; } }
  update(dt: number): void {
    if (this.lit < 1) { this.lit = Math.min(1, this.lit + dt / this.lighting); return; }
    this.burn(dt / KIT[this.kind].burn);
  }
  /** @returns false when there is nothing left to smoke or the hand is busy. */
  puff(): boolean {
    if (this.busy || this.aim || this.left <= 0.01) return false;
    this.busy = true; this.burn(0.125); this.who.act('puff', 1.7, this.rest);
    return true;
  }
  tap(): void { if (KIT[this.kind].ash && !this.busy && !this.aim && this.ash > 0) { this.busy = true; this.ash = 0; this.who.act('ash', 0.9, this.rest); } }
  /** The throw leaves the hand: the arm swings, and the butt is in the air until `land`. `place` null: it just goes, nobody is told (a reset). */
  toss(place: ButtPlace | null = 'street', at: { x: number; z: number } | null = null): void {
    if (this.busy && place) return;
    if (!KIT[this.kind].butt) { this.putAway(!!place); return; }
    this.busy = true; this.aim = false; this.target = null;
    this.who.act('flick', 0.8, () => { this.butt = place; this.landed = at; this.over = true; this.ended = !!place; });
  }
  /** A vape goes back into the pocket: nothing is thrown. */
  putAway(ended = true): void {
    if (this.over) return;
    this.over = true; this.ended = ended; this.aim = false; this.target = null;
    this.who.hold(null); this.who.act('idle', 0.01);
  }
}
