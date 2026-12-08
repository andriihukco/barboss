import { useCallback, useEffect, useRef, useState } from 'react';
import { playerSrc, type TvConfig } from '../game/tv';
import { Screen } from './Modals';
import { pauseMusic, tapeHiss } from './sound';

const fetchTv = (): Promise<TvConfig> => fetch('/api/tv').then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<TvConfig>; });

/**
 * The lounge television up close. The wear of an old tape is drawn on the set and in the break between clips, never over the video:
 * YouTube's player must stay uncovered.
 */
export function Telly({ onClose, load = fetchTv }: { onClose: () => void; load?: () => Promise<TvConfig> }) {
  const [src, setSrc] = useState<string | null>(null), [state, setState] = useState<'loading' | 'on' | 'empty' | 'error'>('loading');
  const [hiss, setHiss] = useState(true), [snow, setSnow] = useState(true), player = useRef<HTMLIFrameElement>(null), timer = useRef(0);
  const tune = useCallback(() => {
    setState('loading');
    load().then((tv) => { const s = tv.enabled ? playerSrc(tv.links) : null; setSrc(s); setState(s ? 'on' : 'empty'); }, () => setState('error'));
  }, [load]);
  const flicker = useCallback(() => { setSnow(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSnow(false), 700); }, []);
  useEffect(() => { tune(); }, [tune]);
  useEffect(() => { if (state === 'on') flicker(); return () => clearTimeout(timer.current); }, [state, flicker]);
  useEffect(() => { pauseMusic(true); return () => pauseMusic(false); }, []);
  useEffect(() => (hiss && state === 'on' ? tapeHiss() : undefined), [hiss, state]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  const next = () => { flicker(); player.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'nextVideo', args: [] }), 'https://www.youtube-nocookie.com'); };
  return (
    <Screen title="Телевізор" onClose={onClose} max={760} bare>
      <div className="telly">
        <div className="telly-glass">
          {src && state === 'on' && <iframe ref={player} src={src} title="Стара українська реклама" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" style={{ visibility: snow ? 'hidden' : 'visible' }} />}
          {(state !== 'on' || snow) && <div className="telly-snow" role="status">
            <p>{state === 'empty' ? 'Передач поки немає' : state === 'error' ? 'Телевізор не ловить сигнал' : 'Налаштовую канал…'}</p>
          </div>}
        </div>
        <div className="telly-panel">
          {state === 'error' ? <button className="btn btn-primary" onClick={tune}>Спробувати ще раз</button> : <button className="btn btn-primary" disabled={state !== 'on'} onClick={next}>Наступний ролик</button>}
          <button className="btn btn-ghost" aria-pressed={hiss} disabled={state !== 'on'} onClick={() => setHiss((h) => !h)}>{hiss ? 'Вимкнути шум' : 'Увімкнути шум'}</button>
        </div>
      </div>
    </Screen>
  );
}
