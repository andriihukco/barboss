import { useEffect, useState } from 'react';
import type { Appearance } from '../models/look';
import { inviteUrl, myInvite, saveInviteCard, type Inviter } from '../net/invite';
import { InviteBanner } from './InviteBanner';
import { InviteLink } from './InviteLink';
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
  return (
    <Modal title="Запросити друга" onClose={onClose}>
      <p className="text-sm text-wood/80">Надішли друзям своє посилання. У месенджері воно покаже твого героя, ауру й кілька цифр.</p>
      {sender && <div className="mt-3"><InviteBanner inviter={sender} /></div>}
      <div className="mt-3"><InviteLink url={url || null} text={text} failed={failed} onRetry={() => { setFailed(false); void myInvite().then(setInfo, () => setFailed(true)); }} telegram onCopied={() => say('Посилання скопійовано')}>
        {info && <p className="mt-3 text-center text-sm text-wood/80" role="status">{info.joined ? `Прийшло друзів: ${info.joined}` : 'Поки що ніхто не прийшов за твоїм посиланням'}</p>}
      </InviteLink></div>
    </Modal>
  );
}
