import { useState } from 'react';
import type { Need } from '../game/logic';
import { mood } from '../game/logic';
import type { Appearance } from '../models/look';
import type { Profile } from '../net/store';
import type { Hud as HudState } from '../scene/Engine';
import { Shot } from './Shot';
import { Poly, type PolyName } from './Icons';
import { NEEDS, Phone } from './Phone';
import './hud.css';

const tone = (v: number) => (v > 55 ? '#3f8f4f' : v > 25 ? '#d98a14' : '#c2341f');
const Track = ({ v, label }: { v: number; label: string }) => <span className="hud-track" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${v}%`, background: tone(v) }} /></span>;

interface HudProps {
<<<<<<< HEAD
  hud: HudState; profile: Profile; look: Appearance; music: boolean; calm: boolean; canTime: boolean; mic: boolean; onMic: () => void; onGestures: () => void; onBag: () => void; onMusic: () => void; onEdit: () => void; onInvite: () => void; onWallet: () => void; onJukebox: () => void; onAds: () => void; onTime: (ms: number) => void;
  onUse: (s: 'cigarettes' | 'snack' | 'coffee') => void; onWish: (n: Need) => void; onTurn: (d: number) => void; onZoom: (k: number) => void;
}
/** One job per corner: the profile card opens the phone, three buttons on the right, camera at the bottom left, the pocket at the bottom right. */
export function Hud({ hud, profile, look, music, calm, canTime, mic, onMic, onGestures, onBag, onMusic, onEdit, onInvite, onWallet, onJukebox, onAds, onTime, onUse, onWish, onTurn, onZoom }: HudProps) {
  const [phone, setPhone] = useState(false);
=======
  hud: HudState; profile: Profile; look: Appearance; music: boolean; calm: boolean; canTime: boolean; mic: boolean; onMic: () => void; onGestures: () => void; onBag: () => void; onMusic: () => void; onEdit: () => void; onInvite: () => void; onWallet: () => void; onAds: () => void; onTime: (ms: number) => void;
  onUse: (s: 'cigarettes' | 'snack' | 'coffee') => void; onWish: (n: Need) => void; onTurn: (d: number) => void; onZoom: (k: number) => void;
}
/** One job per corner: player, settings, camera, actions. Details open on request; a need asks for attention only when it runs low. */
export function Hud({ hud, profile, look, music, calm, canTime, mic, onMic, onGestures, onBag, onMusic, onEdit, onInvite, onWallet, onAds, onTime, onUse, onWish, onTurn, onZoom }: HudProps) {
  const [pop, setPop] = useState<'needs' | 'time' | null>(null), [shift, setShift] = useState(0), [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!pop) return;
    const off = new AbortController(), o = { signal: off.signal };
    addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest?.('.hud-pop, [aria-expanded]')) setPop(null); }, { ...o, capture: true });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setPop(null); }, o);
    return () => off.abort();
  }, [pop]);
>>>>>>> c206ea52dc9f96bc5ab8cb0aaa7242642ae40a89
  const v = mood(hud.needs), alarm = Math.min(hud.body.lungs, hud.body.liver, ...NEEDS.map(([k]) => hud.needs[k])) <= 30;
  const pocket = ([['cigs-step', profile.cigarettes, 'Цигарки', null], ['snack', profile.snack, 'Грінки', 'snack'], ['coffee', profile.coffee, 'Кава', 'coffee']] as const).filter(([, n]) => n > 0);
  /** Outside navigation: colourful low-poly icons for the things you reach for while walking. */
  const nav = (name: PolyName, label: string, act: () => void) => <button className="hud-key hud-nav" aria-label={label} title={label} onClick={act}><Poly name={name} size={30} /></button>;
  const onAction = (a: 'wallet' | 'ads') => ({ wallet: onWallet, ads: onAds })[a]();
  return (
    <>
      {!calm && <div className="hud hud-tl">
        <button className="hud-key hud-who" aria-expanded={phone} aria-label={`Телефон. Настрій ${Math.round(v)}%, ${profile.wallet} ₴`} title="Телефон" onClick={() => setPhone(true)}>
          <Shot of={{ look, frame: 'face' }} className="face" />{alarm && <i className="hud-dot" aria-hidden />}
          <span className="grid w-16 gap-1.5 text-left leading-none"><b>{profile.wallet} ₴</b><Track v={v} label="Настрій" /></span>
        </button>
<<<<<<< HEAD
=======
        {pop === 'needs' && <div className="hud-pop hud-stats" role="group" aria-label="Мій стан">
          <div className="grid grid-cols-3 gap-1.5">
            {([['Легені', hud.body.lungs, <Lungs key="l" v={hud.body.lungs} />], ['Печінка', hud.body.liver, <Liver key="v" v={hud.body.liver} />], ['Серце', heartOf(hud.body.lungs, hud.needs.energy), <Heart key="h" v={heartOf(hud.body.lungs, hud.needs.energy)} />]] as const).map(([t, n, pic]) => <div key={t} className="hud-organ">{pic}<b>{t}</b><span>{Math.round(n)}%</span><Track v={n} label={t} /></div>)}
          </div>
          <div className="mt-2 flex justify-between px-1 text-[13px] font-extrabold"><span>Здоров’я</span><span>{overall(hud.body)}%</span></div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {NEEDS.map(([k, label, act]) => <button key={k} className="hud-need" onClick={() => { setPop(null); onWish(k); }}><Pic k={k} /><span><b>{label}</b><small>{act}</small></span><Track v={hud.needs[k]} label={label} /></button>)}
          </div>
          <button className="hud-key mt-2 w-full" onClick={onWallet}>Гаманець і виписка</button>
          <button className="hud-key mt-1 w-full" onClick={onEdit}>Змінити вигляд</button>
          <button className="hud-key mt-1 w-full" onClick={onInvite}>Запросити друга</button>
          {hud.people > 1 && <p className="pt-2 text-center text-[13px]">Гравців у шинку: {hud.people}</p>}
        </div>}
>>>>>>> c206ea52dc9f96bc5ab8cb0aaa7242642ae40a89
      </div>}
      {!calm && phone && <Phone hud={hud} profile={profile} look={look} music={music} mic={mic} onClose={() => setPhone(false)} onWish={onWish} onUse={onUse} onMusic={onMusic} onMic={onMic} onJukebox={onJukebox} onInvite={onInvite} onAction={onAction} onTime={canTime ? onTime : undefined} />}
      {!calm && <div className="hud hud-tr">
        {nav('smile', 'Емоції (Q)', onGestures)}
        {nav('bag', 'Інвентар (I)', onBag)}
        {nav('shirt', 'Змінити вигляд', onEdit)}
      </div>}
      <div className="hud hud-bl" role="group" aria-label="Камера">
        {nav('turnL', 'Повернути камеру ліворуч', () => onTurn(90))}{nav('turnR', 'Повернути камеру праворуч', () => onTurn(-90))}
        {nav('zoomOut', 'Віддалити', () => onZoom(1.25))}{nav('zoomIn', 'Наблизити', () => onZoom(0.8))}
      </div>
      {!calm && <div className="hud hud-br">
        {pocket.length > 0 && <div className="flex gap-2" role="group" aria-label="Кишеня">
          {pocket.map(([id, n, label, use]) => <button key={id} className="hud-key hud-item" aria-label={`${label}: ${n}`} title={use ? label : `${label}: курять біля урни надворі`} disabled={!use} onClick={() => use && onUse(use)}><Shot of={{ goods: id }} /><b>{n}</b></button>)}
        </div>}
      </div>}
    </>
  );
}
