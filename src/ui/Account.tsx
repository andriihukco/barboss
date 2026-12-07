import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../net/api';
import { logout, mailStart, mailState, mailUnlink, mailVerify } from '../net/account';
import { Modal } from './Modals';
import { Otp } from './Otp';
import { TelegramLink } from './TelegramLink';

const WORDS: Record<string, string> = {
  bad_email: 'Перевір адресу пошти.', bad_code: 'Код не підходить або застарів. Запроси новий.', too_fast: 'Забагато спроб. Зачекай хвилину.',
  mail_failed: 'Не вдалося надіслати лист. Спробуй пізніше.', offline: 'Немає зв’язку з сервером.', no_auth: 'Спочатку зайди в бар.', save_first: 'Спочатку збережи героя на пошту.', last_link: 'Спершу прив’яжи Telegram: героя має бути чим повернути.',
};

/** Telegram in the account window: the same links as on the sign-up, plus whether the hero was created (then one link must stay). */
export interface AccountTelegram { bot: { bot: string; id: string } | null; username: string | null; share: boolean; busy?: boolean; error?: string; onAuth: (user: object) => void; onUnlink: () => void; onShare: (on: boolean) => void }

/** Ways back to the hero: Telegram and e-mail, each linked or taken off here. A created hero keeps at least one of them. */
export function Account({ onClose, say, telegram, created = false }: { onClose: () => void; say: (t: string) => void; telegram?: AccountTelegram; /** The hero has a nickname: the last link cannot be taken off. */ created?: boolean }) {
  const [mail, setMail] = useState<string | null | undefined>(undefined);
  const tgLock = created && telegram?.username && mail === null ? 'Це єдиний спосіб повернути героя. Щоб відв’язати Telegram, спершу прив’яжи пошту.' : '';
  return (
    <Modal screen title="Вхід і збереження" onClose={onClose}>
      <div className="grid gap-3">
        {telegram && <TelegramLink {...telegram} lock={tgLock} />}
        <section aria-label="Пошта" className="grid gap-1 rounded-2xl border border-[var(--edge)] bg-white/60 p-3">
          <b className="leading-tight">Пошта</b>
          <MailLink say={say} onDone={onClose} doneLabel="Готово" leave onState={setMail} lockUnlink={created && !telegram?.username} />
        </section>
      </div>
    </Modal>
  );
}

/** The form itself, so the first-visit steps can use it too. `leave` adds the sign-out button once an address is saved. */
export function MailLink({ say, onDone, doneLabel, leave = false, onSaved, onState, lockUnlink = false }: { say: (t: string) => void; onDone?: () => void; doneLabel?: string; leave?: boolean; onSaved?: (email: string) => void; /** Told the address whenever it is known or changes (null: none). */ onState?: (email: string | null) => void; /** The address is the only way back to a created hero: it cannot be taken off. */ lockUnlink?: boolean }) {
  const [saved, setSaved] = useState<string | null | undefined>(undefined), [email, setEmail] = useState(''), [code, setCode] = useState('');
  const [step, setStep] = useState<'mail' | 'code' | 'replace'>('mail'), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { void mailState().then((s) => setSaved(s.email), () => { setSaved(null); setErr(WORDS.offline); }); }, []);
  useEffect(() => { if (saved !== undefined) onState?.(saved); }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const unlink = () => run(async () => { await mailUnlink(); setSaved(null); setStep('mail'); say('Пошту відв’язано'); });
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
        <p className="text-sm text-wood/80" role="status">Героя збережено на пошту <b>{saved}</b>. Щоб зайти з іншого пристрою, обери «Пошта» на першому екрані й введи цю саму адресу.</p>
        <button type="button" className="chip mt-2 !min-h-10" disabled={busy || lockUnlink} onClick={() => void unlink()}>Відв’язати пошту</button>
        {lockUnlink && <p className="mt-1 text-xs font-semibold text-wood/65">Це єдиний спосіб повернути героя. Щоб відв’язати пошту, спершу прив’яжи Telegram.</p>}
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
          <Otp value={code} onChange={setCode} disabled={busy} invalid={!!err} autoFocus />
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
