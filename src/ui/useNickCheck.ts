import { useEffect, useState } from 'react';
import { nickProblem } from '../game/names';
import { store } from '../net/store';

export type NickState = 'short' | 'bad' | 'checking' | 'free' | 'taken' | 'offline';
/** A nickname needs 4 letters before anything is asked. */
export const NICK_MIN = 4;
const SHOW = 1100, WAIT = 250;

/**
 * Asks the server whether a nickname is free, as soon as it has 4 characters.
 * The "checking" state is shown for about a second, so a quick answer does not flicker.
 * `own` is the name the player already has: it is always free for them.
 */
export function useNickCheck(nick: string, own: string | null = null): NickState {
  const problem = nickProblem(nick), local: NickState | null = nick.length < NICK_MIN ? 'short' : problem ? 'bad' : nick === own ? 'free' : null;
  const [remote, setRemote] = useState<{ nick: string; state: NickState } | null>(null);
  useEffect(() => {
    if (local) return;
    let stale = false;
    const t = setTimeout(() => {
      const started = Date.now();
      void store.nickFree(nick).then((r) => {
        const state: NickState = r.why === 'offline' ? 'offline' : r.free ? 'free' : 'taken';
        setTimeout(() => { if (!stale) setRemote({ nick, state }); }, Math.max(0, SHOW - (Date.now() - started)));
      });
    }, WAIT);
    return () => { stale = true; clearTimeout(t); };
  }, [nick, local]);
  return local ?? (remote?.nick === nick ? remote.state : 'checking');
}
