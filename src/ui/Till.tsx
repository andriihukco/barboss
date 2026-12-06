import { useEffect, useState } from 'react';
import { store, type House } from '../net/store';
import { Modal } from './Modals';

const money = (n: number) => `${n.toLocaleString('uk-UA')} ₴`;

/** The bar's own money: what guests paid, what the staff earned, and how many glasses wait in the scullery. */
export function Till({ onClose, onWash }: { onClose: () => void; onWash: () => void }) {
  const [h, setHouse] = useState<House | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { void store.house().then(setHouse, () => setFailed(true)); }, []);
  const clean = h ? h.glasses - h.dirty : 0;
  return (
    <Modal title="Каса бару" onClose={onClose}>
      {failed && <p className="text-sm text-cherry" role="alert">Не вдалося відкрити касу. Спробуйте ще раз.</p>}
      {!h && !failed && <p className="text-sm text-wood/70">Рахуємо гроші…</p>}
      {h && <>
        <p className="text-4xl font-black tabular-nums">{money(h.till)}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt>Продано</dt><dd className="text-right font-bold tabular-nums">+{money(h.sold)}</dd>
          <dt>Зарплати</dt><dd className="text-right font-bold tabular-nums">−{money(h.wages)}</dd>
          <dt>Помито склянок</dt><dd className="text-right font-bold tabular-nums">{h.washed}</dd>
        </dl>
        <div className="mt-4 flex justify-between text-sm font-bold"><span>Чисті склянки</span><span className="tabular-nums">{clean} з {h.glasses}</span></div>
        <div className="mt-1 h-3 overflow-hidden rounded-full bg-wood/15" role="meter" aria-label="Чисті склянки" aria-valuemin={0} aria-valuemax={h.glasses} aria-valuenow={clean}><div className={`h-full rounded-full ${clean < 7 ? 'bg-cherry' : 'bg-wood'}`} style={{ width: `${(clean / h.glasses) * 100}%` }} /></div>
        <p className="mt-2 text-sm text-wood/80">{clean ? 'Кожен коктейль забирає чисту склянку. Що більше продажів, то вища зарплата.' : 'Чистих склянок немає, тож бар не наливає.'}</p>
        <button className="btn btn-primary mt-4 w-full" disabled={!h.dirty} onClick={onWash}>{h.dirty ? `Помити посуд, ${h.per_glass} ₴ за склянку` : 'Увесь посуд чистий'}</button>
      </>}
    </Modal>
  );
}
