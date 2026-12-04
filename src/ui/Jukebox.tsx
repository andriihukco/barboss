import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { HITS, searchLink, type Hit } from '../game/hits';
import { jukebox } from './hitplayer';
import { Modal } from './Modals';

const ERAS: [string, number, number][] = [['Усі', 0, 3000], ['1991–1999', 1991, 1999], ['2000–2009', 2000, 2009], ['2010–2021', 2010, 2021]];
const lower = (s: string) => s.toLocaleLowerCase('uk');

/** The jukebox: the 100 golden hits of independent Ukraine, as listed by Главком. Each one plays a 30-second preview, then the next follows. */
export function Jukebox({ onClose, say, onPlay }: { onClose: () => void; say: (t: string) => void; onPlay: () => void }) {
  const [era, setEra] = useState(0), [q, setQ] = useState(''), [busy, setBusy] = useState<number | null>(null);
  const now = useSyncExternalStore(jukebox.subscribe, () => jukebox.now), playing = useSyncExternalStore(jukebox.subscribe, () => jukebox.playing);
  const list = useMemo(() => HITS.filter((h) => h.year >= ERAS[era][1] && h.year <= ERAS[era][2] && (!q || lower(`${h.title} ${h.artist}`).includes(lower(q)))), [era, q]);
  const play = async (h: Hit) => {
    if (now?.hit.n === h.n) return jukebox.toggle();
    setBusy(h.n); const ok = await jukebox.play(h, list.length ? list : HITS); setBusy(null);
    if (ok) onPlay(); else say('Фрагмент зараз не завантажився');
  };
  useEffect(() => { document.getElementById(`hit-${now?.hit.n}`)?.scrollIntoView({ block: 'nearest' }); }, [now?.hit.n]);
  return (
    <Modal title="Музичний автомат" onClose={onClose} side>
      <p className="mb-2 text-[13px] font-bold text-wood/75">ТОП-100 золотих хітів Незалежної України за версією «Главкому». Грає фрагмент, далі наступна пісня.</p>
      <div className="mb-2 flex flex-wrap gap-1.5">{ERAS.map(([t], i) => <button key={t} className="chip" aria-pressed={i === era} onClick={() => setEra(i)}>{t}</button>)}</div>
      <input className="mb-2 w-full rounded-xl border-2 border-wood/25 bg-cream px-3 py-2 font-bold" placeholder="Пошук: пісня або виконавець" aria-label="Пошук пісні" value={q} onChange={(e) => setQ(e.target.value)} />
      <ol className="max-h-[44dvh] overflow-y-auto rounded-xl bg-cream-2 p-1" aria-label="Список пісень">
        {list.map((h) => {
          const on = now?.hit.n === h.n, ok = jukebox.playable(h);
          return (
            <li id={`hit-${h.n}`} key={h.n} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${on ? 'bg-cherry/15' : ''}`}>
              <span className="w-7 shrink-0 text-right text-xs font-extrabold text-wood/60">{h.n}</span>
              <div className="min-w-0 flex-1 leading-tight"><b className="block truncate">{h.title}</b><span className="block truncate text-[13px] text-wood/75">{h.artist}, {h.year}</span></div>
              {ok ? <button className="btn btn-primary shrink-0 !px-3 !py-1" aria-label={`${on && playing ? 'Пауза' : 'Грати'}: ${h.title}`} disabled={busy === h.n} onClick={() => void play(h)}>{busy === h.n ? '…' : on && playing ? '❚❚' : '▶'}</button>
                : <a className="chip shrink-0" href={searchLink(h)} target="_blank" rel="noreferrer noopener" title="Фрагмента немає. Повну пісню можна знайти самому">Знайти</a>}
            </li>
          );
        })}
        {!list.length && <li className="p-4 text-center font-bold">Нічого не знайдено</li>}
      </ol>
      {now && (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-wood p-2 text-cream" role="group" aria-label="Зараз грає">
          <img src={now.found.art} alt="" className="size-11 rounded-md" width={44} height={44} />
          <div className="min-w-0 flex-1 leading-tight"><b className="block truncate">{now.hit.title}</b><a className="block truncate text-xs underline" href={now.found.page} target="_blank" rel="noreferrer noopener">Слухати повністю в Apple Music</a></div>
          <button className="chip !text-wood" aria-label="Попередня" onClick={jukebox.prev}>⏮</button>
          <button className="chip !text-wood" aria-label={playing ? "Пауза" : "Грати"} onClick={jukebox.toggle}>{playing ? '❚❚' : '▶'}</button>
          <button className="chip !text-wood" aria-label="Наступна" onClick={jukebox.next}>⏭</button>
        </div>
      )}
    </Modal>
  );
}
