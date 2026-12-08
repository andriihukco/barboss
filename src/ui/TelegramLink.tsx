import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { ApiError } from '../net/api';
import { mailStart, mailUnlink, mailVerify } from '../net/account';
import { TG_WORDS, tgCheck, tgStart, tgWords, type TgCheck, type TgKind, type TgTicket } from '../net/telegram';
import { Otp } from './Otp';

/** A paper plane cut from a few flat facets, like the rest of the bar. */
export const PlaneIcon = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden><path d="M3 11.2 21 4l-3.4 16.2-5.2-3.9-2.7 2.9.2-4.6z" fill="currentColor" /><path d="M9.9 14.6 17.4 7.6" fill="none" stroke="#faf8f5" strokeWidth="1.6" strokeLinejoin="round" opacity=".7" /></svg>
);
const Check = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Dots = () => <svg viewBox="0 0 24 24" className="h-4 w-4 motion-safe:animate-pulse" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg>;
export const MailIcon = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M3.5 6.5h17v11h-17zM3.5 6.5l8.5 6.5 8.5-6.5" /></svg>;

type Done = Extract<TgCheck, { state: 'done' }>;
/**
 * The t.me link for this page, made in advance so the button is a real link: tapping it opens the Telegram app at once, with no pop-up to block.
 * After the tap the page asks the server every two seconds (and as soon as the player comes back) until Telegram has answered.
 */
export function useTelegram(kind: TgKind, enabled: boolean, onDone: (r: Done) => void) {
  const [ticket, setTicket] = useState<TgTicket | null>(null), [waiting, setWaiting] = useState(false), [error, setError] = useState('');
  const done = useRef(onDone); done.current = onDone;
  const fresh = useCallback(() => { setTicket(null); if (enabled) tgStart(kind).then(setTicket, (e) => setError(tgWords(e))); }, [kind, enabled]);
  useEffect(() => { fresh(); }, [fresh]);
  // A code lasts ten minutes: an idle page swaps it for a new one before then.
  useEffect(() => { if (!ticket || waiting) return; const t = setTimeout(fresh, 9 * 60_000); return () => clearTimeout(t); }, [ticket, waiting, fresh]);
  useEffect(() => {
    if (!waiting || !ticket) return;
    let over = false, busy = false, timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (over || busy) return;
      busy = true; clearTimeout(timer);
      try {
        const r = await tgCheck(ticket);
        if (over) return;
        if (r.state === 'wait') { timer = setTimeout(() => void tick(), 2000); return; }
        over = true; setWaiting(false);
        if (r.state === 'done') done.current(r); else setError(TG_WORDS[r.state === 'error' ? r.error : 'expired'] ?? TG_WORDS.telegram_failed);
        fresh();
      } catch { if (!over) timer = setTimeout(() => void tick(), 4000); } finally { busy = false; }
    };
    const back = () => { if (document.visibilityState === 'visible') void tick(); };
    timer = setTimeout(() => void tick(), 1500);
    document.addEventListener('visibilitychange', back); addEventListener('focus', back);
    return () => { over = true; clearTimeout(timer); document.removeEventListener('visibilitychange', back); removeEventListener('focus', back); };
  }, [waiting, ticket, fresh]);
  return {
    href: ticket?.url ?? null, waiting, error,
    open: () => { setError(''); setWaiting(true); },
    cancel: () => { setWaiting(false); fresh(); },
  };
}

/** The same Telegram button everywhere. It is a link to t.me, so phones open the app; `onOpen` starts waiting for the answer. */
export function TelegramButton({ children, href, busy = false, disabled = false, onOpen, className = '', label }: { children: string; href: string | null; busy?: boolean; disabled?: boolean; onOpen: () => void; className?: string; label?: string }) {
  const off = disabled || !href;
  const click = (e: MouseEvent) => { if (off) e.preventDefault(); else onOpen(); };
  return (
    <a role="button" href={off ? undefined : href} target="_blank" rel="noopener noreferrer" aria-label={label} aria-disabled={off || undefined} aria-busy={busy || !href || undefined} onClick={click}
      className={`btn btn-ghost !min-h-12 !inline-flex items-center justify-center gap-2 leading-none no-underline ${off ? 'pointer-events-none opacity-60' : ''} ${className}`}>
      <span className="inline-flex text-[#2a8fc9]"><PlaneIcon /></span>{children}
    </a>
  );
}

type Phase = 'off' | 'idle' | 'waiting' | 'linked';
const PILL: Record<Exclude<Phase, 'off'>, { text: string; cls: string; icon: ReactNode }> = {
  linked: { text: 'Підключено', cls: 'bg-[#2d7a46]/15 text-[#2d7a46]', icon: <Check /> },
  waiting: { text: 'Чекаємо', cls: 'bg-gold/25 text-wood', icon: <Dots /> },
  idle: { text: 'Не підключено', cls: 'bg-wood/10 text-wood/70', icon: null },
};

/** One way back to the hero: a name, where it stands (in words, not only colour), and what to do about it. */
export function LinkRow({ icon, title, value, phase, children }: { icon: ReactNode; title: string; value?: string | null; phase: Phase; children: ReactNode }) {
  const pill = phase === 'off' ? null : PILL[phase];
  return (
    <div className="grid gap-2.5 rounded-2xl border border-[var(--edge)] bg-white/60 p-3">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-wood text-gold">{icon}</span>
        <div className="min-w-0 flex-1"><b className="block leading-tight">{title}</b>{value && <span className="block truncate text-sm font-semibold text-wood/75">{value}</span>}</div>
        {pill && <span role="status" className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-extrabold ${pill.cls}`}>{pill.icon}{pill.text}</span>}
      </div>
      {children}
    </div>
  );
}

/** A square switch, the same on every screen. */
export function Switch({ on, label, onChange, disabled = false }: { on: boolean; label: string; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-cream-2/70 px-3 py-2 text-left text-sm font-bold disabled:opacity-50">
      <span>{label}</span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-md border-2 transition-colors ${on ? 'border-cherry bg-cherry' : 'border-wood/25 bg-white'}`}><span className={`absolute top-0.5 size-5 rounded-[5px] shadow transition-all ${on ? 'left-[22px] bg-white' : 'left-0.5 bg-wood/40'}`} /></span>
    </button>
  );
}

const hint = 'text-xs font-semibold text-wood/65';
const unlinkBtn = 'chip !min-h-11 justify-self-start';

/** The Telegram row as it looks in each state, without the network: the stories show it, and `TelegramLink` drives it. */
export function TelegramRow({ phase, username = null, href = null, share = false, lock = '', busy = false, error = '', onOpen, onCancel, onUnlink, onShare }: {
  phase: Phase; username?: string | null; href?: string | null; share?: boolean; /** Why unlinking is not allowed now, or ''. */ lock?: string; busy?: boolean; error?: string;
  onOpen: () => void; onCancel: () => void; onUnlink: () => void; onShare: (on: boolean) => void;
}) {
  return (
    <LinkRow icon={<PlaneIcon />} title="Telegram" phase={phase} value={phase === 'linked' ? (username ? `@${username}` : 'Акаунт без імені користувача') : null}>
      {phase === 'linked' && <>
        {username && <Switch on={share} label="Показувати в моєму профілі" onChange={onShare} disabled={busy} />}
        <button type="button" className={unlinkBtn} disabled={busy || !!lock} aria-busy={busy || undefined} onClick={onUnlink}>{busy ? 'Відв’язую…' : 'Відв’язати'}</button>
        {lock && <p className={hint}>{lock}</p>}
      </>}
      {phase === 'idle' && <>
        <TelegramButton href={href} busy={busy} disabled={busy} onOpen={onOpen}>Підключити Telegram</TelegramButton>
        <p className={hint}>Відкриється Telegram. Натисни там «Start», і героя можна буде повернути з будь-якого пристрою.</p>
      </>}
      {phase === 'waiting' && <>
        <p className="text-sm font-semibold text-wood/80">Натисни «Start» у чаті з ботом і повертайся сюди.</p>
        <div className="grid grid-cols-2 gap-2">
          <TelegramButton href={href} onOpen={onOpen}>Відкрити ще раз</TelegramButton>
          <button type="button" className="btn btn-ghost !min-h-12" onClick={onCancel}>Скасувати</button>
        </div>
      </>}
      {phase === 'off' && <p className="text-sm font-semibold text-wood/65">Прив’язка буде доступна, щойно бар підключить свого бота.</p>}
      {error && <p role="alert" className="text-xs font-bold text-cherry">{error}</p>}
    </LinkRow>
  );
}

/** Telegram, linked through the login bot: Підключити → Чекаємо → Підключено → Відв’язати. `onLinked` gets the hero's profile as the server saved it. */
export function TelegramLink({ enabled, linked, username, share, busy = false, error = '', lock = '', onLinked, onUnlink, onShare }: { enabled: boolean; /** The hero has a Telegram account (tg_id), with or without a username. */ linked: boolean; username: string | null; share: boolean; busy?: boolean; error?: string; lock?: string; onLinked: (profile: object) => void; onUnlink: () => void; onShare: (on: boolean) => void }) {
  const tg = useTelegram('link', enabled && !linked, (r) => r.profile && onLinked(r.profile));
  const phase: Phase = linked ? 'linked' : !enabled ? 'off' : tg.waiting ? 'waiting' : 'idle';
  return <TelegramRow phase={phase} username={username} href={tg.href} share={share} lock={lock} busy={busy} error={error || tg.error} onOpen={tg.open} onCancel={tg.cancel} onUnlink={onUnlink} onShare={onShare} />;
}

const MAIL_WORDS: Record<string, string> = {
  bad_email: 'Перевір адресу пошти.', bad_code: 'Код не підходить або застарів. Запроси новий.', too_fast: 'Забагато спроб. Зачекай хвилину.',
  mail_failed: 'Не вдалося надіслати лист. Спробуй пізніше.', offline: 'Немає зв’язку з сервером.', no_auth: 'Спочатку зайди в бар.', last_link: 'Спершу прив’яжи Telegram: героя має бути чим повернути.',
};
type MailStep = 'idle' | 'mail' | 'code' | 'replace';

/**
 * E-mail, linked with a 6-digit code: Підключити → address → code → Підключено → Відв’язати, all inside the row.
 * `onChange` is told the saved address (null once taken off). `start` opens the row at a given step (stories).
 */
export function EmailLink({ email, lock = '', onChange, say, start = 'idle', address: first = '' }: { email: string | null; lock?: string; onChange: (email: string | null) => void; say?: (t: string) => void; start?: MailStep; address?: string }) {
  const [step, setStep] = useState<MailStep>(start), [address, setAddress] = useState(first), [code, setCode] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const run = async (job: () => Promise<void>) => { setBusy(true); setErr(''); try { await job(); } catch (e) { setErr(MAIL_WORDS[e instanceof ApiError ? e.code : 'offline'] ?? MAIL_WORDS.offline); } finally { setBusy(false); } };
  const clean = address.trim().toLowerCase();
  const send = (e?: FormEvent) => { e?.preventDefault(); void run(async () => { await mailStart(clean); setStep('code'); setCode(''); }); };
  const verify = (replace: boolean) => run(async () => {
    const r = await mailVerify(clean, code, replace);
    if ('conflict' in r) { setStep('replace'); return; }
    if (r.switched) { say?.('Героя відновлено'); setTimeout(() => location.reload(), 600); return; }
    setStep('idle'); onChange(clean); say?.('Пошту підключено');
  });
  const unlink = () => run(async () => { await mailUnlink(); setStep('idle'); onChange(null); say?.('Пошту відв’язано'); });
  const phase: Phase = email ? 'linked' : step === 'idle' ? 'idle' : 'waiting';
  return (
    <LinkRow icon={<MailIcon />} title="Пошта" phase={phase} value={email ?? (step === 'code' || step === 'replace' ? clean : null)}>
      {email && <>
        <button type="button" className={unlinkBtn} disabled={busy || !!lock} aria-busy={busy || undefined} onClick={() => void unlink()}>{busy ? 'Відв’язую…' : 'Відв’язати'}</button>
        {lock && <p className={hint}>{lock}</p>}
      </>}
      {!email && step === 'idle' && <>
        <button type="button" className="btn btn-ghost !min-h-12 gap-2" onClick={() => { setErr(''); setStep('mail'); }}><MailIcon />Підключити пошту</button>
        <p className={hint}>Надішлемо 6-значний код. Через пошту героя можна повернути з будь-якого пристрою.</p>
      </>}
      {!email && step === 'mail' && (
        <form className="grid gap-2" onSubmit={send}>
          <input type="email" autoComplete="email" inputMode="email" required autoFocus value={address} onChange={(e) => setAddress(e.target.value)} placeholder="name@example.com" aria-label="Пошта" className="w-full rounded-xl border border-wood/20 bg-cream-2 px-3 py-2.5 text-base outline-none focus-visible:border-cherry" />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-primary !min-h-12" disabled={busy || !clean.includes('@')} aria-busy={busy || undefined}>{busy ? 'Надсилаю…' : 'Надіслати код'}</button>
            <button type="button" className="btn btn-ghost !min-h-12" disabled={busy} onClick={() => setStep('idle')}>Скасувати</button>
          </div>
        </form>
      )}
      {!email && step === 'code' && (
        <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void verify(false); }}>
          <p className="text-sm font-semibold text-wood/80">Введи код з листа. Він діє 10 хвилин.</p>
          <Otp value={code} onChange={setCode} disabled={busy} invalid={!!err} autoFocus />
          <button className="btn btn-primary !min-h-12" disabled={busy || code.replace(/\s/g, '').length !== 6} aria-busy={busy || undefined}>{busy ? 'Перевіряю…' : 'Підтвердити'}</button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost !min-h-11" disabled={busy} onClick={() => send()}>Надіслати ще раз</button>
            <button type="button" className="btn btn-ghost !min-h-11" disabled={busy} onClick={() => setStep('mail')}>Змінити адресу</button>
          </div>
        </form>
      )}
      {!email && step === 'replace' && <>
        <p className="text-sm text-wood/80">До цієї пошти вже прив’язаний інший герой. Якщо продовжиш, у цьому браузері буде той, збережений.</p>
        <p className="text-sm font-bold text-cherry">Нинішній герой і його гроші тут зникнуть.</p>
        <button type="button" className="btn btn-primary !min-h-12" disabled={busy} onClick={() => void verify(true)}>{busy ? 'Відновлюю…' : 'Так, відновити збереженого'}</button>
        <button type="button" className="btn btn-ghost !min-h-12" disabled={busy} onClick={() => setStep('mail')}>Скасувати</button>
      </>}
      {err && <p role="alert" className="text-xs font-bold text-cherry">{err}</p>}
    </LinkRow>
  );
}
