import { useState } from 'react';
import { logout } from '../net/account';
import { Modal } from './Modals';
import { EmailLink, TelegramLink } from './TelegramLink';

/** Telegram in the account window: the same row as on the sign-up. */
export interface AccountTelegram { enabled: boolean; linked: boolean; username: string | null; share: boolean; busy?: boolean; error?: string; onLinked: (profile: object) => void; onUnlink: () => void; onShare: (on: boolean) => void }

export const TG_LOCK = 'Це єдиний спосіб повернути героя. Щоб відв’язати Telegram, спершу підключи пошту.';
export const MAIL_LOCK = 'Це єдиний спосіб повернути героя. Щоб відв’язати пошту, спершу підключи Telegram.';

/** Ways back to the hero: Telegram and e-mail, each connected or taken off here, the same rows as on the sign-up. A created hero keeps at least one. */
export function Account({ onClose, say, telegram, email, onEmail, created = false }: { onClose: () => void; say: (t: string) => void; telegram?: AccountTelegram; email: string | null; onEmail: (email: string | null) => void; /** The hero has a nickname: the last link cannot be taken off. */ created?: boolean }) {
  const [busy, setBusy] = useState(false);
  const tgOn = !!telegram?.linked, saved = tgOn || !!email;
  const out = async () => { setBusy(true); try { await logout(false); location.reload(); } catch { say('Не вдалося вийти. Спробуй ще раз.'); setBusy(false); } };
  return (
    <Modal screen title="Вхід і збереження" onClose={onClose}>
      <div className="grid gap-3">
        <p className="text-sm text-wood/80">Підключи Telegram або пошту, і гроші, одяг та рейтинг не пропадуть, навіть якщо зміниш телефон чи очистиш браузер.</p>
        {telegram && <TelegramLink {...telegram} lock={created && tgOn && !email ? TG_LOCK : ''} />}
        <EmailLink email={email} onChange={onEmail} say={say} lock={created && email && !tgOn ? MAIL_LOCK : ''} />
        <button type="button" className="btn btn-primary mt-1 w-full" onClick={onClose}>Готово</button>
        {saved && <button type="button" className="btn btn-ghost w-full" disabled={busy} aria-busy={busy || undefined} onClick={() => void out()}>{busy ? 'Виходжу…' : 'Вийти з акаунта'}</button>}
      </div>
    </Modal>
  );
}
