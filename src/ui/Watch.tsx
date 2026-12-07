import { useEffect, useRef, useState } from 'react';
import type { Karaoke } from '../net/hall';
import { findLyrics, type Lyrics } from './lyrics';
import { level, mixer, pauseMusic } from './sound';
import { SongRibbon } from './SongRibbon';
import { FADE_IN, RIBBON_AFTER, drawCard } from './intro';

/** Somebody else sings: the same preview plays here, and its lyrics run on the screen behind the stage. Draws nothing in the page itself. */
export function Watch({ song, name, tv, intro }: { song: Karaoke; name: string; tv: (c: HTMLCanvasElement | null) => (() => void) | null; intro: (card: HTMLCanvasElement | null) => (() => void) | null }) {
  const api = useRef({ tv, off: song.off, intro });
  api.current = { tv, off: song.off, intro };
  const [ribbon, setRibbon] = useState<{ count: number } | null>(null);
  useEffect(() => {
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 432;
    const c = canvas.getContext('2d')!, paint = api.current.tv(canvas), audio = new Audio(song.url), began = performance.now() - (song.ago ?? 0) * 1000;
    // A preview runs 30 seconds; a song of the bar's own library runs whole.
    const length = Math.max(30, song.sec || 0);
    let raf = 0, lyrics: Lyrics | null = null, last = 0;
    pauseMusic(true);
    // The singer's song is karaoke in the mixer.
    // The song fades in over its first seconds, as it does for the singer.
    const loud = () => { const l = level('karaoke') * Math.min(1, audio.currentTime / FADE_IN); audio.volume = l; audio.muted = l <= 0.001; }, unmix = mixer.subscribe(loud); loud();
    // The singer's count-in: `ago` is negative until the first note, and the same intro plays here (close-up on the big screen, the ribbon, the count).
    const lead = Math.max(0, -(song.ago ?? 0)), t0 = performance.now(), card = document.createElement('canvas'); card.width = 768; card.height = 432;
    // The close-up and the ribbon show for the song's first seconds even with no count-in.
    const late = Math.max(0, song.ago ?? 0), shows = late < RIBBON_AFTER, cx = card.getContext('2d')!, paintCard = shows ? api.current.intro(card) : null;
    let shown = -1, startTimer = 0, endTimer = 0;
    if (lead > 0) { setRibbon({ count: Math.ceil(lead) }); startTimer = window.setTimeout(() => void audio.play().catch(() => undefined), lead * 1000); endTimer = window.setTimeout(() => { api.current.intro(null); setRibbon(null); }, (lead + RIBBON_AFTER) * 1000); }
    else {
      if (shows) { setRibbon({ count: 0 }); endTimer = window.setTimeout(() => { api.current.intro(null); setRibbon(null); }, (RIBBON_AFTER - late) * 1000); }
      // Somebody who comes in late joins the song where it has got to.
      if (song.ago && song.ago < length - 1) audio.addEventListener('loadedmetadata', () => { audio.currentTime = song.ago!; }, { once: true });
      void audio.play().catch(() => undefined);
    }
    void findLyrics(song.title, song.artist, song.sec).then((l) => { lyrics = l; });
    const loop = (ms: number) => {
      if (ms - last > 33) {
        last = ms;
        const age = (performance.now() - t0) / 1000 + late, left = Math.max(0, lead - age);
        if (audio.currentTime < FADE_IN + 0.2) loud();
        if (shows && age < lead + RIBBON_AFTER) {
          const n = Math.ceil(left); if (n !== shown) { shown = n; setRibbon({ count: n }); }
          drawCard(cx, { name, title: song.title, artist: song.artist, age, left }); paintCard?.();
        }
        const t = (performance.now() - began) / 1000 + api.current.off, lines = lyrics?.lines ?? [];
        let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].t <= t) i = k; else break;
        const g = c.createLinearGradient(0, 0, 0, 432); g.addColorStop(0, '#1d4fc4'); g.addColorStop(1, '#0a1a4a'); c.fillStyle = g; c.fillRect(0, 0, 768, 432);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 22px Nunito, sans-serif'; c.fillStyle = '#bcd6ff'; c.fillText(`${song.title} · ${song.artist}`.slice(0, 54), 32, 32);
        c.textAlign = 'right'; c.font = '700 18px Nunito, sans-serif'; c.fillStyle = '#cfd8ee'; c.fillText(`🎤 ${name}`, 736, 32); c.textAlign = 'center';
        const row = (k: number, y: number, size: number, color: string) => {
          const text = lines[k]?.text; if (!text) return;
          do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 700 && (size -= 2) > 16);
          c.fillStyle = color; c.fillText(text, 384, y);
        };
        if (lines.length) { row(i - 1, 120, 28, 'rgba(255,255,255,0.35)'); row(i, 190, 46, '#ffd66b'); row(i + 1, 262, 32, 'rgba(255,255,255,0.7)'); row(i + 2, 316, 26, 'rgba(255,255,255,0.35)'); }
        else { c.font = '800 30px Nunito, sans-serif'; c.fillStyle = '#fff'; c.fillText(lyrics ? '' : 'Шукаю слова…', 384, 200); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 396, 704, 8); c.fillStyle = '#5aa0ff'; c.fillRect(32, 396, 704 * Math.min(1, Math.max(0, performance.now() - began) / 1000 / length), 8);
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const end = setTimeout(() => audio.pause(), Math.max(1000, (length + 1 - (song.ago ?? 0)) * 1000));
    return () => { cancelAnimationFrame(raf); clearTimeout(end); clearTimeout(startTimer); clearTimeout(endTimer); api.current.intro(null); setRibbon(null); audio.pause(); unmix(); pauseMusic(false); api.current.tv(null); };
  }, [song.url, song.title, song.artist, song.sec, name]);
  return ribbon ? <SongRibbon name={name} title={song.title} artist={song.artist} count={ribbon.count} /> : null;
}
