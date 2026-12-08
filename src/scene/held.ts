import { COCKTAILS, type Cocktail } from '../game/content';
import { isSmoking } from './smoke';

/** What a hand can hold. */
export type Held = Cocktail | 'cig' | 'snow' | 'phone' | null;

/** What is in the player's hand, as sent to the others: '' for nothing, 'phone', 'cig', 'snow', or 'glass:<cocktail id>'. */
export const heldOf = (h: Held): string => (h === null ? '' : typeof h === 'string' ? h : `glass:${h.id}`);

/**
 * What another player holds, from what they sent. Undefined when they sent nothing (an older page): the pose alone then decides, as before.
 * A smoker's cigarette is drawn by the smoking itself, so an empty hand while smoking still holds it.
 */
export function heldThing(raw: string | undefined, pose: string): Held | undefined {
  if (raw === undefined) return undefined;
  if (raw === 'phone' || raw === 'cig' || raw === 'snow') return raw;
  if (raw.startsWith('glass:')) return COCKTAILS.find((c) => c.id === raw.slice(6)) ?? null;
  return isSmoking(pose) ? 'cig' : null;
}

/** The same thing in the hand: one cocktail counts as the same whatever object it came in. */
export const sameHeld = (a: Held, b: Held): boolean => a === b || (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null && a.id === b.id);
