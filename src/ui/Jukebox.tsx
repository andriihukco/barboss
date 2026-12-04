import { useMemo, useState } from 'react';
import { HITS } from '../game/hits';
import { SONG_LIMIT, SONG_PRICE, type JukeboxState } from '../game/queue';
import type { Heard } from './hitplayer';
import { Modal } from './Modals';

const ERAS: [string, number, number][] = [['Усі', 0, 3000], ['1991–1999', 1991, 1999], ['2000–2009', 2000, 2009], ['2010–2021', 2010, 2021]];
const lower = (s: string) => s.toLocaleLowerCase('uk');

/** The music machine of the hall. Songs are bought with money only and play in turn for everybody; when nobody has paid, the bar's own music plays. */
export function Jukebox({ state, heard, wallet, muted, busy, error, onOrder, onMute, onClose }: {
  state: JukeboxState | null; heard: Heard | null; wallet: number; muted: boolean;
  /** The number of the song being paid for right now. */
  busy: number | null; error: string; onOrder: (hit: number) => void; onMute: () => void; onClose: () => void;
}) {
  const [era, setEra] = useState(0), [q, setQ] = useState('');
  const list = useMemo(() => HITS.filter((h) => h.apple && h.year >= ERAS[era][1] && h.year <= ERAS[era][2] && (!q || lower(`${h.title} ${h.artist}`).includes(lower(q)))), [era, q]);
  const mine = state?.mine ?? 0, full = mine >= SONG_LIMIT, poor = wallet < SONG_PRICE, now = state?.now ?? null;
  const why = full ? `У вас уже ${SONG_LIMIT} пісні в черзі` : poor ? 'Не вистачає гривень' : '';
  return (
    <Modal title="Музичний автомат" onClose={onClose} side>
      <p className="mb-2 text-[13px] font-bold text-wood/75">Пісня коштує {SONG_PRICE} ₴ і грає для всієї зали по черзі. Коли ніхто не платив, грає музика бару.</p>
      <div className="mb-2 flex items-center gap-2 rounded-xl bg-wood p-2 text-cream" role="group" aria-label="Зараз грає">
        {heard?.found?.art && <img src={heard.found.art} alt="" className="size-11 rounded-md" width={44} height={44} />}
        <div className="min-w-0 flex-1 leading-tight">
          <b className="block truncate">{now ? now.title : 'Тиша'}</b>
          <span className="block truncate text-xs">{now ? `${now.artist}${now.src === 'paid' ? ` · замовив(ла) ${now.by}` : ' · музика бару'}` : 'Автомат чекає'}</span>
        </div>
        <button className="chip !text-wood" aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'} aria-pressed={!muted} onClick={onMute}>{muted ? '🔇' : '🔊'}</button>
      </div>
      <h3 className="mb-1 text-sm font-black">Черга ({state?.queue.length ?? 0})</h3>
      <ol className="mb-2 max-h-[18dvh] overflow-y-auto rounded-xl bg-cream-2 p-1" aria-label="Черга пісень">
        {state?.queue.map((s, i) => (
          <li key={s.id} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${s.mine ? 'bg-cherry/15' : ''}`}>
            <span className="w-5 shrink-0 text-right text-xs font-extrabold text-wood/60">{i + 1}</span>
            <div className="min-w-0 flex-1 leading-tight"><b className="block truncate">{s.title}</b><span className="block truncate text-[13px] text-wood/75">{s.artist} · {s.mine ? 'ваша' : s.by}</span></div>
          </li>
        ))}
        {!state?.queue.length && <li className="p-2 text-center text-sm font-bold text-wood/75">Черга порожня. Замовте першу пісню</li>}
      </ol>
      <h3 className="mb-1 text-sm font-black">Замовити пісню</h3>
      <div className="mb-2 flex flex-wrap gap-1.5">{ERAS.map(([t], i) => <button key={t} className="chip" aria-pressed={i === era} onClick={() => setEra(i)}>{t}</button>)}</div>
      <input className="mb-2 w-full rounded-xl border-2 border-wood/25 bg-cream px-3 py-2 font-bold" placeholder="Пошук: пісня або виконавець" aria-label="Пошук пісні" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <p role="alert" className="mb-2 rounded-xl bg-cherry/15 px-3 py-2 text-sm font-bold text-cherry-dark">{error}</p>}
      {why && !error && <p className="mb-2 text-sm font-bold text-wood/75">{why}</p>}
      <ol className="max-h-[30dvh] overflow-y-auto rounded-xl bg-cream-2 p-1" aria-label="Список пісень">
        {list.map((h) => (
          <li key={h.n} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
            <span className="w-7 shrink-0 text-right text-xs font-extrabold text-wood/60">{h.n}</span>
            <div className="min-w-0 flex-1 leading-tight"><b className="block truncate">{h.title}</b><span className="block truncate text-[13px] text-wood/75">{h.artist}, {h.year}</span></div>
            <button className="btn btn-primary shrink-0 !px-3 !py-1" aria-label={`Замовити: ${h.title}, ${SONG_PRICE} гривень`} disabled={busy !== null || full || poor} onClick={() => onOrder(h.n)}>{busy === h.n ? '…' : `${SONG_PRICE} ₴`}</button>
          </li>
        ))}
        {!list.length && <li className="p-4 text-center font-bold">Нічого не знайдено</li>}
      </ol>
    </Modal>
  );
}
