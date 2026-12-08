import type { Cocktail } from '../game/content';
import { SIP_SECONDS, type Pose } from '../models/Animator';
import type { Sim } from './Sim';

/** Sips in one glass. */
export const SIPS = 5;
/** Where an empty (or forgotten) glass was put: on the dish table in the scullery, or anywhere else. */
export type GlassPlace = 'tray' | 'floor';
export interface DrinkState { name: string; left: number; busy: boolean; table: boolean }
/** With these the glass stays in the (left) hand; anything else (a game, washing) needs both hands, and the glass is put down where the player is. Smoking is done with the other hand. */
const KEEPS: ReadonlySet<Pose> = new Set<Pose>(['idle', 'walk', 'run', 'talk', 'drink', 'sip', 'wave', 'cheer', 'laugh', 'shrug', 'think', 'sad', 'bow', 'dance', 'sing', 'cig', 'puff', 'ash', 'flick', 'bin', 'light']);

/** The player's own glass: sipped on demand, carried anywhere, and put down at the end, on the dish table or elsewhere. */
export class Drink {
  private sips = SIPS; private busy = false;
  /** Where it ended up, once it is down; null while it is still in the hand. */
  placed: GlassPlace | null = null;
  /** `after` runs when a sip is over: a cigarette in the other hand goes back to where it was. */
  constructor(private who: Sim, readonly c: Cocktail, private table: () => boolean, private after: () => void = () => undefined) { this.who.holdGlass(c); }
  get left(): number { return this.sips / SIPS; }
  get state(): DrinkState { return { name: this.c.name, left: this.left, busy: this.busy, table: this.table() }; }
  private rest = (): void => { this.busy = false; this.who.holdGlass(this.c); this.after(); };
  /** @returns false when the glass is empty or a sip is under way. */
  sip(): boolean {
    if (this.busy || this.placed || !this.sips) return false;
    this.busy = true; this.sips--; this.who.act('sip', SIP_SECONDS, this.rest);
    return true;
  }
  /** Put it down here: on the dish table when standing at it, else wherever the player is. */
  put(): void { if (!this.placed && !this.busy) { this.placed = this.table() ? 'tray' : 'floor'; this.who.holdGlass(null); } }
  /** Called every frame. The glass goes back into the hand after anything that dropped it for a moment (standing up, a wave); something that needs the hand puts it down. */
  update(): void {
    if (this.placed || this.busy) return;
    const h = this.who.glass;
    if (h !== this.c && h !== null) { this.placed = this.table() ? 'tray' : 'floor'; return; }
    if (!KEEPS.has(this.who.animator.pose)) { this.placed = this.table() ? 'tray' : 'floor'; this.who.holdGlass(null); return; }
    if (h === null) this.who.holdGlass(this.c);
  }
}
