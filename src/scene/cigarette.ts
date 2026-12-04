import type { Sim } from './Sim';

export const SMOKING = ['smoke', 'cig', 'puff', 'ash', 'flick'];
export interface CigState { left: number; ash: number; busy: boolean }
/** One lit cigarette of the player: it burns down by itself, faster with every puff. */
export class Cigarette {
  private left = 1; private ash = 0; private busy = false; private over = false;
  constructor(private who: Sim) { this.rest(); }
  get state(): CigState { return { left: this.left, ash: this.ash, busy: this.busy }; }
  /** Walking away or sitting down ends it. */
  get gone() { return this.over || !SMOKING.includes(this.who.animator.pose); }

  private rest = (): void => { this.busy = false; this.who.hold('cig'); this.who.act('cig', 9999); };
  private burn(n: number): void { const b = Math.min(this.left, n); this.left -= b; this.ash += b; if (this.ash > 0.4) this.ash = 0; }
  update(dt: number): void { this.burn(dt / 180); }
  /** @returns false when there is nothing left to smoke or the hand is busy. */
  puff(): boolean {
    if (this.busy || this.left <= 0.01) return false;
    this.busy = true; this.burn(0.125); this.who.act('puff', 1.7, this.rest);
    return true;
  }
  tap(): void { if (!this.busy && this.ash > 0) { this.busy = true; this.ash = 0; this.who.act('ash', 0.9, this.rest); } }
  toss(): void { if (!this.busy) { this.busy = true; this.who.act('flick', 0.8, () => { this.over = true; }); } }
}
