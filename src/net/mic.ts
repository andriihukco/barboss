/** Why the microphone could not be switched on, in words the player can act on. */
export type MicProblem = 'denied' | 'missing' | 'busy' | 'insecure';
const KEY = 'bb-mic';

/**
 * Asks the browser for the microphone and drops the stream at once: the game switches the voice on itself.
 * A refusal clears the remembered permission, so the gate shows again next time.
 */
export async function askMic(): Promise<MicProblem | null> {
  if (!navigator.mediaDevices?.getUserMedia) return 'insecure';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const t of s.getTracks()) t.stop();
    try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    return null;
  } catch (e) {
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
    const name = (e as DOMException).name;
    return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : name === 'NotReadableError' || name === 'AbortError' ? 'busy' : 'denied';
  }
}
