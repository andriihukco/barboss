import { useEffect } from 'react';
import { Screen } from './Modals';
import { Poly } from './Icons';
import { Volume } from './Volume';
import { TvLayer } from './TvLayer';
import { pauseMusic } from './sound';
import { tv, useTv, type TvSnap } from './tvPlayer';
import './volume.css';
import './tv.css';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * The lounge television up close. The picture is the bar's channel, the same moment for everybody, like the music machine.
 * The keys are the viewer's own: pausing, skipping or seeking leaves the broadcast, and «До ефіру» comes back to it.
 * `preview` is for the stories: it shows a given state and touches neither the network nor the player.
 */
export function Telly({ onClose, preview }: { onClose: () => void; preview?: TvSnap }) {
  const live = useTv(), s = preview ?? live, on = s.status === 'on', busy = s.status === 'loading';
  useEffect(() => { if (preview) return; tv.want(true); pauseMusic(true); return () => { tv.setGlass(null); tv.want(false); pauseMusic(false); }; }, [preview]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  const act = (f: () => void) => (preview ? undefined : f);
  const pct = s.length > 0 ? Math.min(100, (s.time / s.length) * 100) : 0;
  return (
    <Screen title="Телевізор" onClose={onClose} max={760} bare>
      <div className="telly">
        <div className="telly-glass" ref={preview ? undefined : tv.setGlass}>{preview && <TvLayer snap={preview} still />}</div>
        <div className="tv-deck">
          <div className="tv-row tv-split">
            <span className="tv-badge" data-live={s.live && on} role="status">{s.live ? 'Ефір' : 'Не в ефірі'}</span>
            {s.count > 0 && <span className="tv-count">Ролик {s.index + 1} з {s.count}</span>}
            {s.status === 'error' ? <button className="tv-key" data-primary="true" onClick={act(() => void tv.tune())}>Спробувати ще раз</button>
              : <button className="tv-key" data-primary="true" disabled={!on || s.live} data-busy={busy} onClick={act(() => tv.goLive())}>До ефіру</button>}
          </div>
          <div className="tv-time">
            <time>{clock(s.time)}</time>
            <input className="tv-seek" type="range" min={0} max={Math.max(1, s.length)} step={1} value={Math.min(s.time, Math.max(1, s.length))} disabled={!on || s.length <= 0} aria-label="Перемотка"
              aria-valuetext={`${clock(s.time)} з ${clock(s.length)}`} style={{ '--v': `${pct}%` } as React.CSSProperties} onChange={(e) => act(() => tv.seek(Number(e.currentTarget.value)))?.()} />
            <time>{s.length > 0 ? clock(s.length) : '--:--'}</time>
          </div>
          <div className="tv-row">
            <button className="tv-key" disabled={!on || s.count < 2} aria-label="Попередній ролик" onClick={act(() => tv.step(-1))}><Poly name="tvPrev" size={30} /></button>
            <button className="tv-key" data-primary="true" disabled={!on} aria-label={s.playing ? 'Пауза' : 'Грати'} onClick={act(() => tv.toggle())}><Poly name={s.playing ? 'tvPause' : 'tvPlay'} size={30} /></button>
            <button className="tv-key" disabled={!on || s.count < 2} aria-label="Наступний ролик" onClick={act(() => tv.step(1))}><Poly name="tvNext" size={30} /></button>
          </div>
          <div className="tv-row">
            <div style={{ width: 'min(340px, 100%)' }}><Volume icon={s.muted ? 'mute' : 'speaker'} label="Гучність" value={s.muted ? 0 : s.volume} disabled={!on} onChange={(v) => act(() => tv.setVolume(v))?.()} /></div>
            <button className="tv-key" aria-pressed={s.muted} disabled={!on} onClick={act(() => tv.toggleMute())}>{s.muted ? 'Увімкнути звук' : 'Вимкнути звук'}</button>
          </div>
        </div>
      </div>
    </Screen>
  );
}
