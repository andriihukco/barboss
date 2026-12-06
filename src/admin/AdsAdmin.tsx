import { useState } from 'react';
import { STATUS, STEPS, type Bid, type BidStatus, type Slot } from '../game/auction';
import { AD_SLOTS } from '../game/layout';

const date = (iso: string) => new Date(iso).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const place = (n: number) => AD_SLOTS.find((s) => s.id === n)?.name ?? `Місце ${n}`;

/** Ads in one place: the bids that need an answer first, then the places they are for. */
export function AdsAdmin({ bids, slots, onSet, onSlot }: { bids: Bid[]; slots: Slot[]; onSet: (id: string, s: BidStatus, note: string) => void; onSlot: (s: Slot) => void }) {
  const [only, setOnly] = useState<BidStatus | ''>('pending'), [note, setNote] = useState<Record<string, string>>({}), list = bids.filter((b) => !only || b.status === only);
  return (
    <section className="grid gap-6">
      <div>
        <h2 className="mb-2 text-xl font-black">Заявки на рекламу</h2>
        <div className="mb-3 flex flex-wrap gap-2"><button className="chip" aria-pressed={!only} onClick={() => setOnly('')}>Усі: {bids.length}</button>{(Object.keys(STATUS) as BidStatus[]).map((s) => { const n = bids.filter((b) => b.status === s).length; return n > 0 && <button key={s} className="chip" aria-pressed={only === s} onClick={() => setOnly(s)}>{STATUS[s]}: {n}</button>; })}</div>
        {!list.length && <p className="font-bold">{bids.length ? 'У цьому статусі заявок немає.' : 'Заявок ще немає.'}</p>}
        {list.map((b) => (
          <article key={b.id} className="grid gap-4 border-t border-wood/15 py-4 md:grid-cols-[180px_1fr_240px]">
            {b.image_url ? <a href={b.image_url} target="_blank" rel="noopener noreferrer"><img src={b.image_url} alt={b.title} className="max-h-36 w-full rounded-lg object-contain" /></a> : <div className="grid min-h-20 place-items-center rounded-lg bg-cream-2 text-sm font-bold">Без картинки</div>}
            <div className="min-w-0"><h3 className="text-lg font-black">{b.title}</h3><p>{b.subtitle}</p>
              <p className="mt-2 text-sm"><b>{b.amount.toLocaleString('uk-UA')} грн</b>, {place(b.slot)}</p>
              {b.link_url && <p className="break-all text-sm">Посилання: {b.link_url}</p>}
              {b.details && <p className="whitespace-pre-line text-sm">Докладніше: {b.details}</p>}
              {b.frames?.length ? <div className="mt-2 flex flex-wrap gap-2" aria-label="Додаткові картинки">{b.frames.map((f, i) => <figure key={i} className="w-28 text-xs">{f.image ? <a href={`/api/ads/${f.image}.jpg`} target="_blank" rel="noopener noreferrer"><img src={`/api/ads/${f.image}.jpg`} alt={f.title} className="h-16 w-full rounded object-cover" /></a> : <div className="grid h-16 place-items-center rounded bg-cream-2">без картинки</div>}<figcaption className="truncate font-bold">{f.title}</figcaption></figure>)}</div> : null}
              <p className="break-all text-sm">Контакт: {b.contact}</p><p className="text-sm text-wood/75">Подано {date(b.created_at)}{b.ends_at ? `, до ${date(b.ends_at)}` : ''}, бачили {b.views}, відкрили {b.opens}, перейшли {b.clicks}</p>
            </div>
            <div className="grid content-start gap-2"><b>{STATUS[b.status]}</b>
              {STEPS[b.status].length > 0 && <input aria-label="Примітка для рекламодавця" placeholder="Примітка для рекламодавця" maxLength={200} className="field text-sm" value={note[b.id] ?? b.note} onChange={(e) => setNote({ ...note, [b.id]: e.target.value })} />}
              {STEPS[b.status].map(([s, label], i) => <button key={s} className={`btn ${i ? 'btn-ghost' : 'btn-primary'}`} onClick={() => onSet(b.id, s, note[b.id] ?? b.note)}>{label}</button>)}
            </div>
          </article>
        ))}
      </div>
      <div>
        <h2 className="mb-2 text-xl font-black">Рекламні місця</h2>
        <ul className="grid gap-2">{slots.map((s) => <SlotRow key={s.slot} slot={s} onSave={onSlot} />)}</ul>
      </div>
    </section>
  );
}

/** One place for ads: what it says while nobody has paid for it, and the lowest bid. Stacked on a phone, one row on a wide screen. */
function SlotRow({ slot, onSave }: { slot: Slot; onSave: (s: Slot) => void }) {
  const [s, setS] = useState(slot), dirty = s.title !== slot.title || s.subtitle !== slot.subtitle || s.min_bid !== slot.min_bid;
  return (
    <li><form className="grid gap-2 rounded-xl border border-wood/20 p-3 sm:grid-cols-2 lg:grid-cols-[9rem_1fr_1fr_8rem_auto] lg:items-end" onSubmit={(e) => { e.preventDefault(); if (dirty) onSave(s); }}>
      <b className="sm:col-span-2 lg:col-span-1 lg:self-center">{place(s.slot)}</b>
      <label className="grid gap-1 text-xs font-extrabold text-wood/75">Напис без реклами<input className="field w-full text-sm text-wood" maxLength={60} value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} /></label>
      <label className="grid gap-1 text-xs font-extrabold text-wood/75">Підпис<input className="field w-full text-sm text-wood" maxLength={90} value={s.subtitle} onChange={(e) => setS({ ...s, subtitle: e.target.value })} /></label>
      <label className="grid gap-1 text-xs font-extrabold text-wood/75">Найменша ставка, грн<input type="number" inputMode="numeric" min={1} className="field w-full text-sm text-wood" value={s.min_bid} onChange={(e) => setS({ ...s, min_bid: Math.max(1, Number(e.target.value)) })} /></label>
      <div className="flex items-center justify-between gap-3 self-end lg:grid lg:justify-items-end lg:gap-1"><span className="text-xs font-bold text-wood/70">наступна: {slot.next_bid} грн</span><button className="btn btn-primary" disabled={!dirty}>Зберегти</button></div>
    </form></li>
  );
}
