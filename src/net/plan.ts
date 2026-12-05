import { applyPlan, sanitizePlan } from '../game/layout';
import { EMPTY_PLAN } from '../game/plan-types';

/** Fetches the hall plan the admin saved and puts it into the layout. Must run before the scene is built. A broken answer leaves the built-in hall. */
export async function loadPlan(): Promise<void> {
  try {
    const response = await fetch('/api/plan');
    applyPlan(response.ok ? sanitizePlan(await response.json()) : EMPTY_PLAN);
  } catch { applyPlan(EMPTY_PLAN); }
}
