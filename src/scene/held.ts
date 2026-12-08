import { COCKTAILS, type Cocktail } from '../game/content';
import type { Smokable } from '../game/smoking';
import { isSmoking } from './smoke';

/** What the right hand can hold; a glass is held in the left one. */
export type Held = Smokable | 'snow' | 'phone' | null;
/** Both hands of a player, as the others see them. */
export interface Hands2 { right: Held; glass: Cocktail | null }
const RIGHT: readonly string[] = ['phone', 'cig', 'stick', 'vape', 'snow'];

/** What is in the player's hands, as sent to the others: '' for nothing, else 'phone', 'cig', 'stick', 'vape', 'snow' and/or 'glass:<cocktail id>', joined by '+'. */
export const heldOf = (right: Held, glass: Cocktail | null = null): string => [right ?? '', glass ? `glass:${glass.id}` : ''].filter(Boolean).join('+');

/**
 * What another player holds, from what they sent. Undefined when they sent nothing (an older page): the pose alone then decides, as before.
 * A smoker's cigarette is drawn by the smoking itself, so an empty hand while smoking still holds it.
 */
export function heldThing(raw: string | undefined, pose: string): Hands2 | undefined {
  if (raw === undefined) return undefined;
  let right: Held = null, glass: Cocktail | null = null;
  for (const part of raw.split('+')) {
    if (RIGHT.includes(part)) right = part as Held;
    else if (part.startsWith('glass:')) glass = COCKTAILS.find((c) => c.id === part.slice(6)) ?? null;
  }
  if (!right && isSmoking(pose)) right = 'cig';
  return { right, glass };
}

/** The same glass in the hand: one cocktail counts as the same whatever object it came in. */
export const sameGlass = (a: Cocktail | null, b: Cocktail | null): boolean => a === b || (!!a && !!b && a.id === b.id);
