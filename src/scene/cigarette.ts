import { PUFF } from '../models/gesture';
import { DRAW, KIT, lightSeconds, type Lighter, type Smokable } from '../game/smoking';
import type { Sim } from './Sim';

export const SMOKING = ['smoke', 'cig', 'puff', 'ash', 'flick', 'bin', 'light', 'cough'];
/** Poses a lit one survives: the smoking itself, and a sip from the glass in the other hand. */
const KEEPS = [...SMOKING, 'sip'];
/**
 * Where it is in its life. A cigarette goes through every step by hand: the pack is out (`pack`), one is taken from it (`taken`), the
 * lighter or matches are in the other hand (`fire`), it is being lit (`lighting`), it is lit (`lit`). A heater or a vape starts at
 * `lighting`: it warms up by itself.
 */
export type Stage = 'pack' | 'taken' | 'fire' | 'lighting' | 'lit';
/**
 * `aim`: the player is dragging to throw the butt; `target` is where it would land now (null before the first drag).
 * `lit` goes from 0 to 1 while it is being lit. `drawing`: the puff button is held, `held` seconds so far; `cough`: coughing now.
 */
export interface CigState { kind: Smokable; lighter: Lighter; stage: Stage; lit: number; left: number; ash: number; busy: boolean; aim: boolean; target: ButtPlace | null; drawing: boolean; held: number; cough: boolean }
/** Where a butt ended up: in an urn, on the street, or nowhere that counts (the game reset, the player died). */
export type ButtPlace = 'bin' | 'street';
/**
 * One cigarette (or heated stick, or vape) of the player: first it is got ready and lit, then it burns down by itself, faster with every
 * drag, and ends with the butt thrown somewhere. A vape leaves no butt: it is put away. A drag is a short puff when the button is tapped;
 * held, it goes on (and costs the lungs more) until the cough ends it.
 */
export class Cigarette {
  private left = 1; private ash = 0; private busy = false; private over = false; private lit = 0; private lighting: number;
  private stage: Stage;
  private drawing = false; private held = 0; private coughing = false;
  /** How long a held drag may go before the cough: shorter on bad lungs. Set by the engine from the player's lungs. */
  coughAt: number = DRAW.cough;
  /** Set once when a cough starts; the engine reads and clears it (a sound, the lungs). */
  coughed = false;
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
    if (kind === 'cig') { this.stage = 'pack'; who.hold(null); who.act('cig', 9999); who.smoking = false; }
    else { this.stage = 'lighting'; this.busy = true; who.hold(kind); who.act('light', this.lighting, this.rest); }
  }
  get state(): CigState {
    return { kind: this.kind, lighter: this.lighter, stage: this.stage, lit: this.lit, left: this.left, ash: this.ash, busy: this.busy, aim: this.aim, target: this.target, drawing: this.drawing, held: this.held, cough: this.coughing };
  }
  /** Out of the pack and nothing taken yet: putting it away costs nothing. */
  get unopened(): boolean { return this.stage === 'pack'; }
  /** The butt is gone, or the player walked away or sat down without throwing it: then it fell on the street (if it was ever lit). */
  get gone() {
    if (this.over) return true;
    if (KEEPS.includes(this.who.animator.pose)) return false;
    if (KIT[this.kind].butt && this.lit > 0) this.butt ??= 'street';
    return true;
  }

  /** One out of the pack, into the fingers: the server has already counted it. */
  take(): boolean { if (this.stage !== 'pack') return false; this.stage = 'taken'; this.who.hold('cig'); this.who.act('cig', 9999); this.who.smoking = false; return true; }
  /** The lighter (or the matches) into the other hand. */
  fire(): boolean { if (this.stage !== 'taken') return false; this.stage = 'fire'; return true; }
  /** Struck and held to the tip; the buttons wait until it has caught. */
  strike(): boolean {
    if (this.stage !== 'fire') return false;
    this.stage = 'lighting'; this.busy = true; this.who.act('light', this.lighting, this.rest);
    return true;
  }
  /** Back to holding it after something else used the body (a sip): a lit one smokes on, an unlit one waits where it was. */
  resume = (): void => {
    if (this.over || this.stage === 'lighting') return;
    if (this.stage === 'lit') { this.rest(); return; }
    this.who.hold(this.stage === 'pack' ? null : 'cig'); this.who.act('cig', 9999); this.who.smoking = false;
  };
  rest = (): void => { if (this.over) return; this.busy = false; this.coughing = false; this.stage = 'lit'; this.lit = 1; this.who.hold(this.kind); this.who.act('cig', 9999); };
  private burn(n: number): void { const b = Math.min(this.left, n); this.left -= b; if (KIT[this.kind].ash) { this.ash += b; if (this.ash > 0.4) this.ash = 0; } }
  update(dt: number): void {
    if (this.stage === 'lighting') { this.lit = Math.min(1, this.lit + dt / this.lighting); return; }
    if (this.stage !== 'lit') return;
    this.burn(dt / KIT[this.kind].burn);
    if (!this.drawing) return;
    this.held += dt;
    // Held at the lips: the drag stays at its draw until the button is let go.
    if (this.who.animator.pose === 'puff' && this.who.animator.began > PUFF.up + PUFF.hold * 0.5) { this.who.extend(dt); this.burn(dt * DRAW.burn); }
    if (this.held >= this.coughAt) { this.drawing = false; this.coughing = true; this.coughed = true; this.who.act('cough', DRAW.coughFor, this.rest); }
  }
  /** Pressed: a drag starts. Let go early, it is a short puff; held, it goes on until the cough. @returns false when it cannot start. */
  draw(on: boolean): boolean {
    if (!on) { this.drawing = false; return false; }
    if (this.stage !== 'lit' || this.busy || this.aim || this.left <= 0.01) return false;
    this.busy = true; this.drawing = true; this.held = 0; this.burn(0.125); this.who.act('puff', PUFF.up + PUFF.hold + PUFF.down, this.rest);
    return true;
  }
  tap(): void { if (KIT[this.kind].ash && this.stage === 'lit' && !this.busy && !this.aim && this.ash > 0) { this.busy = true; this.ash = 0; this.who.act('ash', 0.9, this.rest); } }
  /** The throw leaves the hand: the arm swings, and the butt is in the air until `land`. `place` null: it just goes, nobody is told (a reset). */
  toss(place: ButtPlace | null = 'street', at: { x: number; z: number } | null = null): void {
    if (this.busy && place) return;
    if (!KIT[this.kind].butt || this.lit === 0) { this.putAway(!!place && this.lit > 0); return; }
    this.busy = true; this.aim = false; this.target = null;
    this.who.act('flick', 0.8, () => { this.butt = place; this.landed = at; this.over = true; this.ended = !!place; });
  }
  /** A vape goes back into the pocket, and so does a pack nothing was taken from: nothing is thrown. */
  putAway(ended = true): void {
    if (this.over) return;
    this.over = true; this.ended = ended; this.aim = false; this.target = null; this.drawing = false;
    this.who.hold(null); this.who.act('idle', 0.01);
  }
}
