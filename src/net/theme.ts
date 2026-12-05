import { THEME } from '../game/theme';

/** Asks the server whether it is Christmas in the bar. Must run before the scene is built. A broken answer leaves the usual look. */
export async function loadTheme(): Promise<void> {
  try {
    const response = await fetch('/api/theme');
    THEME.christmas = response.ok && (await response.json() as { christmas?: unknown }).christmas === true;
  } catch { THEME.christmas = false; }
}
