import { useEffect, useRef, useState } from 'react';
import { REWARDS } from '../game/content';
import { SONGS, beats, judge, length, type Song } from '../game/songs';
import { UKRAINIAN_HITS, WORLD_HITS, type MusicTrack } from '../game/music';
import { melody, pauseMusic } from './sound';
import { SingAlong } from './SingAlong';
import { Grabber, useSheet } from './Sheet';
import { KaraokeQueue } from './KaraokeQueue';
import type { LineState } from '../game/queue';

type MusicMode = 'real' | 'classic' | 'ukrainian' | 'world';

/** Tap every syllable in time. The same picture is shown on the big screen behind the singer. */
export function Karaoke({ stage, onWin, onClose, onHear, onShare, voice, line, lineBusy, lineError, onLine }: { line: LineState | null; lineBusy: boolean; lineError: string; onLine: (move: 'join' | 'leave' | 'confirm' | 'decline' | 'done') => void; stage: (c: HTMLCanvasElement | null) => (() => void) | null; onWin: () => void; onClose: () => void; onHear: (level: number) => void; onShare: (k: { title: string; artist: string; url: string; off: number; sec: number } | null) => void; voice: { on: boolean; toggle: () => void } }) {
  const [mode, setMode] = useState<MusicMode>('real'), [words, setWords] = useState(true), [singing, setSinging] = useState(false);
  const [song, setSong] = useState<Song | null>(null);
  const [streamTrack, setStreamTrack] = useState<MusicTrack | null>(null);
  const [result, setResult] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sheet = useSheet([22, 60, 90], 1);
  const live = singing || !!song || !!streamTrack;
  // Sing along to the big screen behind: hide the words here and the sheet sinks to a strip.
  useEffect(() => { sheet.set(live && !words ? 0 : 1); }, [live, words]); // eslint-disable-line react-hooks/exhaustive-deps
  const ref = useRef<HTMLCanvasElement>(null), tap = useRef<() => void>(() => undefined), api = useRef({ stage, onWin });
  api.current = { stage, onWin };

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
        setResult(pct); if (pct >= 45) api.current.onWin();
        return;
      }
      if (t - lastDraw > 1 / 30) {
        flash -= t - lastDraw; lastDraw = t;
        const line = list[Math.max(0, Math.min(list.length - 1, next))].line, cur = next > 0 && list[next - 1].line === line - 1 && list[next]?.at - t > song.beat * 1.2 ? line - 1 : line;
        const g = c.createLinearGradient(0, 0, 0, 432); g.addColorStop(0, '#3b1a44'); g.addColorStop(1, '#14233d'); c.fillStyle = g; c.fillRect(0, 0, 768, 432);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '800 24px Nunito, sans-serif'; c.fillStyle = '#e9c98a'; c.fillText(song.title, 32, 34);
        if (flash > 0) { c.textAlign = 'right'; c.fillStyle = word === 'Мимо' ? '#f08a9c' : '#b6e38a'; c.fillText(word, 736, 34); }
        [cur, cur + 1].forEach((l, row) => {
          const parts = list.map((b, i) => ({ ...b, i })).filter((b) => b.line === l); let size = row ? 34 : 50;
          const text = parts.map((p) => p.text + (p.end ? ' ' : '')).join('').trim();
          do c.font = `900 ${size}px Nunito, sans-serif`; while (c.measureText(text).width > 700 && (size -= 2) > 16);
          let x = 384 - c.measureText(text).width / 2; c.textAlign = 'left';
          for (const p of parts) {
            const s = p.text + (p.end ? ' ' : '');
            c.fillStyle = row ? 'rgba(255,255,255,0.45)' : hit[p.i] > 0 ? '#ffd36b' : p.at <= t ? '#f7a8b8' : '#ffffff';
            c.fillText(s, x, row ? 250 : 165); const w = c.measureText(p.text).width;
            // A ball that touches each syllable exactly on its beat.
            if (!row && Math.abs(p.at - t) < song.beat * 0.55) { const k = (p.at - t) / song.beat; c.beginPath(); c.arc(x + w / 2 - k * 40, 108 - Math.abs(k) * 46, 10, 0, 7); c.fillStyle = '#ffd36b'; c.fill(); }
            x += c.measureText(s).width;
          }
        });
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(32, 396, 704, 8); c.fillStyle = '#e0274f'; c.fillRect(32, 396, 704 * Math.min(1, t / length(song)), 8);
        paint?.();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); pauseMusic(false); api.current.stage(null); };
  }, [song]);

  // Handle streaming music mode
  useEffect(() => {
    if (!streamTrack) return;
    const audio = audioRef.current!;
    const paint = api.current.stage(ref.current);
    const start = performance.now();
    
    // Try to play music (may be blocked by CORS or licensing)
    audio.src = streamTrack.url;
    let played = false;
    audio.onplaying = () => { played = true; };
    audio.play().catch(() => undefined);
    
    let raf = 0;
    const now = () => (performance.now() - start) / 1000;
    
    const loop = () => {
      const t = now();
      const progress = audio.currentTime / streamTrack.duration;
      
      if (t > streamTrack.duration || audio.ended) {
        // Paid only when the sound really played for most of the track.
        const pct = played && audio.currentTime > streamTrack.duration * 0.8 ? 85 : 0;
        setResult(pct);
        if (pct) api.current.onWin();
        return;
      }
      
      if (ref.current) {
        const c = ref.current.getContext('2d')!;
        const g = c.createLinearGradient(0, 0, 0, 432);
        g.addColorStop(0, '#2d1f3d');
        g.addColorStop(1, '#1a1a2d');
        c.fillStyle = g;
        c.fillRect(0, 0, 768, 432);
        
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.font = '800 32px Nunito, sans-serif';
        c.fillStyle = '#e9c98a';
        c.fillText(streamTrack.title, 384, 80);
        
        c.font = '600 20px Nunito, sans-serif';
        c.fillStyle = '#a8d08a';
        c.fillText(streamTrack.artist, 384, 120);
        
        // Visualizer bars
        const bars = 8;
        const barWidth = 60;
        const baseX = 384 - (bars * barWidth) / 2;
        
        for (let i = 0; i < bars; i++) {
          const height = Math.sin(progress * Math.PI * 2 + i * 0.5) * 60 + 80;
          c.fillStyle = `hsl(${120 + i * 15}, 70%, 50%)`;
          c.fillRect(baseX + i * barWidth + 15, 300 - height, 30, height);
        }
        
        // Progress bar
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fillRect(32, 396, 704, 8);
        c.fillStyle = '#e0274f';
        c.fillRect(32, 396, 704 * progress, 8);
        
        // Time display
        c.font = '500 14px Nunito, sans-serif';
        c.fillStyle = '#ffffff';
        c.textAlign = 'left';
        c.fillText(`${Math.floor(audio.currentTime / 60)}:${String(Math.floor(audio.currentTime % 60)).padStart(2, '0')}`, 32, 420);
        c.textAlign = 'right';
        c.fillText(`${Math.floor(streamTrack.duration / 60)}:${String(Math.floor(streamTrack.duration % 60)).padStart(2, '0')}`, 736, 420);
        
        paint?.();
      }
      
      raf = requestAnimationFrame(loop);
    };
    
    raf = requestAnimationFrame(loop);
    return () => { 
      cancelAnimationFrame(raf);
      audio.pause();
      api.current.stage(null);
    };
  }, [streamTrack]);
  return (
    <section role="dialog" aria-label="Караоке" style={innerWidth < 768 ? sheet.style : undefined} className="panel absolute inset-x-0 bottom-0 z-30 mx-auto flex max-w-[560px] flex-col !rounded-b-none !rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 md:inset-x-2 md:bottom-4 md:!h-auto md:max-h-[88dvh] md:!rounded-3xl md:pt-4">
      <Grabber handle={sheet.handle} />
      <audio ref={audioRef} crossOrigin="anonymous" />
      <header className="mb-3 flex items-center justify-between gap-2"><h2 className="mr-auto text-xl font-black">Караоке</h2>{live && <button className="chip md:hidden" aria-pressed={words} onClick={() => setWords((w) => !w)}>Слова: {words ? 'так' : 'ні'}</button>}<button className="chip" onClick={onClose}>Закрити</button></header>
      <div className="scroll-y min-h-0 flex-1">
      <KaraokeQueue line={line} busy={lineBusy} error={lineError} onMove={onLine} />
      {line?.you !== 'singing' ? <p className="text-sm font-bold text-wood/75">Співати можна, коли підійде ваша черга.</p> : <>
      {!song && !streamTrack && (
        <div className="grid gap-2">
          {mode === 'real' && <SingAlong words={words} onPhase={setSinging} stage={stage} onWin={onWin} onHear={onHear} onShare={onShare} voice={voice} />}
          {/* Song/Track list */}
          <div className={`max-h-64 overflow-y-auto space-y-2 ${mode === 'real' ? 'hidden' : ''}`}>
            {mode === 'classic' && (
              <>
                {SONGS.map((s) => (
                  <button 
                    key={s.id} 
                    className="btn btn-ghost !justify-between w-full text-left"
                    onClick={() => setSong(s)}
                  >
                    <span>{s.title}</span>
                    <span className="text-sm">{s.beat < 0.37 ? 'швидка' : s.beat < 0.42 ? 'середня' : 'повільна'}</span>
                  </button>
                ))}
              </>
            )}
            {mode === 'ukrainian' && (
              <>
                {UKRAINIAN_HITS.map((track) => (
                  <button 
                    key={track.id}
                    className="btn btn-ghost !justify-between w-full text-left"
                    onClick={() => setStreamTrack(track)}
                  >
                    <div className="text-left">
                      <div className="font-bold">{track.title}</div>
                      <div className="text-xs opacity-70">{track.artist}</div>
                    </div>
                    <span className="text-sm">{Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, '0')}</span>
                  </button>
                ))}
              </>
            )}
            {mode === 'world' && (
              <>
                {WORLD_HITS.map((track) => (
                  <button 
                    key={track.id}
                    className="btn btn-ghost !justify-between w-full text-left"
                    onClick={() => setStreamTrack(track)}
                  >
                    <div className="text-left">
                      <div className="font-bold">{track.title}</div>
                      <div className="text-xs opacity-70">{track.artist}</div>
                    </div>
                    <span className="text-sm">{Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, '0')}</span>
                  </button>
                ))}
              </>
            )}
          </div>

          <p className={`text-sm font-bold ${mode === 'real' ? 'hidden' : ''}`}>
            {mode === 'classic' && `Натискайте на кожен склад у ритм. За добрий спів ${REWARDS.karaoke} ₴.`}
            {mode === 'ukrainian' && `Слухайте українські хіти. За слуховування ${REWARDS.karaoke} ₴.`}
            {mode === 'world' && `Слухайте світові хіти. За слуховування ${REWARDS.karaoke} ₴.`}
          </p>
        </div>
      )}

      {song && result === null && (
        <>
          <canvas ref={ref} width={768} height={432} className={`mx-auto mb-3 w-full max-w-[420px] rounded-xl md:hidden ${words ? '' : 'hidden'}`} />
          <button className="btn btn-primary w-full !min-h-14 touch-none text-lg" onPointerDown={() => tap.current()}>
            Співати (пробіл)
          </button>
        </>
      )}

      {streamTrack && result === null && (
        <>
          <canvas ref={ref} width={768} height={432} className={`mx-auto mb-3 w-full max-w-[420px] rounded-xl md:hidden ${words ? '' : 'hidden'}`} />
          <button className="btn btn-secondary w-full" onClick={() => setStreamTrack(null)}>
            Закінчити слуховування
          </button>
        </>
      )}

      {result !== null && (
        <div className="text-center">
          <p className="text-2xl font-black">{result}%</p>
          <p className="mb-3 font-bold">
            {result >= 80 ? 'Зал аплодує стоячи!' : result >= 45 ? 'Гарно заспівали!' : 'Спробуйте потрапляти в ритм'}
          </p>
          <button 
            className="btn btn-primary w-full" 
            onClick={() => { 
              setResult(null); 
              setSong(null); 
              setStreamTrack(null);
              setMode('classic');
            }}
          >
            Інша пісня
          </button>
        </div>
      )}
      </>}
      </div>
    </section>
  );
}
