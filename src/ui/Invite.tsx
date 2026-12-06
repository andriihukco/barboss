import { useEffect, useState } from 'react';
import type { Appearance } from '../models/look';
import { inviteUrl, myInvite, saveInviteCard, type Inviter } from '../net/invite';
import { InviteBanner } from './InviteBanner';
import { drawInviteCard } from './inviteArt';
import { Modal } from './Modals';

/** Share sheet: the player's own link, one tap to copy or send it, and how many friends came through it. */
export function Invite({ nick, look, aura = 0, city = '', trait = '', onClose, say }: { nick: string; look?: Appearance; aura?: number; city?: string; trait?: string; onClose: () => void; say: (t: string) => void }) {
  const [info, setInfo] = useState<{ code: string; joined: number } | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { void myInvite().then(setInfo, () => setFailed(true)); }, []);
  // What friends see: the same card is drawn here, kept on the server and shown by messengers next to the link.
  const sender: Inviter | null = info && look ? { nick: nick || look.name, aura, joined: info.joined, city, trait, appearance: look } : null, key = sender ? JSON.stringify(sender) : '';
  useEffect(() => { if (sender) void drawInviteCard(sender).then((png) => png && saveInviteCard(png)); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const url = info ? inviteUrl(info.code) : '', text = `${nick || 'Друг'} кличе тебе у BarBoss. Це онлайн-бар з караоке й іграми.`;
  const copy = () => navigator.clipboard.writeText(url).then(() => say('Посилання скопійовано'), () => say('Не вдалося скопіювати'));
  const share = () => { if (navigator.share) void navigator.share({ title: 'BarBoss', text, url }).catch(() => undefined); else void copy(); };
  const tg = `https://t.me/share/url?${new URLSearchParams({ url, text })}`;
  return (
    <Modal title="Запросити друга" onClose={onClose}>
      <p className="text-sm text-wood/80">Надішли друзям своє посилання. У месенджері воно покаже твого героя, ауру й кілька цифр.</p>
      {failed && <p className="mt-3 text-sm text-cherry" role="alert">Не вдалося отримати посилання. Спробуй ще раз пізніше.</p>}
      {sender && <div className="mt-3"><InviteBanner inviter={sender} /></div>}
      {info && <>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-wood/20 bg-cream-2 p-2">
          <input readOnly value={url} aria-label="Твоє посилання" onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none" />
          <button className="btn btn-primary" onClick={() => void copy()}>Копіювати</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a className="btn btn-ghost text-center" href={tg} target="_blank" rel="noopener noreferrer">Telegram</a>
          <button className="btn btn-ghost" onClick={share}>Поділитися…</button>
        </div>
        <p className="mt-3 text-center text-sm text-wood/80" role="status">{info.joined ? `Прийшло друзів: ${info.joined}` : 'Поки що ніхто не прийшов за твоїм посиланням'}</p>
      </>}
      {!info && !failed && <p className="mt-3 text-sm text-wood/70">Створюю посилання…</p>}
    </Modal>
  );
}
