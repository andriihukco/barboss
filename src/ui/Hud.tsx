import { useState } from 'react';
import type { Need } from '../game/logic';
import { Gem } from '../admin/Gem';
import { mood } from '../game/logic';
import type { Appearance } from '../models/look';
import type { Profile } from '../net/store';
import type { Hud as HudState } from '../scene/Engine';
import { carriedCount } from '../game/bag';
import { Shot } from './Shot';
import { Poly, type PolyName } from './Icons';
import { ChatButton } from './Chat';
import { NEEDS, Phone } from './Phone';
import type { FriendsBox } from './useFriends';
import './hud.css';

const tone = (v: number) => (v > 55 ? '#3f8f4f' : v > 25 ? '#d98a14' : '#c2341f');
const Track = ({ v, label }: { v: number; label: string }) => <span className="hud-track" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${v}%`, background: tone(v) }} /></span>;

interface HudProps {
  first: boolean; onView: () => void; ear: boolean; onSound: () => void; phone: boolean; onPhone: (open: boolean) => void;
  hud: HudState; profile: Profile; look: Appearance; music: boolean; calm: boolean; canTime: boolean; mic: boolean; /** Only for admins: opens the staff panel from anywhere. */ onAdmin?: () => void; unread: number; called: boolean; onChat: () => void; onMic: () => void; onGestures: () => void; onBag: () => void; onMusic: () => void; onEdit: () => void; onInvite: () => void; onAccount?: () => void; onRoom?: () => void; onWallet: () => void; onJukebox: () => void; onAds: () => void; onTime: (ms: number) => void; friends?: FriendsBox;
  onUse: (s: 'cigarettes' | 'snack' | 'coffee') => void; onWish: (n: Need) => void; onTurn: (d: number) => void; onZoom: (k: number) => void;
}
/** One job per corner: the profile card opens the phone, microphone, sound and chat on the right with a menu under them, camera at the bottom left, the pocket at the bottom right. */
export function Hud({ first, onView, ear, onSound, phone, onPhone, hud, profile, look, music, calm, canTime, mic, onAdmin, unread, called, onChat, onMic, onGestures, onBag, onMusic, onEdit, onInvite, onAccount, onRoom, onWallet, onJukebox, onAds, onTime, friends, onUse, onWish, onTurn, onZoom }: HudProps) {
  const v = mood(hud.needs), alarm = Math.min(hud.body.lungs, hud.body.liver, ...NEEDS.map(([k]) => hud.needs[k])) <= 30;
  const stuff = carriedCount(profile);
  const [menu, setMenu] = useState(false);
  /** A menu row: the picture and its name, so nothing is a guess. The menu closes after the choice. */
  const row = (name: PolyName, label: string, act: () => void, on?: boolean) => <button className="hud-row" aria-pressed={on} onClick={() => { setMenu(false); act(); }}><Poly name={name} size={28} /><span>{label}</span></button>;
  /** Outside navigation: colourful low-poly icons for the things you reach for while walking. */
  const nav = (name: PolyName, label: string, act: () => void) => <button className="hud-key hud-nav" aria-label={label} title={label} onClick={act}><Poly name={name} size={30} /></button>;
  const onAction = (a: 'wallet' | 'ads' | 'wardrobe') => ({ wallet: onWallet, ads: onAds, wardrobe: onEdit })[a]();
  return (
    <>
      {!calm && <div className="hud hud-tl">
        <button className="hud-key hud-who" aria-expanded={phone} aria-label={`Телефон. Настрій ${Math.round(v)}%, ${profile.wallet} ₴`} title="Телефон" onClick={() => onPhone(true)}>
          <Shot of={{ look, frame: 'face' }} className="face" />{alarm && <i className="hud-dot" aria-hidden />}
          <span className="grid w-16 gap-1.5 text-left leading-none"><b>{profile.wallet} ₴{profile.vip && <> <Gem size={14} title="VIP" /></>}</b><Track v={v} label="Настрій" /></span>
        </button>
      </div>}
      {!calm && phone && <Phone hud={hud} profile={profile} look={look} music={music} mic={mic} ear={ear} onSound={onSound} onClose={() => onPhone(false)} onWish={onWish} onUse={onUse} onMusic={onMusic} onMic={onMic} onJukebox={onJukebox} onInvite={onInvite} friends={friends} onAccount={onAccount} onRoom={onRoom} onAction={onAction} onTime={canTime ? onTime : undefined} />}
      {!calm && <div className="hud hud-tr">
        <button className="hud-key hud-nav" aria-pressed={mic} aria-label={mic ? 'Вимкнути мікрофон (V)' : 'Увімкнути мікрофон (V)'} title={mic ? 'Мікрофон увімкнено (V)' : 'Мікрофон вимкнено (V)'} onClick={onMic}><Poly name="mic" size={30} />{!mic && <i className="hud-off" aria-hidden />}</button>
        <button className="hud-key hud-nav" aria-pressed={ear} aria-label={ear ? 'Вимкнути звук' : 'Увімкнути звук'} title={ear ? 'Звук увімкнено. Чути інших і музику' : 'Звук вимкнено'} onClick={onSound}><Poly name="speaker" size={30} />{!ear && <i className="hud-off" aria-hidden />}</button>
        <ChatButton unread={unread} called={called} onClick={onChat} />
        <button className="hud-key hud-nav" aria-expanded={menu} aria-haspopup="true" aria-label="Меню" title="Меню" onClick={() => setMenu((m) => !m)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M5 7h14M5 12h14M5 17h14" /></svg></button>
        {menu && <div className="hud-pop hud-menu" role="menu" aria-label="Меню">
          {row('smile', 'Емоції (Q)', onGestures)}
          {row('view', first ? 'Вид від третьої особи (C)' : 'Вид від першої особи (C)', onView, first)}
          {onAdmin && row('person', 'Панель адміна', onAdmin)}
        </div>}
      </div>}
      <div className="hud hud-bl" role="group" aria-label="Камера">
        {nav('turnL', 'Повернути камеру ліворуч', () => onTurn(90))}{nav('turnR', 'Повернути камеру праворуч', () => onTurn(-90))}
        {nav('zoomOut', 'Віддалити', () => onZoom(1.25))}{nav('zoomIn', 'Наблизити', () => onZoom(0.8))}
      </div>
      {!calm && <div className="hud hud-br">
        <button className="hud-key hud-bag" aria-label={stuff ? `Інвентар (I), речей ${stuff}` : 'Інвентар (I)'} title="Інвентар (I)" onClick={onBag}><Poly name="bag" size={36} />{stuff > 0 && <b>{stuff}</b>}</button>
      </div>}
    </>
  );
}
