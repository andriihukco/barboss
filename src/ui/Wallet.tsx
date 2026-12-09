import { useEffect, useMemo, useState } from 'react';
import { MEDICINE, SHOP } from '../game/content';
import { rpc } from '../net/api';
import { Modal } from './Modals';

interface Tx { id: number; kind: string; note: string; amount: number; balance: number; created_at: string }
export interface Statement { items: Tx[]; income: number; spent: number; wins: number; losses: number }

const REWARD: Record<string, string> = { puzzle: 'Головоломка', serve_perfect: 'Ідеальне замовлення', serve_ok: 'Замовлення', dishes: 'Миття посуду', piano_ok: 'Гра на роялі', piano_good: 'Гра на роялі', piano_perfect: 'Гра на роялі', ttt_win: 'Хрестики-нулики', four_win: 'Чотири в ряд', pool_win: 'Більярд', hockey_win: 'Аерохокей', duel_win: 'Перемога в дуелі', arcade: 'Аркада', karaoke: 'Караоке' };
const item = (id: string) => SHOP.find((s) => s.id === id)?.name ?? MEDICINE.find((m) => m.id === id)?.name ?? id;
export function title(t: Tx): [string, string] {
  switch (t.kind) {
    case 'opening': return ['Відкриття картки', 'Початковий баланс'];
    case 'buy_item': return [item(t.note), 'Покупка'];
    case 'buy_wear': return ['Одяг', 'Покупка'];
    case 'claim_reward': return [REWARD[t.note] ?? 'Нагорода', 'Заробіток'];
    case 'play_dice': return [t.amount > 0 ? 'Виграш у кості' : 'Програш у кості', 'Азартна гра'];
    case 'top_up': return ['Поповнення', 'Банкомат'];
    default: return ['Операція', ''];
  }
}
const ICON: Record<string, string> = { opening: 'M12 3v18M5 12h14', buy_item: 'M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2', buy_wear: 'M8 4l-5 4 3 3 2-1v10h8V10l2 1 3-3-5-4a4 4 0 0 1-8 0z', claim_reward: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', play_dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 12h.01', top_up: 'M12 4v12M7 11l5 5 5-5M5 20h14' };
const day = (iso: string) => new Date(iso).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long' });
export const time = (iso: string) => new Date(iso).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
export const money = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('uk-UA')} ₴`;

/** The wallet as a bank card, with a statement of everything that went in and out. */
export function Wallet({ wallet, nick, onClose }: { wallet: number; nick: string; onClose: () => void }) {
  const [st, setSt] = useState<Statement | null>(null), [failed, setFailed] = useState(false), [only, setOnly] = useState<'all' | 'in' | 'out'>('all');
  useEffect(() => { void rpc<Statement>('my_transactions').then(setSt, () => setFailed(true)); }, [wallet]);
  const groups = useMemo(() => {
    const out: [string, Tx[]][] = [];
    for (const t of (st?.items ?? []).filter((t) => only === 'all' || (only === 'in' ? t.amount > 0 : t.amount < 0))) { const d = day(t.created_at); if (out.at(-1)?.[0] === d) out.at(-1)![1].push(t); else out.push([d, [t]]); }
    return out;
  }, [st, only]);
  return (
    <Modal title="Гаманець" onClose={onClose} screen>
      <div className="mx-auto w-full max-w-lg">
        <div className="relative overflow-hidden rounded-3xl p-5 text-white shadow-xl" style={{ background: 'linear-gradient(135deg,#7a0c29 0%,#b3123d 45%,#e08a1a 100%)' }} aria-label={`Баланс ${wallet} гривень`}>
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" aria-hidden="true" /><div className="absolute -bottom-16 right-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
          <div className="relative flex items-center justify-between"><b className="text-lg tracking-wide">BarBoss Bank</b><span className="text-xs font-bold opacity-80">Ігрова картка</span></div>
          <div className="relative mt-5 flex items-center gap-3">
            <svg viewBox="0 0 40 30" className="h-8 w-11" aria-hidden="true"><polygon points="5,0 35,0 40,5 40,25 35,30 5,30 0,25 0,5" fill="#f3d27a" /><path d="M0 11h40M0 19h40M14 0v30M26 0v30" stroke="#b8902f" strokeWidth="1.5" fill="none" /></svg>
            <span className="text-sm font-bold opacity-80">•••• •••• •••• {String([...(nick || 'x')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 10000, 7)).padStart(4, '0')}</span>
          </div>
          <div className="relative mt-4 text-sm font-bold opacity-80">Баланс</div>
          <div className="relative text-5xl font-black tabular-nums">{wallet.toLocaleString('uk-UA')} <span className="text-3xl">₴</span></div>
          <div className="relative mt-3 text-sm font-extrabold uppercase tracking-wide opacity-90">{nick || 'Гість'}</div>
        </div>
        {st && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-black/10 bg-white/60 p-2"><div className="text-xs font-bold opacity-60">Надійшло</div><div className="font-black text-[#2f7d3f]">{money(st.income)}</div></div>
            <div className="rounded-2xl border border-black/10 bg-white/60 p-2"><div className="text-xs font-bold opacity-60">Витрачено</div><div className="font-black text-cherry">{money(-st.spent)}</div></div>
            <div className="rounded-2xl border border-black/10 bg-white/60 p-2"><div className="text-xs font-bold opacity-60">Кості, виграно й програно</div><div className="font-black">{st.wins} / {st.losses}</div></div>
          </div>
        )}
        <div className="mt-4 flex gap-2" role="group" aria-label="Фільтр операцій">
          {([['all', 'Усі'], ['in', 'Надходження'], ['out', 'Витрати']] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={only === k} onClick={() => setOnly(k)}>{l}</button>)}
        </div>
        {failed && <p className="mt-4 font-bold text-cherry" role="alert">Не вдалося завантажити виписку.</p>}
        {!st && !failed && <p className="mt-4 opacity-70">Завантажую виписку</p>}
        {st && !groups.length && <p className="mt-4 opacity-70">Тут поки порожньо.</p>}
        {groups.map(([d, list]) => (
          <section key={d} className="mt-4">
            <h3 className="mb-1 text-xs font-black uppercase tracking-wide opacity-60">{d}</h3>
            <ul className="divide-y divide-black/10 rounded-2xl border border-black/10 bg-white/60">
              {list.map((t) => {
                const [name, sub] = title(t);
                return (
                  <li key={t.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${t.amount >= 0 ? 'bg-[#2f7d3f]/15 text-[#2f7d3f]' : 'bg-cherry/10 text-cherry'}`}><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[t.kind] ?? ICON.opening} /></svg></span>
                    <span className="min-w-0 flex-1"><b className="block truncate">{name}</b><small className="opacity-60">{sub} · {time(t.created_at)}</small></span>
                    <span className="text-right"><b className={`block tabular-nums ${t.amount >= 0 ? 'text-[#2f7d3f]' : 'text-cherry'}`}>{money(t.amount)}</b><small className="tabular-nums opacity-50">{t.balance.toLocaleString('uk-UA')} ₴</small></span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
