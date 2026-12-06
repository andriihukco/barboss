import { useEffect, useRef } from 'react';

declare global { interface Window { barbossTelegram?: (user: object) => void } }

/**
 * Real linking: Telegram's own Login Widget. The player agrees inside Telegram, the widget hands the page a signed payload, and the server
 * checks the signature before anything is saved. Nothing typed here can claim an account. `bot` is null when the server has no bot set up.
 */
export function TelegramLink({ bot, username, busy = false, error = '', onAuth, onUnlink }: { bot: string | null; username: string | null; busy?: boolean; error?: string; onAuth: (user: object) => void; onUnlink: () => void }) {
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!bot || username || !slot.current) return;
    window.barbossTelegram = onAuth;
    const s = document.createElement('script');
    s.async = true; s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.dataset.telegramLogin = bot; s.dataset.size = 'large'; s.dataset.radius = '12'; s.dataset.onauth = 'barbossTelegram(user)'; s.dataset.requestAccess = 'write';
    slot.current.replaceChildren(s);
    return () => { slot.current?.replaceChildren(); delete window.barbossTelegram; };
  }, [bot, username]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid gap-2 rounded-2xl border border-[var(--edge)] bg-white/60 p-3" aria-busy={busy}>
      <div className="flex items-center justify-between gap-2"><b>Telegram</b>{username && <span className="rounded-full bg-[#2d7a46]/15 px-2 py-0.5 text-xs font-extrabold text-[#2d7a46]">Прив’язано</span>}</div>
      {username
        ? <div className="flex items-center justify-between gap-2"><span className="min-w-0 truncate font-bold">@{username}</span><button type="button" className="chip !min-h-10 shrink-0" disabled={busy} onClick={onUnlink}>Відв’язати</button></div>
        : bot
          ? <><div ref={slot} className="min-h-[40px]" /><p className="text-xs font-semibold text-wood/65">Telegram сам підтвердить, що акаунт твій. Пароль нам не передається.</p></>
          : <p className="text-sm font-semibold text-wood/65">Прив’язка буде доступна, щойно бар підключить свого бота.</p>}
      {error && <p role="alert" className="text-xs font-bold text-cherry">{error}</p>}
    </div>
  );
}

/** Instagram gives no way to prove an account without a reviewed Meta app, so the row says so instead of taking a typed name. */
export function InstagramSoon() {
  return <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--edge)] bg-white/40 p-3 opacity-80"><b>Instagram</b><span className="text-xs font-bold text-wood/65">Скоро</span></div>;
}
