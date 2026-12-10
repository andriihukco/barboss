import { passportReady, type Passport } from '../models/profile';

/** Step helpers of the first-run screen, kept apart so the App can use them without loading the screen itself. */
export type Step = 0 | 1 | 2 | 3 | 4;
export const LAST = 4;
export const AGE_STEP: Step = 3;
/** Only an age is required (the bar is 18+). Everything else can be skipped, so a hero with an age has no gap. */
export const firstGap = (p: Passport): Step => (passportReady(p) ? LAST : AGE_STEP);
