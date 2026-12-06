import { useState, type FormEvent } from 'react';
import { ApiError } from '../net/api';
import { signinStart, signinVerify } from '../net/account';
import { Modal } from './Modals';
import { Otp } from './Otp';

const WORDS: Record<string, string> = { bad_email: 'Перевір адресу пошти.', bad_code: 'Код не підходить або застарів. Запроси новий.', too_fast: 'Забагато спроб. Зачекай хвилину.', mail_failed: 'Не вдалося надіслати лист. Спробуй пізніше.', offline: 'Немає зв’язку з сервером.' };

/** Open a saved hero with the e-mail it was saved under. `lose` warns that the hero made on this device without an address will be left behind. */
export function SignIn({ onClose, lose = false }: { onClose: () => void; lose?: boolean }) {
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [step, setStep] = useState<'mail' | 'code'>('mail'), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const run = async (job: () => Promise<void>) => { setBusy(true); setErr(''); try { await job(); } catch (e) { setErr(WORDS[e instanceof ApiError ? e.code : 'offline'] ?? WORDS.offline); } finally { setBusy(false); } };
  const send = (e?: FormEvent) => { e?.preventDefault(); void run(async () => { await signinStart(email.trim()); setStep('code'); setCode(''); }); };
  const check = (e: FormEvent) => { e.preventDefault(); void run(async () => { await signinVerify(email.trim(), code); location.reload(); }); };
  return (
    <Modal title="Увійти поштою" onClose={onClose}>
      {step === 'mail' ? (
        <form onSubmit={send}>
          <p className="text-sm text-wood/80">Введи пошту, до якої прив’язаний твій герой. Ми надішлемо 6-значний код.</p>
          {lose && <p className="mt-2 text-sm font-bold text-cherry">Герой, створений на цьому пристрої без пошти, тут не збережеться.</p>}
          <input type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" aria-label="Пошта" className="field mt-3 w-full" />
          <button className="btn btn-primary mt-3 w-full" disabled={busy || !email.includes('@')}>{busy ? 'Надсилаю…' : 'Надіслати код'}</button>
        </form>
      ) : (
        <form onSubmit={check}>
          <p className="text-sm text-wood/80">Якщо до <b>{email}</b> прив’язаний герой, ми надіслали код. Він діє 10 хвилин.</p>
          <Otp value={code} onChange={setCode} disabled={busy} invalid={!!err} autoFocus />
          <button className="btn btn-primary mt-3 w-full" disabled={busy || code.replace(/\s/g, '').length !== 6}>{busy ? 'Перевіряю…' : 'Увійти'}</button>
          <button type="button" className="btn btn-ghost mt-2 w-full" disabled={busy} onClick={() => send()}>Надіслати ще раз</button>
        </form>
      )}
      {err && <p className="mt-3 text-sm text-cherry" role="alert">{err}</p>}
    </Modal>
  );
}
