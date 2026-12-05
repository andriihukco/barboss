import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../net/api';
import { logout, mailStart, mailState, mailVerify } from '../net/account';
import { Modal } from './Modals';

const WORDS: Record<string, string> = {
  bad_email: 'Перевір адресу пошти.', bad_code: 'Код не підходить або застарів. Запроси новий.', too_fast: 'Забагато спроб. Зачекай хвилину.',
  mail_failed: 'Не вдалося надіслати лист. Спробуй пізніше.', offline: 'Немає зв’язку з сервером.', no_auth: 'Спочатку зайди в бар.', save_first: 'Спочатку збережи героя на пошту.',
};

/** Keep the hero: link an e-mail with a one-time code, and get the same hero back on any device. */
export function Account({ onClose, say }: { onClose: () => void; say: (t: string) => void }) {
  return <Modal screen title="Зберегти героя" onClose={onClose}><MailLink say={say} onDone={onClose} doneLabel="Готово" leave /></Modal>;
}

/** The form itself, so the first-visit steps can use it too. `leave` adds the sign-out button once an address is saved. */
export function MailLink({ say, onDone, doneLabel, leave = false, onSaved }: { say: (t: string) => void; onDone?: () => void; doneLabel?: string; leave?: boolean; onSaved?: (email: string) => void }) {
  const [saved, setSaved] = useState<string | null | undefined>(undefined), [email, setEmail] = useState(''), [code, setCode] = useState('');
  const [step, setStep] = useState<'mail' | 'code' | 'replace'>('mail'), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { void mailState().then((s) => setSaved(s.email), () => { setSaved(null); setErr(WORDS.offline); }); }, []);
  const run = async (job: () => Promise<void>) => { setBusy(true); setErr(''); try { await job(); } catch (e) { setErr(WORDS[e instanceof ApiError ? e.code : 'offline'] ?? WORDS.offline); } finally { setBusy(false); } };
  const send = (e?: FormEvent) => { e?.preventDefault(); void run(async () => { await mailStart(email.trim()); setStep('code'); setCode(''); }); };
  const check = (replace: boolean) => run(async () => {
    const r = await mailVerify(email.trim(), code, replace);
    if ('conflict' in r) return setStep('replace');
    if (r.switched) { say('Героя відновлено'); setTimeout(() => location.reload(), 600); return; }
    setSaved(email.trim().toLowerCase()); onSaved?.(email.trim().toLowerCase()); say('Героя збережено');
  });
  const out = (force: boolean) => run(async () => { await logout(force); location.reload(); });
  return (
    <>
      {saved === undefined && !err && <p className="text-sm text-wood/70">Завантажую…</p>}
      {saved && <>
        <p className="text-sm text-wood/80" role="status">Героя збережено на пошту <b>{saved}</b>. Щоб зайти з іншого пристрою, натисни тут «Зберегти героя» і введи цю саму адресу.</p>
        {onDone && <button className="btn btn-primary mt-3 w-full" onClick={onDone}>{doneLabel ?? 'Готово'}</button>}
        {leave && <button className="btn btn-ghost mt-2 w-full" disabled={busy} onClick={() => void out(false)}>{busy ? 'Виходжу…' : 'Вийти з акаунта'}</button>}
      </>}
      {saved === null && step === 'mail' && (
        <form onSubmit={send}>
          <p className="text-sm text-wood/80">Прив’яжи пошту, і гроші, одяг та рейтинг не пропадуть, навіть якщо зміниш телефон чи очистиш браузер. Ми надішлемо 6-значний код.</p>
          <input type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" aria-label="Пошта" className="mt-3 w-full rounded-xl border border-wood/20 bg-cream-2 px-3 py-2 text-base outline-none" />
          <button className="btn btn-primary mt-3 w-full" disabled={busy || !email.includes('@')}>{busy ? 'Надсилаю…' : 'Надіслати код'}</button>
        </form>
      )}
      {saved === null && step === 'code' && (
        <form onSubmit={(e) => { e.preventDefault(); void check(false); }}>
          <p className="text-sm text-wood/80">Код надіслано на <b>{email}</b>. Він діє 10 хвилин.</p>
          <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} placeholder="000000" aria-label="Код з листа" className="field mt-3 w-full px-3 py-3 text-center text-3xl tracking-[0.4em] outline-none" />
          <button className="btn btn-primary mt-3 w-full" disabled={busy || code.replace(/\s/g, '').length !== 6}>{busy ? 'Перевіряю…' : 'Підтвердити'}</button>
          <button type="button" className="btn btn-ghost mt-2 w-full" disabled={busy} onClick={() => send()}>Надіслати ще раз</button>
        </form>
      )}
      {saved === null && step === 'replace' && <>
        <p className="text-sm text-wood/80">До цієї пошти вже прив’язаний інший герой. Якщо продовжиш, у цьому браузері замість нинішнього героя буде той, збережений.</p>
        <p className="mt-2 text-sm font-bold text-cherry">Нинішній герой і його гроші тут зникнуть.</p>
        <button className="btn btn-primary mt-3 w-full" disabled={busy} onClick={() => void check(true)}>{busy ? 'Відновлюю…' : 'Так, відновити збереженого'}</button>
        <button className="btn btn-ghost mt-2 w-full" disabled={busy} onClick={() => setStep('mail')}>Скасувати</button>
      </>}
      {err && <p className="mt-3 text-sm text-cherry" role="alert">{err}</p>}
    </>
  );
}
