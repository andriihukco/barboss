import { useEffect, useId, useRef, useState } from 'react';
import type { Passport } from '../models/profile';
import { PolyIcon } from './PolyIcons';

/** One settlement as the server returns it. */
export interface PlaceHit { id: number; name: string; oblast: string; raion: string; lat: number; lon: number; pop: number; kind: 0 | 1 | 2 }
export type PlaceSearch = (q: string) => Promise<PlaceHit[]>;
/** The server's list of every Ukrainian city, town and village. Only what is typed is sent. */
export const searchPlaces: PlaceSearch = (q) => fetch(`/api/places?q=${encodeURIComponent(q)}`, { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('places'); return r.json() as Promise<PlaceHit[]>; });
const KIND = ['село', 'місто', 'велике місто'] as const;
const where = (p: PlaceHit) => [p.oblast, p.raion && `${p.raion} р-н`].filter(Boolean).join(', ');

/**
 * The city field: type a few letters, pick from the list of all cities, towns and villages. A picked place is kept by its id (the passport's `place`);
 * typing again clears the pick, so a name that is not from the list is never presented as a place. Up and down choose, Enter picks, Escape closes.
 * "Яцьки, Київ" narrows by oblast.
 */
export function PlaceField({ passport, onChange, search = searchPlaces, label = 'Місто або село', defaultOpen = false, onShown }: { passport: Passport; onChange: (p: Passport) => void; search?: PlaceSearch; label?: string; /** Told which place is picked (with its coordinates), or null. */ onShown?: (h: PlaceHit | null) => void; /** The list is open at once (stories). */ defaultOpen?: boolean }) {
  const id = useId(), [hits, setHits] = useState<PlaceHit[]>([]), [open, setOpen] = useState(defaultOpen), [at, setAt] = useState(0), [state, setState] = useState<'idle' | 'loading' | 'error'>('idle'), [shown, setShown] = useState<PlaceHit | null>(null);
  const seq = useRef(0), q = passport.city.trim(), picked = passport.place != null;
  // A new text asks the list after a short pause; an answer that comes late (an older text) is thrown away.
  useEffect(() => {
    if (picked || q.length < 1) { setHits([]); setState('idle'); return; }
    const n = ++seq.current;
    setState('loading');
    const t = setTimeout(() => { search(q).then((r) => { if (n === seq.current) { setHits(r); setAt(0); setState('idle'); } }, () => { if (n === seq.current) { setHits([]); setState('error'); } }); }, 150);
    return () => clearTimeout(t);
  }, [q, picked]); // eslint-disable-line react-hooks/exhaustive-deps
  // A place that was picked earlier (a saved passport, the guess from the address) is looked up by its name, so its district and spot are known.
  useEffect(() => {
    if (!picked || shown?.id === passport.place || !q) return;
    let live = true;
    search(q).then((r) => { const h = r.find((x) => x.id === passport.place); if (live && h) setShown(h); }, () => undefined);
    return () => { live = false; };
  }, [picked, passport.place]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onShown?.(picked ? shown : null); }, [shown, picked]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (h: PlaceHit) => { setShown(h); setOpen(false); setHits([]); onChange({ ...passport, city: h.name, place: h.id }); };
  const type = (v: string) => { setShown(null); setOpen(true); onChange({ ...passport, city: v, place: null }); };
  const clear = () => { setShown(null); setHits([]); onChange({ ...passport, city: '', place: null }); };
  const list = open && !picked && q.length > 0;
  return (
    <div className="relative grid gap-1 text-sm font-bold">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} className="field w-full !pr-11" role="combobox" aria-expanded={list} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={list && hits[at] ? `${id}-${hits[at].id}` : undefined} aria-invalid={!!q && !picked && state !== 'loading' && !hits.length && state !== 'error'}
          value={passport.city} maxLength={40} autoComplete="off" autoCapitalize="words" placeholder="Почни писати назву" onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); setOpen(true); setAt((a) => (a + 1) % hits.length); }
            else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); setAt((a) => (a + hits.length - 1) % hits.length); }
            else if (e.key === 'Enter' && list && hits[at]) { e.preventDefault(); pick(hits[at]); }
            else if (e.key === 'Escape') setOpen(false);
          }} />
        {q && <button type="button" className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center text-lg text-wood/60" aria-label="Стерти місто" onClick={clear}>×</button>}
      </div>
      {list && (
        <ul id={`${id}-list`} role="listbox" aria-label="Місця" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-[var(--edge)] bg-white p-1 shadow-lg">
          {hits.map((h, i) => (
            <li key={h.id} id={`${id}-${h.id}`} role="option" aria-selected={i === at} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 ${i === at ? 'bg-cherry/10' : ''}`} onMouseDown={(e) => { e.preventDefault(); pick(h); }} onMouseEnter={() => setAt(i)}>
              <PolyIcon name={h.kind === 0 ? 'hiking' : 'step-where'} size={22} />
              <span className="min-w-0 flex-1"><b className="block truncate text-base leading-tight">{h.name}</b><span className="block truncate text-xs font-semibold text-wood/65">{where(h)}</span></span>
              <span className="shrink-0 text-[11px] font-semibold text-wood/55">{KIND[h.kind]}</span>
            </li>
          ))}
          {!hits.length && <li className="px-2.5 py-3 text-xs font-semibold text-wood/65" role="status">{state === 'loading' ? 'Шукаємо' : state === 'error' ? 'Список недоступний. Спробуй за мить.' : 'Нічого не знайдено. Перевір початок назви або додай область: «Яцьки, Київ».'}</li>}
        </ul>
      )}
      {picked && (shown ? <p className="text-xs font-semibold text-wood/65" role="status">{where(shown)}</p> : <p className="text-xs font-semibold text-wood/65" role="status">Місто обрано зі списку.</p>)}
      {!picked && !!q && !list && state !== 'loading' && <p className="text-xs font-bold text-cherry" role="alert">Обери місто зі списку або стерти його.</p>}
    </div>
  );
}
