declare global { interface Window { Telegram?: { Login?: { auth: (o: { bot_id: string; request_access?: boolean | string }, cb: (data: object | false) => void) => void } } } }

let loading: Promise<void> | null = null;
/** Telegram's own script, loaded once, only when someone presses a Telegram button. */
function load(): Promise<void> {
  if (window.Telegram?.Login) return Promise.resolve();
  return (loading ??= new Promise<void>((ok, fail) => {
    const s = document.createElement('script');
    s.async = true; s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.onload = () => ok(); s.onerror = () => { loading = null; fail(new Error('offline')); };
    document.head.appendChild(s);
  }));
}

/** Opens Telegram's own confirmation window. Resolves with the signed account data, or null when the player closes it. */
export async function telegramAuth(botId: string): Promise<object | null> {
  await load();
  const login = window.Telegram?.Login;
  if (!login) throw new Error('offline');
  return new Promise((ok) => login.auth({ bot_id: botId, request_access: 'write' }, (data) => ok(data || null)));
}
