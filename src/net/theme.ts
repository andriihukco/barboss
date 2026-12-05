import { THEME } from '../game/theme';
import { DEBUG } from '../env';

/** Asks the server whether it is Christmas in the bar. Must run before the scene is built. A broken answer leaves the usual look. */
export async function loadTheme(): Promise<void> {
  // Local and staging builds can look at the winter street without the admin switch: add ?xmas to the address.
  if (DEBUG && location.search.includes('xmas')) { THEME.christmas = true; return; }
  try {
    const response = await fetch('/api/theme');
    THEME.christmas = response.ok && (await response.json() as { christmas?: unknown }).christmas === true;
  } catch { THEME.christmas = false; }
}
