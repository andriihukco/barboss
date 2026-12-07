import { useState } from 'react';
import { telegramAuth } from '../net/telegram';

/** A paper plane cut from a few flat facets, like the rest of the bar. */
export const PlaneIcon = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden><path d="M3 11.2 21 4l-3.4 16.2-5.2-3.9-2.7 2.9.2-4.6z" fill="currentColor" /><path d="M9.9 14.6 17.4 7.6" fill="none" stroke="#faf8f5" strokeWidth="1.6" strokeLinejoin="round" opacity=".7" /></svg>
);
const Check = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const MailIcon = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M3.5 6.5h17v11h-17zM3.5 6.5l8.5 6.5 8.5-6.5" /></svg>;

/** Opens Telegram's confirmation window and hands the signed answer on. `onError` gets a short sentence. */
export function useTelegram(botId: string | null, onAuth: (user: object) => void, onError: (text: string) => void) {
  const [asking, setAsking] = useState(false);
  const ask = async () => {
    if (!botId || asking) return;
    setAsking(true);
    try { const user = await telegramAuth(botId); if (user) onAuth(user); } catch { onError('Не вдалося відкрити Telegram. Перевір зв’язок і спробуй ще раз.'); } finally { setAsking(false); }
  };
  return { ask, asking };
}

/** The same button everywhere Telegram is asked for: on the first screen and in the sign-up. */
export function TelegramButton({ children, busy = false, onClick, className = '', label }: { children: string; busy?: boolean; onClick: () => void; className?: string; label?: string }) {
  return <button type="button" aria-label={label} className={`btn btn-ghost !min-h-12 !inline-flex items-center justify-center gap-2 leading-none ${className}`} disabled={busy} aria-busy={busy} onClick={onClick}><span className="inline-flex text-[#2a8fc9]"><PlaneIcon /></span>{busy ? 'Чекаємо Telegram' : children}</button>;
}

/** One line of "where I can be found": a name, whether it is connected, and what to do about it. */
function Row({ icon, title, status, children }: { icon: React.ReactNode; title: string; status: string | null; children: React.ReactNode }) {
  return (
    <div className="grid gap-2.5 rounded-2xl border border-[var(--edge)] bg-white/60 p-3">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-wood text-gold">{icon}</span>
        <div className="min-w-0 flex-1"><b className="block leading-tight">{title}</b>{status && <span className="block truncate text-sm font-semibold text-wood/75">{status}</span>}</div>
        {status && <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#2d7a46]/15 px-2 py-1 text-xs font-extrabold text-[#2d7a46]"><Check />Підключено</span>}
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

/**
 * Real linking: Telegram's own confirmation window. The player agrees inside Telegram, the page gets a signed answer, and the server checks the
 * signature before anything is saved. Nothing typed here can claim an account. `bot` is null when the server has no bot set up.
 */
export function TelegramLink({ bot, username, share, busy = false, error = '', lock = '', onAuth, onUnlink, onShare }: { bot: { bot: string; id: string } | null; username: string | null; share: boolean; busy?: boolean; error?: string; /** Why unlinking is not allowed now (the only way back to the hero), or ''. */ lock?: string; onAuth: (user: object) => void; onUnlink: () => void; onShare: (on: boolean) => void }) {
  const [problem, setProblem] = useState(''), tg = useTelegram(bot?.id ?? null, (u) => { setProblem(''); onAuth(u); }, setProblem);
  return (
    <Row icon={<PlaneIcon />} title="Telegram" status={username ? `@${username}` : null}>
      {username ? <>
        <Switch on={share} label="Показувати в моєму профілі" onChange={onShare} />
        <button type="button" className="chip !min-h-10 justify-self-start" disabled={busy || !!lock} onClick={onUnlink}>Відв’язати</button>
        {lock && <p className="text-xs font-semibold text-wood/65">{lock}</p>}
      </> : bot
        ? <><TelegramButton busy={busy || tg.asking} onClick={() => void tg.ask()}>Підключити Telegram</TelegramButton><p className="text-xs font-semibold text-wood/65">Telegram сам підтвердить, що акаунт твій. Пароль нам не передається. Через нього можна повернутися до героя.</p></>
        : <p className="text-sm font-semibold text-wood/65">Прив’язка буде доступна, щойно бар підключить свого бота.</p>}
      {(error || problem) && <p role="alert" className="text-xs font-bold text-cherry">{error || problem}</p>}
    </Row>
  );
}

/** The e-mail that brings the hero back. Linking itself (a code sent to the address) happens in the account window `onLink` opens; `onUnlink` takes it off. */
export function EmailLink({ email, busy = false, error = '', onLink, onUnlink }: { email: string | null; busy?: boolean; error?: string; onLink: () => void; onUnlink?: () => void }) {
  return (
    <Row icon={<MailIcon />} title="Пошта" status={email}>
      {email ? onUnlink && <button type="button" className="chip !min-h-10 justify-self-start" disabled={busy} onClick={onUnlink}>Відв’язати</button> : <><button type="button" className="btn btn-ghost !min-h-12 gap-2" disabled={busy} onClick={onLink}><MailIcon />Прив’язати пошту</button><p className="text-xs font-semibold text-wood/65">Надішлемо код на адресу. Через неї можна повернутися до героя з будь-якого пристрою.</p></>}
      {error && <p role="alert" className="text-xs font-bold text-cherry">{error}</p>}
    </Row>
  );
}
