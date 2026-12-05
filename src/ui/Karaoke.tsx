import { useEffect, useRef, useState } from 'react';
import { REWARDS } from '../game/content';
import { beats, judge, length, type Song } from '../game/songs';
import type { LineState } from '../game/queue';
import { melody, pauseMusic } from './sound';
import { SingAlong } from './SingAlong';
import './dvd.css';

/** Karaoke. The menu is full screen: songs on the left, who is on stage and in the line on the right. Picking a song locks it in, and once you sing the menu shrinks to one small bar while the words run on the big screen behind the stage. */
export function Karaoke({ stage, intro, name, onWin, onClose, onHear, onShare, voice, line, lineBusy, lineError, onLine }: { intro: (card: HTMLCanvasElement | null) => (() => void) | null; name: string; line: LineState | null; lineBusy: boolean; lineError: string; onLine: (move: 'join' | 'leave' | 'confirm' | 'decline' | 'done', song?: string) => void; stage: (c: HTMLCanvasElement | null) => (() => void) | null; onWin: () => void; onClose: () => void; onHear: (level: number) => void; onShare: (k: { title: string; artist: string; url: string; off: number; sec: number; lead?: number } | null) => void; voice: { on: boolean; toggle: () => void } }) {
  const [song, setSong] = useState<Song | null>(null), [result, setResult] = useState<number | null>(null), [singing, setSinging] = useState(false);
  const playing = singing || !!song;
  // Leaving hands the microphone on to the next in line, then closes the menu.
  const leave = () => { onLine('done'); onClose(); };
  const ref = useRef<HTMLCanvasElement>(null), tap = useRef<() => void>(() => undefined), api = useRef({ stage, onWin, done: () => onLine('done') });
  api.current = { stage, onWin, done: () => onLine('done') };

  // Handle classic songs mode
  useEffect(() => {
    if (!song) return;
    const el = ref.current!, c = el.getContext('2d')!, list = beats(song), hit: number[] = list.map(() => -1), start = performance.now();
    const paint = api.current.stage(el);
    let raf = 0, next = 0, flash = 0, word = '';
    pauseMusic(true);
    const now = () => (performance.now() - start) / 1000;
    tap.current = () => {
      const t = now(); let best = -1;
      list.forEach((b, i) => { if (hit[i] < 0 && (best < 0 || Math.abs(b.at - t) < Math.abs(list[best].at - t))) best = i; });
      if (best < 0) return;
      const s = judge(list[best].at - t);
      if (s) hit[best] = s;
      flash = 0.4; word = ['Мимо', 'Добре', 'Чудово!'][s];
    };
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tap.current(); } };
    addEventListener('keydown', key);
    let lastDraw = 0;
    const loop = () => {
      const t = now();
      while (next < list.length && list[next].at <= t) { melody(list[next].note, next % 4 === 0); next++; }
      list.forEach((b, i) => { if (hit[i] < 0 && b.at < t - 0.2) hit[i] = 0; });
      if (t > length(song)) {
        const pct = Math.round((hit.reduce((a, h) => a + Math.max(0, h), 0) / (list.length * 2)) * 100);
        setResult(pct); if (pct >= 45) api.current.onWin(); api.current.done();
        return;
      }
      if (t - lastDraw > 1 / 30) {
        flash -= t - lastDraw; lastDraw = t;
        const line = list[Math.max(0, Math.min(list.length - 1, next))].line, cur = next > 0 && list[next - 1].line === line - 1 && list[next]?.at - t > song.beat * 1.2 ? line - 1 : line;
        const g = c.createLinearGradient(0, 0, 0, 432); g.addColorStop(0, '#1d4fc4'); g.addColorStop(1, '#0a1a4a'); c.fillStyle = g; c.fillRect(0, 0, 768, 432);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 24px Nunito, sans-serif'; c.fillStyle = '#bcd6ff'; c.fillText(song.title, 32, 34);
        if (flash > 0) { c.textAlign = 'right'; c.fillStyle = word === 'Мимо' ? '#f08a9c' : '#b6e38a'; c.fillText(word, 736, 34); }
        [cur, cur + 1].forEach((l, row) => {
          const parts = list.map((b, i) => ({ ...b, i })).filter((b) => b.line === l); let size = row ? 34 : 50;
          const text = parts.map((p) => p.text + (p.end ? ' ' : '')).join('').trim();
          do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 700 && (size -= 2) > 16);
          let x = 384 - c.measureText(text).width / 2; c.textAlign = 'left';
          for (const p of parts) {
            const s = p.text + (p.end ? ' ' : '');
            c.fillStyle = row ? 'rgba(255,255,255,0.45)' : hit[p.i] > 0 ? '#ffd36b' : p.at <= t ? '#8fc2ff' : '#ffffff';
            c.fillText(s, x, row ? 250 : 165); const w = c.measureText(p.text).width;
            // A ball that touches each syllable exactly on its beat.
            if (!row && Math.abs(p.at - t) < song.beat * 0.55) { const k = (p.at - t) / song.beat; c.beginPath(); c.arc(x + w / 2 - k * 40, 108 - Math.abs(k) * 46, 10, 0, 7); c.fillStyle = '#ffd36b'; c.fill(); }
            x += c.measureText(s).width;
          }
        });
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 396, 704, 8); c.fillStyle = '#5aa0ff'; c.fillRect(32, 396, 704 * Math.min(1, t / length(song)), 8);
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); pauseMusic(false); api.current.stage(null); };
  }, [song]);

  return (
    <section role="dialog" aria-modal={!playing} aria-label="Караоке" className={`dvd ${playing ? 'dvd-live' : ''}`}>
      {!playing && <header className="dvd-head">
        <span className="dvd-disc" aria-hidden />
        <h2 className="dvd-logo mr-auto">КАРАОКЕ</h2>
        <button className="dvd-btn" onClick={onClose}>✕ Закрити</button>
      </header>}
      <>
        {!song && result === null && <SingAlong line={line} lineBusy={lineBusy} lineError={lineError} onLine={onLine} onDone={() => onLine('done')} onLeave={leave} intro={intro} name={name} onPhase={setSinging} stage={stage} onWin={onWin} onHear={onHear} onShare={onShare} voice={voice} onRhythm={setSong} onClose={onClose} />}
        {song && result === null && (
          <>
            <canvas ref={ref} width={768} height={432} style={{ display: 'none' }} />
            <section className="dvd-live-bar" aria-label="Ритм">
              <p className="dvd-now"><span aria-hidden>🥁</span><b className="truncate">{song.title}</b></p>
              <p className="dvd-fine">Слова на екрані над сценою. Натискайте на кожен склад у ритм. За добрий спів {REWARDS.karaoke} ₴.</p>
              <button className="dvd-btn dvd-go w-full touch-none" style={{ minHeight: 64, fontSize: 20 }} onPointerDown={() => tap.current()}>Співати (пробіл)</button>
              <div className="dvd-actions"><button className="dvd-btn flex-1" onClick={() => { setSong(null); onLine('done'); }}>■ Закінчити</button><button className="dvd-btn flex-1" onClick={leave}>✕ Покинути караоке</button></div>
            </section>
          </>
        )}
        {result !== null && (
          <div className="dvd-stage text-center">
            <p className="text-6xl font-black text-gold">{result}%</p>
            <p className="my-3 text-xl font-bold">{result >= 80 ? 'Зал аплодує стоячи!' : result >= 45 ? 'Гарно заспівали!' : 'Спробуйте потрапляти в ритм'}</p>
            <button className="dvd-btn dvd-go" onClick={() => { setResult(null); setSong(null); }}>Інша пісня</button>
          </div>
        )}
      </>
    </section>
  );
}
