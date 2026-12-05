import type { ReactNode } from 'react';
import { MEDICINE } from '../game/content';
import type { Profile, Stock } from '../net/store';
import { Modal } from './Modals';

/** Small flat illustrations of what the pockets can hold. */
const Art: Record<string, ReactNode> = {
  cigarettes: <><rect x="14" y="14" width="36" height="40" rx="3" fill="#f4efe6" stroke="#4a3426" strokeWidth="2" /><rect x="14" y="14" width="36" height="14" rx="3" fill="#b3123d" /><rect x="22" y="34" width="20" height="10" rx="2" fill="#e9c98a" /><path d="M20 10v6M26 8v8M32 9v7M38 8v8M44 10v6" stroke="#f7f1e3" strokeWidth="3" strokeLinecap="round" /><path d="M20 10v2M26 8v2M32 9v2M38 8v2M44 10v2" stroke="#e9a35a" strokeWidth="3" strokeLinecap="round" /></>,
  snack: <><path d="M10 40c0-12 10-22 22-22s22 10 22 22v6H10z" fill="#d9a35c" stroke="#4a3426" strokeWidth="2" /><path d="M16 40c0-8 7-16 16-16s16 8 16 16z" fill="#f1cd8e" /><circle cx="26" cy="34" r="2" fill="#7a9a3a" /><circle cx="36" cy="30" r="2" fill="#7a9a3a" /><circle cx="42" cy="37" r="2" fill="#7a9a3a" /></>,
  coffee: <><path d="M12 24h34v16a14 14 0 0 1-14 14h-6A14 14 0 0 1 12 40z" fill="#fff8ee" stroke="#4a3426" strokeWidth="2" /><path d="M46 28h4a6 6 0 0 1 0 12h-5" fill="none" stroke="#4a3426" strokeWidth="2.5" /><path d="M14 27h30v6H14z" fill="#6b3f26" /><path d="M24 8c-3 4 3 5 0 10M33 8c-3 4 3 5 0 10" stroke="#9a8878" strokeWidth="2.5" strokeLinecap="round" fill="none" /></>,
  pet_food: <><path d="M14 14h36l4 8v30a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22z" fill="#e8903a" stroke="#4a3426" strokeWidth="2" /><ellipse cx="32" cy="40" rx="7" ry="6" fill="#fff7e0" />{[[-10, -6], [-4, -10], [4, -10], [10, -6]].map(([x, y]) => <ellipse key={x} cx={32 + x} cy={40 + y} rx="2.6" ry="3" fill="#fff7e0" />)}</>,
  charcoal: <><rect x="8" y="16" width="48" height="34" rx="4" fill="#2b2b2e" /><g fill="#4c4c52">{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={16 + i * 8} cy={27} r="3" />)}{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={16 + i * 8} cy={39} r="3" />)}</g><rect x="8" y="10" width="48" height="8" rx="2" fill="#e9c98a" /></>,
  sorbent: <><path d="M16 14h32l4 8v28a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V22z" fill="#f4efe6" stroke="#4a3426" strokeWidth="2" /><rect x="12" y="26" width="40" height="14" fill="#3f8f4f" /><path d="M22 33h20" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>,
  salts: <><rect x="22" y="6" width="20" height="10" rx="3" fill="#b3123d" /><path d="M24 16h16l4 8v26a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V24z" fill="#cfe9f4" stroke="#4a3426" strokeWidth="2" /><path d="M20 36h24v14a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="#6bb6d8" /></>,
  'vitamin-c': <><rect x="20" y="8" width="24" height="10" rx="3" fill="#e08a1a" /><rect x="18" y="18" width="28" height="38" rx="5" fill="#ffb938" stroke="#4a3426" strokeWidth="2" /><circle cx="32" cy="36" r="9" fill="#fff3c4" /><text x="32" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#e08a1a">C</text></>,
};
const Pic = ({ id, gray }: { id: string; gray?: boolean }) => <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden="true" style={gray ? { filter: 'grayscale(1)', opacity: 0.35 } : undefined}>{Art[id]}</svg>;

const CARRIED: { id: Stock; name: string; note: string; use: string }[] = [
  { id: 'cigarettes', name: 'Цигарки', note: 'Шкодять легеням. Курити можна надворі.', use: 'Закурити' },
  { id: 'snack', name: 'Грінки', note: 'Трохи сил і настрою.', use: 'З’їсти' },
  { id: 'coffee', name: 'Кава', note: 'Бадьорить.', use: 'Випити' },
  { id: 'pet_food', name: 'Корм', note: 'Для кота в парку і вашого друга: натисніть на тварину.', use: '' },
];

/** The whole pocket at a glance: what the player carries is in colour, everything they could still buy is grey. */
export function Inventory({ profile, busy, onUse, onSmoke, onClose }: { profile: Profile; busy: boolean; onUse: (s: Stock) => void; onSmoke: () => void; onClose: () => void }) {
  return (
    <Modal title="Інвентар" onClose={onClose}>
      <p className="mb-3 font-bold">У гаманці {profile.wallet} ₴</p>
      <h3 className="mb-2 text-xs font-black uppercase tracking-wide opacity-60">У кишенях</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CARRIED.map((r) => {
          const n = profile[r.id], has = n > 0;
          return (
            <div key={r.id} className={`flex flex-col items-center rounded-2xl border p-2 text-center ${has ? 'border-black/20 bg-white/60' : 'border-black/10 bg-black/5'}`} aria-label={`${r.name}: ${n}`}>
              <div className="relative"><Pic id={r.id} gray={!has} /><span className={`absolute -right-2 -top-1 rounded-full px-1.5 text-xs font-black ${has ? 'bg-cherry text-white' : 'bg-black/20 text-white'}`}>{n}</span></div>
              <div className={`mt-1 font-black ${has ? '' : 'opacity-50'}`}>{r.name}</div>
              <div className={`min-h-8 text-[11px] leading-tight ${has ? 'opacity-70' : 'opacity-40'}`}>{has ? r.note : r.id === 'pet_food' ? 'Немає. Є в зоомагазині біля парку' : 'Немає. Є в автоматі надворі'}</div>
              {r.use && <button className="btn btn-primary mt-1 w-full !min-h-9 !text-sm" disabled={busy || !has} onClick={() => (r.id === 'cigarettes' ? onSmoke() : onUse(r.id))}>{r.use}</button>}
            </div>
          );
        })}
      </div>
      <h3 className="mb-2 mt-4 text-xs font-black uppercase tracking-wide opacity-60">Аптека (приймається одразу на місці)</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MEDICINE.map((m) => (
          <div key={m.id} className="flex flex-col items-center rounded-2xl border border-black/10 bg-black/5 p-2 text-center" aria-label={`${m.name}: немає`}>
            <Pic id={m.id} gray />
            <div className="text-xs font-black opacity-50">{m.name}</div>
            <div className="text-[11px] opacity-40">{m.price} ₴</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm">Одяг: {profile.owned.length ? `придбано ${profile.owned.length}` : 'нічого не придбано'}.</p>
    </Modal>
  );
}
