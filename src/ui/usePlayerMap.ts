import { useCallback, useEffect, useState } from 'react';
import type { PlayerMap } from '../models/playerMap';

/** Loads the player map once the screen that shows it opens, and again on request. */
export function usePlayerMap(load: () => Promise<PlayerMap>): [PlayerMap | null | 'failed', () => void] {
  const [data, setData] = useState<PlayerMap | null | 'failed'>(null), [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setData(null);
    load().then((m) => { if (live) setData(m); }, () => { if (live) setData('failed'); });
    return () => { live = false; };
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return [data, useCallback(() => setTick((t) => t + 1), [])];
}
