import { useContext, useEffect, useState } from 'react';
import { GameContext, type GameLink, type VoicePerson } from './gameLink';
import { Poly } from './Icons';
import { Volume } from './Volume';

const REACH = { near: 'Поруч: чути, коли говорить', far: 'Далеко в залі: голос не долітає', away: 'Не в цьому залі: голос не чути' } as const;

/** One other player: volume and mute only when their voice can reach the player. A mute already set can always be taken off. */
function PersonRow({ link, id, name }: { link: GameLink } & VoicePerson) {
  const p = link.person(id, name), can = p.reach === 'near';
  return (
    <li className="voice-person" data-reach={p.reach}>
      <div>
        <b>{name}</b>
        <small>{p.mute ? 'Заглушено: ви не чуєте одне одного' : REACH[p.reach]}</small>
      </div>
      {(can || p.mute) && <button className="btn btn-ghost" aria-pressed={p.mute} aria-label={`${p.mute ? 'Увімкнути голос' : 'Заглушити'}: ${name}`} onClick={() => link.onMute(id, name, !p.mute)}>{p.mute ? 'Увімкнути' : 'Заглушити'}</button>}
      {can && !p.mute && <Volume icon="speaker" label={`Гучність: ${name}`} tone="light" value={p.vol} disabled={!link.ear} onChange={(v) => link.onVol(id, name, v)} />}
    </li>
  );
}

/** The voice keys of a game's top bar: own microphone, everything heard, and the other players when there are real ones. */
export function GameVoice({ people }: { people: VoicePerson[] }) {
  const link = useContext(GameContext), [open, setOpen] = useState(false), [, tick] = useState(0);
  useEffect(() => {
    if (!open) return;
    // People walk about, so who can be heard is read again while the list is open.
    const t = setInterval(() => tick((n) => n + 1), 1000);
    // Escape closes the list first; the game stays.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    addEventListener('keydown', key, true);
    return () => { clearInterval(t); removeEventListener('keydown', key, true); };
  }, [open]);
  if (!link) return null;
  return (
    <>
      <button className="hud-key voice-key" aria-label="Мікрофон" aria-pressed={link.mic} data-off={!link.mic} title={link.mic ? 'Мікрофон увімкнено' : 'Мікрофон вимкнено'} onClick={link.onMic}><Poly name="mic" />{!link.mic && <i aria-hidden />}</button>
      <button className="hud-key voice-key" aria-label="Звук і голоси інших" aria-pressed={link.ear} data-off={!link.ear} title={link.ear ? 'Ви чуєте інших' : 'Звук вимкнено'} onClick={link.onEar}><Poly name="speaker" />{!link.ear && <i aria-hidden />}</button>
      {people.length > 0 && <button className="hud-key voice-key" aria-label="Голоси гравців" aria-expanded={open} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg></button>}
      {open && people.length > 0 && <div className="voice-back" onPointerDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <section className="panel voice-sheet" aria-label="Голоси гравців">
          <header><h3>Голоси гравців</h3><button className="btn btn-ghost" autoFocus onClick={() => setOpen(false)}>Закрити</button></header>
          {!link.ear && <p role="status" className="voice-off">Звук вимкнено. Увімкніть його кнопкою з динаміком угорі</p>}
          <ul>{people.map((p) => <PersonRow key={p.id} link={link} {...p} />)}</ul>
        </section>
      </div>}
    </>
  );
}
