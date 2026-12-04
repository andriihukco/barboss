/** Feeding pets: how long they take to eat, how soon they are hungry again and what a meal does to their mood. No rendering here. */
export const EAT_TIME = 3.2;
/** Seconds until the street cat wants more, and until a player's own pet does. */
export const CAT_COOLDOWN = 90;
export const PET_COOLDOWN = 8;
/** A meal fills this much of the mood bar (0 to 1); the mood fades over about two minutes. */
export const MEAL_MOOD = 0.5;
export const MOOD_FADE = 1 / 120;
/** What the player gets for feeding a pet. */
export const FEED_NEEDS = { fun: 12, social: 4 } as const;

/** Whether a pet is hungry; counts down while the game runs. */
export class Appetite {
  private left = 0;
  constructor(readonly cooldown: number) {}
  tick(dt: number): void { this.left = Math.max(0, this.left - dt); }
  /** Whole seconds to wait; 0 when it may eat now. */
  get wait(): number { return Math.ceil(this.left); }
  /** Starts the cooldown. @returns false (and changes nothing) while the pet is still full. */
  feed(): boolean { if (this.left > 0) return false; this.left = this.cooldown; return true; }
}

export const happier = (mood: number): number => Math.min(1, mood + MEAL_MOOD);
export const fade = (mood: number, dt: number): number => Math.max(0, mood - dt * MOOD_FADE);

/** What the player is told when feeding does not happen. */
export const feedRefusal = (wait: number, hasFood: boolean): string | null =>
  wait < 0 ? 'Друга поруч немає' : wait > 0 ? `Ще ситий. Спробуйте за ${wait} с` : hasFood ? null : 'Корму немає. Його продають у зоомагазині біля парку';
