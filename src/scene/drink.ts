import type { Cocktail } from '../game/content';
import { SIP_SECONDS, type Pose } from '../models/Animator';
import type { Sim } from './Sim';

/** Sips in one glass. */
export const SIPS = 5;
/** Where an empty (or forgotten) glass was put: on the dish table in the scullery, or anywhere else. */
export type GlassPlace = 'tray' | 'floor';
export interface DrinkState { name: string; left: number; busy: boolean; table: boolean }
/** With these the glass stays in the hand; anything else (a game, washing, a cigarette) needs the hand, and the glass is put down where the player is. */
const KEEPS: ReadonlySet<Pose> = new Set<Pose>(['idle', 'walk', 'run', 'talk', 'drink', 'sip', 'wave', 'cheer', 'laugh', 'shrug', 'think', 'sad', 'bow', 'dance', 'sing']);

/** The player's own glass: sipped on demand, carried anywhere, and put down at the end, on the dish table or elsewhere. */
export class Drink {
  private sips = SIPS; private busy = false;
  /** Where it ended up, once it is down; null while it is still in the hand. */
  placed: GlassPlace | null = null;
  constructor(private who: Sim, readonly c: Cocktail, private table: () => boolean) { this.rest(); }
  get left(): number { return this.sips / SIPS; }
  get state(): DrinkState { return { name: this.c.name, left: this.left, busy: this.busy, table: this.table() }; }
  private rest = (): void => { this.busy = false; this.who.hold(this.c); };
  /** @returns false when the glass is empty or a sip is under way. */
  sip(): boolean {
    if (this.busy || this.placed || !this.sips) return false;
    this.busy = true; this.sips--; this.who.act('sip', SIP_SECONDS, this.rest);
    return true;
  }
  /** Put it down here: on the dish table when standing at it, else wherever the player is. */
  put(): void { if (!this.placed && !this.busy) { this.placed = this.table() ? 'tray' : 'floor'; this.who.hold(null); } }
  /** Called every frame. The glass goes back into the hand after anything that dropped it for a moment (standing up, a wave); something that needs the hand puts it down. */
  update(): void {
    if (this.placed || this.busy) return;
    const h = this.who.holding;
    if (h !== this.c && h !== null) { this.placed = this.table() ? 'tray' : 'floor'; return; }
    if (!KEEPS.has(this.who.animator.pose)) { this.placed = this.table() ? 'tray' : 'floor'; this.who.hold(null); return; }
    if (h === null) this.who.hold(this.c);
  }
}
