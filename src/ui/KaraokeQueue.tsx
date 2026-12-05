import { ASK_SECONDS, TURN_SECONDS, type LineState } from '../game/queue';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The karaoke line: who sings now, who waits, and the buttons to join, say yes when asked, or hand the microphone on. */
export function KaraokeQueue({ line, busy, error, onMove }: { line: LineState | null; busy: boolean; error: string; onMove: (move: 'join' | 'leave' | 'confirm' | 'decline' | 'done') => void }) {
  const you = line?.you ?? 'none';
  return (
    <section className="mb-2 rounded-xl bg-cream-2 p-2" aria-label="Черга на караоке">
      <h3 className="mb-1 text-sm font-black">Черга на караоке</h3>
      <p className="mb-1 text-[13px] font-bold text-wood/75">Кожен співає до {TURN_SECONDS / 60} хвилин. Потім мікрофон отримує наступний, і має {ASK_SECONDS} секунд, щоб погодитись.</p>
      <div className="mb-1 flex items-center gap-2 rounded-lg bg-wood p-2 text-cream" role="group" aria-label="Зараз співає">
        <span aria-hidden>🎤</span>
        <b className="min-w-0 flex-1 truncate">{line?.singer ? line.singer.nick : 'Мікрофон вільний'}</b>
        {line?.singer && <span className="text-xs font-extrabold">{clock(line.singer.left)}</span>}
      </div>
      {line?.asking && <p className="mb-1 text-sm font-bold" role="status">Запитуємо: {line.asking.nick} ({line.asking.left} с)</p>}
      <ol className="mb-2 max-h-[16dvh] overflow-y-auto" aria-label="Хто чекає">
        {line?.line.map((p, i) => <li key={p.id} className="flex gap-2 px-1 py-0.5 text-sm"><span className="w-5 text-right font-extrabold text-wood/60">{i + 1}</span><span className="truncate">{p.nick}</span></li>)}
        {!line?.line.length && <li className="px-1 py-0.5 text-sm text-wood/75">Нікого не чекає</li>}
      </ol>
      {error && <p role="alert" className="mb-2 rounded-xl bg-cherry/15 px-3 py-2 text-sm font-bold text-cherry-dark">{error}</p>}
      {you === 'asking' && (
        <div className="flex gap-2"><button className="btn btn-primary flex-1" disabled={busy} onClick={() => onMove('confirm')}>{busy ? '…' : 'Співати зараз'}</button><button className="chip" disabled={busy} onClick={() => onMove('decline')}>Пропустити</button></div>
      )}
      {you === 'singing' && <button className="btn btn-primary w-full" disabled={busy} onClick={() => onMove('done')}>{busy ? '…' : 'Віддати мікрофон'}</button>}
      {you === 'line' && <button className="chip w-full" disabled={busy} onClick={() => onMove('leave')}>{busy ? '…' : `Вийти з черги (ви ${line!.place}-й)`}</button>}
      {you === 'none' && <button className="btn btn-primary w-full" disabled={busy} onClick={() => onMove('join')}>{busy ? '…' : 'Стати в чергу'}</button>}
    </section>
  );
}
