import { type CSSProperties } from 'react';
import { tv, useTv, type TvSnap } from './tvPlayer';
import './tv.css';

/** Static for the tape's hiss: a small picture of random grey specks, made once. */
const NOISE = (() => {
  if (typeof document === 'undefined') return 'none';
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  if (!x) return 'none';
  for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(255,255,255,${(0.2 + Math.random() * 0.8).toFixed(2)})`; x.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1 + Math.floor(Math.random() * 2), 1); }
  return `url(${c.toDataURL()})`;
})();
const WORDS: Record<TvSnap['status'], string> = { off: '', loading: 'Налаштовую канал…', on: '', empty: 'Передач поки немає', error: 'Телевізор не ловить сигнал' };
export const osd = (s: TvSnap): string => (s.status !== 'on' ? '' : s.live ? 'Ефір' : s.playing ? 'Плей' : 'Пауза');

/**
 * The television's picture, drawn once for the whole page: on the glass of the 3D set in the lounge, and on the glass of the open set.
 * It never takes a click: the set underneath keeps its own. `still` draws it in the page's flow (stories).
 */
export function TvLayer({ snap, still = false }: { snap?: TvSnap; still?: boolean }) {
  const live = useTv(), s = snap ?? live, word = WORDS[s.status];
  return (
    <div ref={(el) => { tv.layer = still ? tv.layer : el; if (el && !still && !el.contains(tv.slot)) el.querySelector('.tv-video')?.append(tv.slot); }} className="tv-layer" data-still={still || undefined} style={{ '--noise': NOISE } as CSSProperties}>
      <div className="tv-video" />
      <div className="tv-vhs" aria-hidden />
      {(word || s.glitch) && <div className="telly-snow" role="status"><p>{word}</p></div>}
      {osd(s) && <span className="tv-osd" aria-hidden>{osd(s)}</span>}
    </div>
  );
}
