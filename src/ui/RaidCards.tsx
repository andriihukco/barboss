import type { Appearance } from '../models/look';
import { RaidIcon } from './RaidIcons';
import { Shot } from './Shot';
import './raid.css';

/** One of the four places of a raid team: a person with a face, a name, a role and whether they are ready; or an open place; or an invitation on its way. */
export function PlayerCard({ nick, look, lead, you, ready, onKick }: { nick: string; look?: unknown; lead?: boolean; you?: boolean; ready: boolean; /** The leader can send a member away. */ onKick?: () => void }) {
  return (
    <li className={`rk-card${ready ? ' is-ready' : ''}`}>
      <span className="rk-face">{look ? <Shot of={{ look: look as Appearance, frame: 'face' }} className="face" /> : <RaidIcon name="skull" size={40} />}</span>
      <b className="rk-nick">{nick}</b>
      <small>{[lead && 'веде', you && 'ви'].filter(Boolean).join(', ') || 'у команді'}</small>
      <span className="rk-state"><RaidIcon name={ready ? 'check' : 'clock'} size={18} />{ready ? 'Готовий' : 'Не готовий'}</span>
      {lead && <span className="rk-crown" title="Веде команду"><RaidIcon name="crown" size={20} /></span>}
      {onKick && <button type="button" className="rk-kick" onClick={onKick} aria-label={`Прибрати: ${nick}`}><RaidIcon name="close" size={22} /></button>}
    </li>
  );
}

/** A place nobody holds: the leader can ask somebody into it, everybody else sees that it is free. */
export function EmptyCard({ onAsk, busy }: { onAsk?: () => void; busy?: boolean }) {
  return (
    <li className="rk-card is-empty">
      {onAsk
        ? <button type="button" className="rk-ask" onClick={onAsk} disabled={busy} aria-busy={busy || undefined}><RaidIcon name="plus" size={32} /><span>Запросити</span></button>
        : <span className="rk-ask is-idle"><RaidIcon name="plus" size={32} /><span>Вільне місце</span></span>}
    </li>
  );
}
