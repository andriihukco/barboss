import { useEffect, useRef } from 'react';
import type { Karaoke } from '../net/hall';
import { findLyrics, type Lyrics } from './lyrics';
import { pauseMusic } from './sound';

/** Somebody else sings: the same preview plays here, and its lyrics run on the screen behind the stage. Draws nothing in the page itself. */
export function Watch({ song, name, tv }: { song: Karaoke; name: string; tv: (c: HTMLCanvasElement | null) => (() => void) | null }) {
  const api = useRef({ tv, off: song.off });
  api.current = { tv, off: song.off };
  useEffect(() => {
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 432;
    const c = canvas.getContext('2d')!, paint = api.current.tv(canvas), audio = new Audio(song.url), began = performance.now() - (song.ago ?? 0) * 1000;
    let raf = 0, lyrics: Lyrics | null = null, last = 0;
    pauseMusic(true);
    // Somebody who comes in late joins the song where it has got to.
    if (song.ago && song.ago < 29) audio.addEventListener('loadedmetadata', () => { audio.currentTime = song.ago!; }, { once: true });
    void audio.play().catch(() => undefined);
    void findLyrics(song.title, song.artist, song.sec).then((l) => { lyrics = l; });
    const loop = (ms: number) => {
      if (ms - last > 33) {
        last = ms;
        const t = (performance.now() - began) / 1000 + api.current.off, lines = lyrics?.lines ?? [];
        let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].t <= t) i = k; else break;
        const g = c.createLinearGradient(0, 0, 0, 432); g.addColorStop(0, '#3b1a44'); g.addColorStop(1, '#14233d'); c.fillStyle = g; c.fillRect(0, 0, 768, 432);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 22px Nunito, sans-serif'; c.fillStyle = '#e9c98a'; c.fillText(`${song.title} · ${song.artist}`.slice(0, 54), 32, 32);
        c.textAlign = 'right'; c.font = '700 18px Nunito, sans-serif'; c.fillStyle = '#cfd8ee'; c.fillText(`🎤 ${name}`, 736, 32); c.textAlign = 'center';
        const row = (k: number, y: number, size: number, color: string) => {
          const text = lines[k]?.text; if (!text) return;
          do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 700 && (size -= 2) > 16);
          c.fillStyle = color; c.fillText(text, 384, y);
        };
        if (lines.length) { row(i - 1, 120, 28, 'rgba(255,255,255,0.35)'); row(i, 190, 46, '#ffd36b'); row(i + 1, 262, 32, 'rgba(255,255,255,0.7)'); row(i + 2, 316, 26, 'rgba(255,255,255,0.35)'); }
        else { c.font = '800 30px Nunito, sans-serif'; c.fillStyle = '#fff'; c.fillText(lyrics ? '' : 'Шукаю слова…', 384, 200); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 396, 704, 8); c.fillStyle = '#e0274f'; c.fillRect(32, 396, 704 * Math.min(1, (performance.now() - began) / 1000 / 30), 8);
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const end = setTimeout(() => audio.pause(), Math.max(1000, 31000 - (song.ago ?? 0) * 1000));
    return () => { cancelAnimationFrame(raf); clearTimeout(end); audio.pause(); pauseMusic(false); api.current.tv(null); };
  }, [song.url, song.title, song.artist, song.sec, name]);
  return null;
}
