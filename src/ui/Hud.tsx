import { useEffect, useState } from 'react';
import { kyivClock } from '../game/time';
import type { Need } from '../game/logic';
import { mood } from '../game/logic';
import type { Appearance } from '../models/look';
import type { Profile } from '../net/store';
import type { Hud as HudState } from '../scene/Engine';
import { Shot } from './Shot';
import { Heart, Liver, Lungs, heartOf } from './Health';
import { overall } from '../game/body';
import { TimeSlider } from './TimeSlider';
import './hud.css';

const NEEDS: [Need, string, string][] = [['thirst', 'Спрага', 'Випити'], ['energy', 'Енергія', 'Присісти'], ['fun', 'Веселощі', 'Танцювати'], ['social', 'Спілкування', 'Побалакати'], ['health', 'Здоров’я', 'До аптеки']];
const tone = (v: number) => (v > 55 ? '#3f8f4f' : v > 25 ? '#d98a14' : '#c2341f');

const ICONS = {
  thirst: 'M5 4h14l-7 8zM12 12v7M8 20h8', energy: 'M6 4v9h12V4M6 13v7M18 13v7', fun: 'M9 18V5l10-2v13M9 18a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0zM19 16a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0z',
  social: 'M4 4h16v11h-8l-5 5v-5H4z', health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', ads: 'M3 9v6h4l9 5V4L7 9zM20 9v6',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01', bag: 'M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2',
  left: 'M4 11a8 8 0 1 1 2 6M4 5v6h6', right: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>;
const Track = ({ v, label }: { v: number; label: string }) => <span className="hud-track" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${v}%`, background: tone(v) }} /></span>;


/** A small picture for every need. */
const Pic = ({ k }: { k: Need }) => {
  const p = { viewBox: '0 0 48 48', 'aria-hidden': true } as const;
  if (k === 'thirst') return <svg {...p}><path d="M10 8h28l-4 32a4 4 0 0 1-4 3H18a4 4 0 0 1-4-3z" fill="#bfe6f5" stroke="#2b6f8e" strokeWidth="2.200" strokeLinejoin="round" /><path d="M13 20h22l-2 20H15z" fill="#4aa8d8" /><circle cx="22" cy="28" r="2" fill="#fff" opacity=".8" /><circle cx="28" cy="34" r="1.500" fill="#fff" opacity=".8" /><path d="M30 4l-6 14" stroke="#e0274f" strokeWidth="3" strokeLinecap="round" /></svg>;
  if (k === 'energy') return <svg {...p}><path d="M8 20h26v12a8 8 0 0 1-8 8h-10a8 8 0 0 1-8-8z" fill="#fff4e0" stroke="#7a4a1e" strokeWidth="2.200" strokeLinejoin="round" /><path d="M34 23h3a5 5 0 0 1 0 10h-3" fill="none" stroke="#7a4a1e" strokeWidth="2.200" /><path d="M13 22h16v4H13z" fill="#7a4a1e" /><path d="M15 6c-2 3 2 4 0 8M22 6c-2 3 2 4 0 8M29 6c-2 3 2 4 0 8" fill="none" stroke="#b0a090" strokeWidth="2" strokeLinecap="round" /></svg>;
  if (k === 'fun') return <svg {...p}><circle cx="24" cy="26" r="16" fill="#d9d2e8" stroke="#4a3a7a" strokeWidth="2.200" /><path d="M8 26h32M24 10v32M12 16q12 6 24 0M12 36q12-6 24 0" fill="none" stroke="#4a3a7a" strokeWidth="1.500" /><path d="M24 2v8" stroke="#4a3a7a" strokeWidth="2.200" strokeLinecap="round" /><path d="M6 8l3 3M42 8l-3 3M2 22h4M46 22h-4" stroke="#f0a020" strokeWidth="2.500" strokeLinecap="round" /></svg>;
  if (k === 'social') return <svg {...p}><path d="M6 8h24a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H18l-7 6v-6H6a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z" fill="#ffd36b" stroke="#8a5a10" strokeWidth="2.200" strokeLinejoin="round" /><path d="M22 22h18a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3v5l-6-5h-9a3 3 0 0 1-3-3V25a3 3 0 0 1 3-3z" fill="#f7a8b8" stroke="#8a2a48" strokeWidth="2.200" strokeLinejoin="round" /><path d="M9 14h14M9 19h8" stroke="#8a5a10" strokeWidth="2" strokeLinecap="round" /></svg>;
  return <svg {...p}><rect x="6" y="6" width="36" height="36" rx="9" fill="#fff" stroke="#2f8f4f" strokeWidth="2.200" /><path d="M20 12h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#3f9f58" /></svg>;
};

interface HudProps {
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
  const v = mood(hud.needs), alarm = Math.min(hud.body.lungs, hud.body.liver, ...NEEDS.map(([k]) => hud.needs[k])) <= 30;
  const pocket = ([['cigs-step', profile.cigarettes, 'Цигарки', null], ['snack', profile.snack, 'Грінки', 'snack'], ['coffee', profile.coffee, 'Кава', 'coffee']] as const).filter(([, n]) => n > 0);
  const toggle = (id: 'needs' | 'time') => setPop(pop === id ? null : id);
  const key = (name: keyof typeof ICONS, label: string, act: () => void, on?: boolean) => <button className="hud-key" aria-label={label} title={label} aria-pressed={on} onClick={act}><Icon name={name} /></button>;
  return (
    <>
      {!calm && <div className="hud hud-tl">
        <button className="hud-key hud-who" aria-expanded={pop === 'needs'} aria-label={`Мій стан. Настрій ${Math.round(v)}%, ${profile.wallet} ₴`} title="Мій стан" onClick={() => toggle('needs')}>
          <Shot of={{ look, frame: 'face' }} className="face" />{alarm && <i className="hud-dot" aria-hidden />}
          <span className="grid w-16 gap-1.5 text-left leading-none"><b>{profile.wallet} ₴</b><Track v={v} label="Настрій" /></span>
        </button>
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
      </div>}
      <div className="hud hud-tr">
        {!calm && (canTime ? <button className="hud-key" aria-expanded={pop === 'time'} title="Час доби" onClick={() => toggle('time')}>{kyivClock(new Date(Date.now() + shift))}</button> : <span className="hud-key" aria-label="Час">{kyivClock(new Date())}</span>)}
        {key('fun', music ? 'Вимкнути музику' : 'Увімкнути музику', onMusic, music)}
        {!calm && key('mic', mic ? 'Вимкнути мікрофон (V)' : 'Увімкнути мікрофон (V)', onMic, mic)}
        {!calm && key('smile', 'Емоції (Q)', onGestures)}
        {!calm && key('bag', 'Інвентар (I)', onBag)}
        {key('ads', 'Реклама', onAds)}
        {!calm && canTime && <div className="hud-pop" role="group" aria-label="Час доби" hidden={pop !== 'time'}><TimeSlider onShift={(ms) => { setShift(ms); onTime(ms); }} /></div>}
      </div>
      <div className="hud hud-bl" role="group" aria-label="Камера">
        {key('left', 'Повернути камеру ліворуч', () => onTurn(90))}{key('right', 'Повернути камеру праворуч', () => onTurn(-90))}
        {key('minus', 'Віддалити', () => onZoom(1.25))}{key('plus', 'Наблизити', () => onZoom(0.8))}
      </div>
      {!calm && <div className="hud hud-br">
        {pocket.length > 0 && <div className="flex gap-2" role="group" aria-label="Кишеня">
          {pocket.map(([id, n, label, use]) => <button key={id} className="hud-key hud-item" aria-label={`${label}: ${n}`} title={use ? label : `${label}: курять біля урни надворі`} disabled={!use} onClick={() => use && onUse(use)}><Shot of={{ goods: id }} /><b>{n}</b></button>)}
        </div>}
      </div>}
    </>
  );
}

