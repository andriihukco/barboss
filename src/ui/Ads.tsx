import { useEffect, useState } from 'react';
import { STATUS, type BidStatus } from '../game/auction';
import type { Ad } from '../game/content';
import { AD_SLOTS } from '../game/layout';
import { adStore, shrink, type MyBid } from '../net/ads';
import { Modal } from './Modals';

const when = (iso: string) => new Date(iso).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function AdView({ ad, onBid, onClose }: { ad: Ad; onBid: () => void; onClose: () => void }) {
  useEffect(() => { adStore.look(ad.slot, 'open'); }, [ad.slot]);
  return (
  <Modal title="Реклама" onClose={onClose}>
    {ad.image_url ? <img src={ad.image_url} alt={ad.title} className="mb-3 max-h-[46dvh] w-full rounded-2xl object-contain" /> : <div className="mb-3 rounded-2xl p-6 text-white" style={{ background: ad.color }}><div className="text-2xl font-black">{ad.title}</div><div className="mt-1">{ad.subtitle}</div></div>}
    {ad.link_url?.startsWith('https://') && <a className="btn btn-primary mb-2 w-full" href={ad.link_url} target="_blank" rel="noopener noreferrer sponsored" onClick={() => adStore.click(ad.slot)}>Відкрити {new URL(ad.link_url).hostname}</a>}
    {ad.ends_at && <p className="mb-2 text-center text-sm font-bold">Місце звільниться {when(ad.ends_at)}</p>}
    <button className="btn btn-ghost w-full" onClick={onBid}>Поставити сюди свою рекламу від {ad.next_bid ?? 200} грн</button>
  </Modal>
  );
}

export function BidForm({ ads, slot: first, fresh, onClose, say }: { fresh?: boolean; ads: Ad[]; slot: number; onClose: () => void; say: (t: string) => void }) {
  const [tab, setTab] = useState<'mine' | 'new'>(fresh ? 'new' : 'mine'), [slot, setSlot] = useState(first), least = ads.find((a) => a.slot === slot)?.next_bid ?? 200;
  const [f, setF] = useState({ title: '', subtitle: '', link_url: '', contact: '', amount: '' }), [image, setImage] = useState<{ blob: Blob; url: string } | null>(null), [busy, setBusy] = useState(false), [mine, setMine] = useState<MyBid[]>([]);
  useEffect(() => { void adStore.mine().then(setMine); }, []);
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);
  const [, , , , w, h] = AD_SLOTS.find((s) => s.id === slot)!.at, amount = Number(f.amount || least);
  const field = (k: keyof typeof f, label: string, o: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="block text-sm font-extrabold">{label}<input className="field mt-1 w-full text-base" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...o} /></label>;
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { setMine(await adStore.place({ ...f, slot, amount, image: image?.blob ?? null })); setF({ ...f, title: '', subtitle: '', amount: '' }); setImage(null); say('Заявку надіслано на перевірку'); } catch (x) { say((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Рекламний кабінет" onClose={onClose}>
      <div role="tablist" aria-label="Кабінет" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-cream-2 p-1">
        {([['mine', `Мої реклами${mine.length ? ` · ${mine.length}` : ''}`], ['new', 'Нова реклама']] as const).map(([id, t]) => <button key={id} role="tab" aria-selected={tab === id} className={`min-h-10 rounded-lg text-sm font-extrabold ${tab === id ? 'bg-white shadow' : 'text-wood/70'}`} onClick={() => setTab(id)}>{t}</button>)}
      </div>
      {tab === 'mine' && <Cabinet mine={mine} onNew={() => setTab('new')} />}
      {tab === 'new' && <form onSubmit={(e) => void send(e)} className="grid gap-3">
        <label className="text-sm font-extrabold">Місце<select className="field mt-1 w-full text-base" value={slot} onChange={(e) => { setSlot(Number(e.target.value)); setF({ ...f, amount: '' }); }}>{AD_SLOTS.map((s) => <option key={s.id} value={s.id}>{s.name}, від {ads.find((a) => a.slot === s.id)?.next_bid ?? 200} грн</option>)}</select></label>
        <label className="grid cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-wood/30 bg-cream-2 text-center text-sm font-extrabold" style={{ aspectRatio: `${w} / ${h}`, maxHeight: 240 }}>
          {image ? <img src={image.url} alt="Ваша картинка" className="h-full w-full object-cover" /> : <span className="p-4">Додати картинку<br /><span className="font-semibold">Співвідношення {w > h ? `${(w / h).toFixed(1)}:1` : `1:${(h / w).toFixed(1)}`}</span></span>}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) shrink(x).then((blob) => setImage({ blob, url: URL.createObjectURL(blob) })).catch((er: Error) => say(er.message)); }} />
        </label>
        {field('title', 'Заголовок', { required: true, minLength: 2, maxLength: 60 })}
        {field('subtitle', 'Текст під заголовком', { maxLength: 90 })}
        {field('link_url', 'Посилання', { type: 'url', pattern: 'https://.+', placeholder: 'https://', maxLength: 250 })}
        {field('contact', 'Телефон або пошта для оплати', { required: true, minLength: 5, maxLength: 120 })}
        {field('amount', 'Ставка за 24 години, грн', { type: 'number', min: least, step: 1, placeholder: String(least) })}
        <button className="btn btn-primary" disabled={busy}>Запропонувати {amount} грн</button>
        <p className="text-sm">Спершу адміністратор перевірить рекламу й надішле рахунок. Місце займає найбільша оплачена ставка. Це справжні гроші, не ігрові.</p>
      </form>}
    </Modal>
  );
}

const FLOW: BidStatus[] = ['pending', 'approved', 'paid', 'live'];
const Tile = ({ n, label }: { n: number; label: string }) => <div className="rounded-xl bg-cream-2 p-2 text-center"><div className="text-xl font-black tabular-nums">{n.toLocaleString('uk-UA')}</div><div className="text-[11px] font-extrabold uppercase tracking-wide text-wood/60">{label}</div></div>;

/** What an advertiser wants to know first: where the ad is on its way, and how many people saw it. */
function Cabinet({ mine, onNew }: { mine: MyBid[]; onNew: () => void }) {
  if (!mine.length) return <div className="grid place-items-center gap-3 py-6 text-center"><p className="font-bold">Ви ще не рекламувалися в барі.</p><button className="btn btn-primary" onClick={onNew}>Створити рекламу</button></div>;
  return (
    <div className="grid gap-3">
      {mine.map((b) => {
        const step = FLOW.indexOf(b.status), over = b.status === 'ended' || b.status === 'rejected';
        return (
          <article key={b.id} className="rounded-2xl border-2 border-[#e3dac9] bg-white p-3">
            <header className="flex items-start justify-between gap-2"><div className="min-w-0"><b className="block truncate text-lg leading-tight">{b.title}</b><span className="text-xs font-bold text-wood/60">{place(b.slot)} · {b.amount} грн</span></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${b.status === 'live' ? 'bg-leaf text-white' : over ? 'bg-wood/10 text-wood/70' : 'bg-gold/30 text-wood'}`}>{STATUS[b.status]}</span></header>
            {!over && <div className="mt-2 grid grid-cols-4 gap-1" aria-label="Етапи">{FLOW.map((f, i) => <span key={f} className={`h-1.5 rounded-full ${i <= step ? 'bg-cherry' : 'bg-cream-2'}`} />)}</div>}
            {b.note && <p className="mt-2 rounded-lg bg-cream-2 p-2 text-sm font-bold">{b.note}</p>}
            {b.ends_at && b.status === 'live' && <p className="mt-2 text-sm font-bold">Показується до {when(b.ends_at)}</p>}
            {(b.status === 'live' || b.status === 'ended') && <div className="mt-2 grid grid-cols-3 gap-2"><Tile n={b.views} label="Бачили" /><Tile n={b.opens} label="Відкрили" /><Tile n={b.clicks} label="Перейшли" /></div>}
          </article>
        );
      })}
      <button className="btn btn-ghost" onClick={onNew}>Нова реклама</button>
    </div>
  );
}
const place = (n: number) => AD_SLOTS.find((s) => s.id === n)?.name ?? `Місце ${n}`;
