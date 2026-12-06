import type { Sim } from './Sim';

export const SMOKING = ['smoke', 'cig', 'puff', 'ash', 'flick', 'bin'];
export interface CigState { left: number; ash: number; busy: boolean; carrying: boolean }
/** Where a butt ended up: in an urn, on the street, or nowhere that counts (the game reset, the player died). */
export type ButtPlace = 'bin' | 'street';
/** One lit cigarette of the player: it burns down by itself, faster with every puff, and ends with the butt somewhere. */
export class Cigarette {
  private left = 1; private ash = 0; private busy = false; private over = false;
  /** Walking to an urn with it: walking does not end it then. */
  carrying = false;
  /** Where the butt went, once it is gone; null while it is still smoked, or when nobody should hear of it. */
  butt: ButtPlace | null = null;
  constructor(private who: Sim) { this.rest(); }
  get state(): CigState { return { left: this.left, ash: this.ash, busy: this.busy, carrying: this.carrying }; }
  /** The butt is gone, or the player walked away or sat down without throwing it: then it fell on the street. */
  get gone() {
    if (this.over) return true;
    if (this.carrying || SMOKING.includes(this.who.animator.pose)) return false;
    this.butt ??= 'street';
    return true;
  }

  rest = (): void => { this.busy = false; this.carrying = false; this.who.hold('cig'); this.who.act('cig', 9999); };
  private burn(n: number): void { const b = Math.min(this.left, n); this.left -= b; this.ash += b; if (this.ash > 0.4) this.ash = 0; }
  update(dt: number): void { this.burn(dt / 180); }
  /** @returns false when there is nothing left to smoke or the hand is busy. */
  puff(): boolean {
    if (this.busy || this.left <= 0.01) return false;
    this.busy = true; this.burn(0.125); this.who.act('puff', 1.7, this.rest);
    return true;
  }
  tap(): void { if (!this.busy && this.ash > 0) { this.busy = true; this.ash = 0; this.who.act('ash', 0.9, this.rest); } }
  /** Flick it away (the street) or drop it into the urn the player stands at. `place` null: it just goes, nobody is told (a reset). */
  toss(place: ButtPlace | null = 'street'): void {
    if (this.busy && !this.carrying) return;
    this.busy = true; this.carrying = false;
    this.who.act(place === 'bin' ? 'bin' : 'flick', place === 'bin' ? 0.9 : 0.8, () => { this.butt = place; this.over = true; });
  }
}
