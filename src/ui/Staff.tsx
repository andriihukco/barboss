import { useCallback, useEffect, useRef, useState } from 'react';
import { Panel } from '../admin/Admin';
import { api } from '../admin/api';
import { Screen } from './Modals';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), DIGITS = '0123456789'.split('');
/** The code is two letters, then two digits. */
export const PIN_OK = /^[A-Z]{2}\d{2}$/;

/** The key pad on the staff door. A wrong code shakes the slots; too many tries lock the door for a while. */
export function StaffDoor({ onClose, onIn }: { onClose: () => void; onIn: () => void }) {
  const [code, setCode] = useState(''), [state, setState] = useState<'idle' | 'check' | 'bad' | 'locked'>('idle');
  const busy = useRef(false), step = code.length < 2 ? 'letters' : 'digits';
  const press = useCallback((c: string) => { if (busy.current) return; setState('idle'); setCode((x) => (x.length < 4 && (x.length < 2 ? /[A-Z]/ : /\d/).test(c) ? x + c : x)); }, []);
  const back = useCallback(() => { if (!busy.current) { setState('idle'); setCode((x) => x.slice(0, -1)); } }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(); else if (e.key === 'Backspace') back(); else if (e.key.length === 1) press(e.key.toUpperCase());
      e.stopPropagation();
    };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, [press, back, onClose]);
  useEffect(() => {
    if (!PIN_OK.test(code)) return;
    busy.current = true; setState('check');
    void api.signInPin(code).then(onIn, (e: Error) => { setState(/15/.test(e.message) ? 'locked' : 'bad'); setCode(''); }).finally(() => { busy.current = false; });
  }, [code, onIn]);
  return (
    <Screen z={40} max={460} bare title="Службовий вхід" onClose={onClose}>
      <section className="panel mx-auto w-full p-5 text-wood">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-wood text-gold"><svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" /></svg></span>
          <p className="text-sm font-bold text-wood/65">2 літери і 2 цифри</p>
        </div>
        <div className={`mb-4 flex justify-center gap-2 ${state === 'bad' ? 'pin-shake' : ''}`} aria-live="polite">
          {[0, 1, 2, 3].map((i) => <span key={i} className={`pin-slot ${i === code.length && state !== 'check' ? 'on' : ''} ${i > 1 ? 'tabular-nums' : ''}`}>{code[i] ?? ''}</span>)}
        </div>
        <p className={`mb-3 h-5 text-center text-sm font-extrabold ${state === 'bad' || state === 'locked' ? 'text-cherry' : 'text-wood/60'}`}>
          {state === 'bad' ? 'Невірний код' : state === 'locked' ? 'Забагато спроб. Зачекайте 15 хвилин' : state === 'check' ? 'Перевіряю…' : step === 'letters' ? 'Літери' : 'Цифри'}
        </p>
        <div className={`grid gap-2 ${step === 'letters' ? 'grid-cols-7' : 'grid-cols-5'}`}>
          {(step === 'letters' ? LETTERS : DIGITS).map((c) => <button key={c} className="btn btn-ghost !min-h-12 !px-0 text-xl" onClick={() => press(c)}>{c}</button>)}
          <button className={`btn btn-primary !min-h-12 !px-0 ${step === 'letters' ? 'col-span-2' : ''}`} aria-label="Стерти" onClick={back}>⌫</button>
        </div>
      </section>
    </Screen>
  );
}

/** The staff room: all the admin tools on one screen, a sheet from the bottom on a phone. */
export function AdminRoom({ onExit }: { onExit: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center md:inset-y-0 md:right-0 md:left-auto md:items-center md:p-4">
      <section role="dialog" aria-label="Штаб" className="panel pointer-events-auto flex h-[78dvh] w-full flex-col overflow-hidden !rounded-b-none md:h-[92dvh] md:w-[620px] md:!rounded-3xl">
        <div className="scroll-y min-h-0 flex-1 select-text"><Panel embedded onOut={() => void api.signOut().finally(onExit)} /></div>
      </section>
    </div>
  );
}
