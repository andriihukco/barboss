import type { Sim } from './Sim';

export const SMOKING = ['smoke', 'cig', 'puff', 'ash', 'flick', 'bin'];
/** `aim`: the player is dragging to throw the butt; `target` is where it would land now (null before the first drag). */
export interface CigState { left: number; ash: number; busy: boolean; aim: boolean; target: ButtPlace | null }
/** Where a butt ended up: in an urn, on the street, or nowhere that counts (the game reset, the player died). */
export type ButtPlace = 'bin' | 'street';
/** One lit cigarette of the player: it burns down by itself, faster with every puff, and ends with the butt thrown somewhere. */
export class Cigarette {
  private left = 1; private ash = 0; private busy = false; private over = false;
  /** Aiming the throw: the buttons wait, a drag on the scene draws the path. */
  aim = false;
  target: ButtPlace | null = null;
  /** Where the butt went, once it is gone; null while it is still smoked, or when nobody should hear of it. */
  butt: ButtPlace | null = null;
  /** Where a thrown butt comes down, once it has; the server checks it against the urns. */
  landed: { x: number; z: number } | null = null;
  constructor(private who: Sim) { this.rest(); }
  get state(): CigState { return { left: this.left, ash: this.ash, busy: this.busy, aim: this.aim, target: this.target }; }
  /** The butt is gone, or the player walked away or sat down without throwing it: then it fell on the street. */
  get gone() {
    if (this.over) return true;
    if (SMOKING.includes(this.who.animator.pose)) return false;
    this.butt ??= 'street';
    return true;
  }

  rest = (): void => { this.busy = false; this.who.hold('cig'); this.who.act('cig', 9999); };
  private burn(n: number): void { const b = Math.min(this.left, n); this.left -= b; this.ash += b; if (this.ash > 0.4) this.ash = 0; }
  update(dt: number): void { this.burn(dt / 180); }
  /** @returns false when there is nothing left to smoke or the hand is busy. */
  puff(): boolean {
    if (this.busy || this.aim || this.left <= 0.01) return false;
    this.busy = true; this.burn(0.125); this.who.act('puff', 1.7, this.rest);
    return true;
  }
  tap(): void { if (!this.busy && !this.aim && this.ash > 0) { this.busy = true; this.ash = 0; this.who.act('ash', 0.9, this.rest); } }
  /** The throw leaves the hand: the arm swings, and the butt is in the air until `land`. `place` null: it just goes, nobody is told (a reset). */
  toss(place: ButtPlace | null = 'street', at: { x: number; z: number } | null = null): void {
    if (this.busy && place) return;
    this.busy = true; this.aim = false; this.target = null;
    this.who.act('flick', 0.8, () => { this.butt = place; this.landed = at; this.over = true; });
  }
}
