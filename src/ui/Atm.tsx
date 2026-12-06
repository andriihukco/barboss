import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { TOP_UPS } from '../game/content';
import { rpc } from '../net/api';
import { GameScreen } from './GameScreen';
import { money, title, time, type Statement } from './Wallet';
import './atm.css';

export type Page = 'card' | 'reading' | 'home' | 'amount' | 'how' | 'working' | 'done' | 'failed' | 'list';
interface Option { text: string; run: () => void; off?: boolean }
const uah = (n: number) => `${n.toLocaleString('uk-UA')} ₴`;

/**
 * The cash machine on the street, as large as the screen: card slot, keys beside the display, number pad, receipt.
 * It never asks for card or wallet details: those belong on the payment service's own page.
 */
export function Atm({ wallet, nick, test, onPay, onClose, start = 'card' }: { wallet: number; nick: string; test: boolean; onPay: (amount: number) => Promise<boolean>; onClose: () => void; start?: Page }) {
  const [page, setPage] = useState<Page>(start), [amount, setAmount] = useState(TOP_UPS[0]), [st, setSt] = useState<Statement | null>(null), [lost, setLost] = useState(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (page !== 'reading') return; const t = setTimeout(() => setPage('home'), 900); return () => clearTimeout(t); }, [page]);
  useEffect(() => { if (page !== 'list') return; setLost(false); void rpc<Statement>('my_transactions').then((s) => alive.current && setSt(s), () => alive.current && setLost(true)); }, [page]);
  const pay = async () => { setPage('working'); const ok = await onPay(amount); if (alive.current) setPage(ok ? 'done' : 'failed'); };
  const home: Option = { text: 'Головне меню', run: () => setPage('home') }, eject: Option = { text: 'Забрати картку', run: onClose };
  const options: Option[] = {
    card: [{ text: 'Вставити картку', run: () => setPage('reading') }], reading: [], working: [],
    home: [{ text: 'Поповнити гаманець', run: () => setPage('amount') }, { text: 'Виписка', run: () => setPage('list') }, eject],
    amount: [...TOP_UPS.map((n): Option => ({ text: uah(n), run: () => { setAmount(n); setPage('how'); }, off: !test })), home],
    how: [{ text: 'Картка', run: () => void pay() }, { text: 'Криптовалюта', run: () => void pay() }, { text: 'Інша сума', run: () => setPage('amount') }, home],
    done: [{ text: 'Ще одна операція', run: () => setPage('home') }, eject], failed: [{ text: 'Спробувати ще раз', run: () => setPage('how') }, home], list: [home, eject],
  }[page];
  const back = () => { if (page === 'card' || page === 'home') onClose(); else if (page !== 'working' && page !== 'reading') setPage(page === 'how' ? 'amount' : 'home'); };
  const press = useCallback((o?: Option) => { if (o && !o.off) o.run(); }, []);
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => { if (/^[1-9]$/.test(e.key)) press(options[Number(e.key) - 1]); else if (e.key === 'Backspace') { e.preventDefault(); back(); } };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  const say: Record<Page, ReactNode> = {
    card: <><h2>Банкомат</h2><p>Вставте картку, щоб почати</p></>,
    reading: <><h2>Зчитуємо картку…</h2><p>Не виймайте її</p></>,
    home: <><h2>Гаманець: {nick || 'гість'}</h2><p>На рахунку</p><strong>{uah(wallet)}</strong></>,
    amount: <><h2>Оберіть суму</h2><p>{test ? 'Тестовий режим: справжні гроші не списуються' : 'Оплату ще не підключено'}</p></>,
    how: <><h2>Поповнення на {uah(amount)}</h2><p>Чим платите?</p></>,
    working: <><h2>Виконуємо операцію…</h2><p>Зачекайте, будь ласка</p></>,
    done: <><h2>Готово! Заберіть чек</h2><p>Тепер на рахунку</p><strong>{uah(wallet)}</strong></>,
    failed: <div role="alert"><h2>Операцію не виконано</h2><p>Гроші не зараховано</p></div>,
    list: <><h2>Останні операції</h2>{lost ? <p role="alert">Виписка не завантажилася</p> : !st ? <p>Завантажуємо…</p> : !st.items.length ? <p>Операцій ще не було</p>
      : <ul className="atm-list">{st.items.slice(0, 20).map((t) => <li key={t.id}><span>{title(t)[0]}<small>{time(t.created_at)}</small></span><b data-in={t.amount > 0}>{money(t.amount)}</b></li>)}</ul>}</>,
  };
  const inside = page !== 'card';
  return (
    <GameScreen title="ПублічнийБанк" onClose={onClose} top={<h2 className="atm-sign">ПублічнийБанк</h2>}>
      <div className="atm">
        <div className="atm-face">
          <div className="atm-crt" aria-live="polite" aria-busy={page === 'working' || page === 'reading'}>
            <div className="atm-say" key={page}>{say[page]}</div>
            {options.length > 0 && <div className="atm-options">{options.map((o, i) => <button key={o.text} disabled={o.off} onClick={() => press(o)}><i aria-hidden>{i + 1}</i>{o.text}</button>)}</div>}
          </div>
          <div className="atm-panel">
            <button className="atm-slot" data-in={inside} aria-label={inside ? 'Забрати картку' : 'Вставити картку'} onClick={() => (inside ? onClose() : setPage('reading'))}><span className="atm-card" aria-hidden><i />BarBoss</span></button>
            <div className="atm-pad" role="group" aria-label="Клавіатура банкомата">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} aria-label={`Клавіша ${n}`} disabled={!options[n - 1] || options[n - 1].off} onClick={() => press(options[n - 1])}>{n}</button>)}
              <button className="red" aria-label="Скасувати" onClick={onClose}>✕</button><button className="yellow" aria-label="Назад" onClick={back}>←</button><button className="green" aria-label="Підтвердити" disabled={!options.length || options[0].off} onClick={() => { press(options[0]); }}>✓</button>
            </div>
            <div className="atm-out" aria-hidden>{page === 'done' && <div className="atm-receipt"><b>ЧЕК</b><span>Поповнення</span><b>+{uah(amount)}</b><span>Баланс {uah(wallet)}</span></div>}</div>
          </div>
        </div>
      </div>
    </GameScreen>
  );
}
