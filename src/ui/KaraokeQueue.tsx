import { useEffect, useState } from 'react';
import { ASK_SECONDS, type LineState } from '../game/queue';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Counts down in the browser from the number of seconds the server last said. */
function useLeft(sec: number | undefined, key: string | undefined): number {
  const [n, setN] = useState(sec ?? 0);
  useEffect(() => { setN(sec ?? 0); if (sec == null) return; const t = setInterval(() => setN((v) => Math.max(0, v - 1)), 1000); return () => clearInterval(t); }, [sec, key]);
  return n;
}

/** Who is at the microphone and who waits, with the song each one chose. A place is taken by picking a song, so there is no join button here:
 *  only the answers a place can need (start when asked, step out of the line, hand the microphone on). */
export function KaraokeQueue({ line, busy, error, onMove }: { line: LineState | null; busy: boolean; error: string; onMove: (move: 'leave' | 'confirm' | 'decline' | 'done') => void }) {
  const you = line?.you ?? 'none';
  const asked = useLeft(line?.asking?.left, line?.asking?.id), sang = useLeft(line?.singer?.left, line?.singer?.id);
  const free = !line?.singer && !line?.asking && !line?.line.length;
  return (
    <section className="dvd-people" aria-label="Хто співає">
      <h3 className="dvd-h">На сцені</h3>
      <div className="dvd-stagebox" role="group" aria-label="Зараз співає">
        <span aria-hidden>🎤</span>
        <span className="min-w-0 flex-1"><b className="block truncate">{line?.singer ? `${line.singer.nick}${you === 'singing' ? ' (ви)' : ''}` : 'Мікрофон вільний'}</b>{line?.singer?.song && <small className="block truncate">{line.singer.song}</small>}</span>
        {line?.singer && <span className="text-xs font-extrabold">{clock(sang)}</span>}
      </div>
      {line?.asking && <p className="dvd-ask" role="status">Готується: <b>{line.asking.nick}</b>{line.asking.song ? ` · ${line.asking.song}` : ''} ({asked} с)</p>}
      <ol className="dvd-queue-list" aria-label="Хто чекає">
        {line?.line.map((p, i) => <li key={p.id}><span className="n">{i + 1}</span><span className="min-w-0 flex-1"><b className="block truncate">{p.nick}{you === 'line' && line.place === i + 1 ? ' (ви)' : ''}</b>{p.song && <small className="block truncate">{p.song}</small>}</span></li>)}
        {!line?.line.length && <li className="empty">{free ? 'Нікого немає. Оберіть пісню, і мікрофон ваш.' : 'У черзі нікого'}</li>}
      </ol>
      {error && <p role="alert" className="dvd-notice">{error}</p>}
      {you === 'asking' && (
        <div className="dvd-actions">
          <button className="dvd-btn dvd-go flex-1" disabled={busy} aria-busy={busy} onClick={() => onMove('confirm')}>{`Почати (${asked} с)`}</button>
          <button className="dvd-btn" disabled={busy} aria-busy={busy} onClick={() => onMove('decline')}>Пропустити</button>
        </div>
      )}
      {you === 'asking' && <p className="dvd-fine">Не встигнете за {ASK_SECONDS} секунд: мікрофон піде далі, а ви вийдете з черги.</p>}
      {you === 'singing' && <button className="dvd-btn w-full" disabled={busy} aria-busy={busy} onClick={() => onMove('done')}>Віддати мікрофон</button>}
      {you === 'line' && <button className="dvd-btn w-full" disabled={busy} aria-busy={busy} onClick={() => onMove('leave')}>{`Вийти з черги (ви ${line!.place}-й)`}</button>}
    </section>
  );
}
