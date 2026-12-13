import { pickSettings, type Setting } from '../game/games';

const key = (game: string) => `bb.prefs.${game}`;
/** What this player chose for a game the last time, on this device; the defaults when nothing was kept or it cannot be read. */
export function loadPrefs(game: string, settings: Setting[]): Record<string, string> {
  try { return pickSettings(settings, JSON.parse(localStorage.getItem(key(game)) ?? 'null')); } catch { return pickSettings(settings, null); }
}
export function savePrefs(game: string, value: Record<string, string>): void {
  try { localStorage.setItem(key(game), JSON.stringify(value)); } catch { /* a full or blocked store: the choice lasts until the screen closes */ }
}
