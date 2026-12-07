import { Install } from './Install';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { overall } from '../game/body';
import { kyivClock } from '../game/time';
import type { Need } from '../game/logic';
import { seededRandom, type Appearance } from '../models/look';
import type { Profile } from '../net/store';
import type { Hud as HudState } from '../scene/Engine';
import { Heart, Liver, Lungs, heartOf } from './Health';
import { NeedPic, Poly, type PolyName } from './Icons';
import { Shot } from './Shot';
import { mixer, type Channel } from './sound';
import { Volume } from './Volume';
import { waiting, type FriendsBox } from './useFriends';
import { TimeSlider } from './TimeSlider';
import './phone.css';

export type Pocket = 'cigarettes' | 'snack' | 'coffee';
type Screen = 'home' | 'health' | 'drinks' | 'sound' | 'contacts' | 'profile';
type Action = 'wallet' | 'ads' | 'wardrobe' | 'about';

/** Plain line icons for small controls; the pictures people look at are in Icons.tsx. */
const L = {
  close: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', chev: 'M9 6l6 6-6 6', share: 'M12 3v12M8 7l4-4 4 4M5 13v7h14v-7',
};
const Line = ({ d, size = 18 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

/** The five needs, in the order the bar lists them. */
export const NEEDS: [Need, string, string][] = [['thirst', 'Спрага', 'Випити'], ['energy', 'Енергія', 'Присісти'], ['fun', 'Веселощі', 'Танцювати'], ['social', 'Спілкування', 'Побалакати'], ['health', 'Здоров’я', 'До аптеки']];
const POCKET: [Pocket, string, string, string | null][] = [['cigarettes', 'Цигарки', 'cigs-step', null], ['snack', 'Грінки', 'snack', 'З’їсти'], ['coffee', 'Кава', 'coffee', 'Випити']];
const APPS: { id: string; label: string; icon: PolyName; go?: Screen; act?: Action | 'room' }[] = [
  { id: 'health', label: 'Здоров’я', icon: 'heart', go: 'health' },
  { id: 'drinks', label: 'Напої', icon: 'glass', go: 'drinks' },
  { id: 'wallet', label: 'Гаманець', icon: 'wallet', act: 'wallet' },
  { id: 'sound', label: 'Звук', icon: 'speaker', go: 'sound' },
  { id: 'contacts', label: 'Друзі', icon: 'person', go: 'contacts' },
  // Rooms are hidden for now; uncomment to bring «Моя кімната» back (the invite links in App.tsx go with it).
  // { id: 'room', label: 'Моя кімната', icon: 'games', act: 'room' },
  { id: 'profile', label: 'Профіль', icon: 'card', go: 'profile' },
  { id: 'wardrobe', label: 'Гардероб', icon: 'shirt', act: 'wardrobe' },
  { id: 'ads', label: 'Реклама', icon: 'megaphone', act: 'ads' },
];
/** The mixer's channels as the phone names them. */
const CHANNEL_ROWS: [Channel, string, PolyName][] = [['voice', 'Голоси гравців', 'talk'], ['music', 'Музика', 'note'], ['piano', 'Піаніно', 'piano'], ['karaoke', 'Караоке', 'mic'], ['fx', 'Ефекти', 'speaker']];
/** An iOS switch: the knob's side and the word beside it say the state, not the colour. */
const Switch = ({ on }: { on: boolean }) => <><em>{on ? 'Увімк.' : 'Вимк.'}</em><span className="ph-switch" data-on={on} aria-hidden><i /></span></>;
/** A round initial, like a contact without a photo; the hue comes from the name so it stays the same. */
const Ava = ({ nick }: { nick: string }) => { let h = 0; for (const ch of nick) h = (h * 31 + ch.codePointAt(0)!) % 360; return <span className="ph-ava" style={{ background: `linear-gradient(160deg, hsl(${h} 45% 62%), hsl(${h} 50% 42%))` }} aria-hidden>{[...nick][0]?.toUpperCase() ?? '?'}</span>; };

const tone = (v: number) => (v > 55 ? '#3f8f4f' : v > 25 ? '#d98a14' : '#c2341f');
const word = (v: number) => (v > 80 ? 'добре' : v > 50 ? 'терпимо' : v > 25 ? 'погано' : 'критично');
const Bar = ({ v }: { v: number }) => <span className="ph-bar" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: tone(v) }} /></span>;

/** The wallpaper: a jittered grid cut into triangles, each one a flat shade, cherry at the top fading to black. */
const MESH = (() => {
  const rnd = seededRandom(7), cols = 6, rows = 12, w = 360 / cols, h = 720 / rows;
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols + 1 }, (_, c): [number, number] => [c * w + (c > 0 && c < cols ? (rnd() - 0.5) * w * 0.7 : 0), r * h + (r > 0 && r < rows ? (rnd() - 0.5) * h * 0.7 : 0)]));
  const stops = [[190, 22, 70], [96, 20, 40], [26, 24, 26]];
  const shade = (y: number) => { const t = Math.min(1, y / 720) * 2, i = Math.min(1, Math.floor(t)), k = t - i; return stops[i].map((a, n) => a + (stops[i + 1][n] - a) * k); };
  const out: [string, string][] = [];
  const add = (...p: [number, number][]) => { const y = p.reduce((s, q) => s + q[1], 0) / 3, k = 0.8 + rnd() * 0.4; out.push([p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' '), `rgb(${shade(y).map((v) => Math.min(255, Math.round(v * k))).join(' ')})`]); };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c], e = grid[r + 1][c + 1];
    if ((r + c) % 2) { add(a, b, d); add(b, e, d); } else { add(a, b, e); add(a, e, d); }
  }
  return out;
})();
const Mesh = () => <svg className="ph-mesh" viewBox="0 0 360 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{MESH.map(([p, f], i) => <polygon key={i} points={p} fill={f} stroke={f} strokeWidth=".6" />)}</svg>;

export interface PhoneProps {
  hud: HudState; profile: Profile; look: Appearance; music: boolean; mic: boolean; ear: boolean; onSound: () => void;
  /** Storybook and tests can open the phone on a given screen. */
  start?: Screen;
  onClose: () => void; onWish: (n: Need) => void; onUse: (s: Exclude<Pocket, 'cigarettes'>) => void;
  onMusic: () => void; onMic: () => void; onJukebox: () => void; onInvite: () => void;
  /** Friends from the server: requests to answer, friends with whether they are in the bar, requests sent. */
  friends?: FriendsBox; onAccount?: () => void; /** Opens «Моя кімната». */ onRoom?: () => void; onAction: (a: Action) => void;
  /** Only for admins and test builds: shifts the light of the bar to another hour. */
  onTime?: (ms: number) => void;
}

/** The player's phone, drawn low-poly. It opens straight on the home screen with widgets and apps. */
export function Phone({ hud, profile, music, mic, ear, onSound, start = 'home', onClose, onWish, onUse, onMusic, onMic, onJukebox, onInvite, friends, onAccount, onRoom, onAction, onTime }: PhoneProps) {
  const [screen, setScreen] = useState<Screen>(start), [now, setNow] = useState(() => new Date()), [dropping, setDropping] = useState<string | null>(null);
  const mix = useSyncExternalStore(mixer.subscribe, mixer.get);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  // The list is fetched each time the friends screen opens, so who is in the bar is fresh.
  const loadFriends = friends?.onLoad;
  useEffect(() => { if (screen === 'contacts') loadFriends?.(); }, [screen, loadFriends]);
  const asks = waiting(friends?.list ?? null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const body = hud.body, heart = heartOf(body.lungs, hud.needs.energy), all = overall(body);
  const organs: [string, number, ReactNode][] = [['Легені', body.lungs, <Lungs key="l" v={body.lungs} />], ['Печінка', body.liver, <Liver key="v" v={body.liver} />], ['Серце', heart, <Heart key="h" v={heart} />]];
  const leave = (fn: () => void) => { onClose(); fn(); };
  const launch = (app: (typeof APPS)[number]) => {
    if (app.go) return setScreen(app.go);
    if (app.act) { const a = app.act; leave(() => (a === 'room' ? onRoom?.() : onAction(a))); }
  };

  let page: ReactNode;
  if (screen === 'home') {
    page = (
      <section className="ph-home" aria-label="Головний екран">
        <div className="ph-widgets">
          <button className="ph-widget ph-w-health" onClick={() => setScreen('health')} aria-label={`Здоров’я ${all}%`}>
            <span className="ph-wlabel">Здоров’я</span>
            <b className="ph-big">{all}%</b>
            <span className="ph-mini">{organs.map(([n, v, pic]) => <span key={n} title={n}><i className="ph-org">{pic}</i><small>{Math.round(v)}%</small></span>)}</span>
          </button>
          <button className="ph-widget" onClick={() => launch(APPS[2])} aria-label={`Гаманець ${profile.wallet} ₴`}>
            <span className="ph-wlabel">Гаманець</span>
            <b className="ph-big">{profile.wallet.toLocaleString('uk-UA')} ₴</b>
            <small>Виписка <Line d={L.chev} size={12} /></small>
          </button>
          <button className="ph-widget ph-w-sound" onClick={() => setScreen('sound')} aria-label="Звук">
            <span className="ph-wlabel">Звук</span>
            <Poly name="speaker" size={34} />
            <small>Мікрофон: {mic ? 'увімк.' : 'вимк.'}</small>
          </button>
          <button className="ph-widget ph-w-thirst" onClick={() => setScreen('drinks')} aria-label={`Напої. Спрага ${Math.round(hud.needs.thirst)}%`}>
            <span className="ph-wlabel">Спрага</span>
            <span className="ph-pair"><NeedPic k="thirst" size={32} /><b className="ph-big">{Math.round(hud.needs.thirst)}%</b></span>
            <Bar v={hud.needs.thirst} />
          </button>
        </div>
        <div className="ph-apps">
          {APPS.filter((app) => app.act !== 'room' || onRoom).map((app) => (
            <button key={app.id} className="ph-app" onClick={() => launch(app)} aria-label={app.id === 'contacts' && asks ? `${app.label}, запитів: ${asks}` : undefined}>
              <span className="ph-tile"><Poly name={app.icon} size={36} />{app.id === 'contacts' && asks > 0 && <b className="ph-badge" aria-hidden>{asks}</b>}</span>
              <small>{app.label}</small>
            </button>
          ))}
        </div>
      </section>
    );
  } else if (screen === 'health') {
    page = (
      <section aria-label="Здоров’я">
        <div className="ph-organs">
          {organs.map(([n, v, pic]) => (
            <div key={n} className="ph-organ" title={`${n}: ${word(v)}`}>
              <i className="ph-org big">{pic}</i><b>{n}</b><span>{Math.round(v)}%</span><Bar v={v} />
            </div>
          ))}
        </div>
        <div className="ph-row"><span>Загальний стан</span><b>{all}%</b></div>
        <h3 className="ph-h">Трекер</h3>
        <ul className="ph-list">
          {NEEDS.map(([k, label, act]) => (
            <li key={k} className="ph-item">
              <NeedPic k={k} size={36} />
              <span className="grow"><b>{label}</b><Bar v={hud.needs[k]} /></span>
              <span className="ph-num">{Math.round(hud.needs[k])}%</span>
              <button className="ph-pill" onClick={() => leave(() => onWish(k))}>{act}</button>
            </li>
          ))}
        </ul>
      </section>
    );
  } else if (screen === 'drinks') {
    page = (
      <section aria-label="Напої">
        <ul className="ph-list">
          {POCKET.map(([id, label, goods, act]) => {
            const n = profile[id];
            return (
              <li key={id} className="ph-item">
                <Shot of={{ goods }} className="ph-goods" />
                <span className="grow"><b>{label}</b><small>{act ? `у кишені ${n}` : 'курять надворі, біля урни'}</small></span>
                {act && <button className="ph-pill" disabled={n <= 0} onClick={() => leave(() => onUse(id as Exclude<Pocket, 'cigarettes'>))}>{act}</button>}
              </li>
            );
          })}
        </ul>
        <h3 className="ph-h">Спрага</h3>
        <button className="ph-wide" onClick={() => leave(() => onWish('thirst'))}><NeedPic k="thirst" size={30} /><span className="grow">Піти до бару по напій</span></button>
      </section>
    );
  } else if (screen === 'sound') {
    const muted = Object.entries(mix.people).filter(([, p]) => p.mute || p.vol < 1);
    page = (
      <section aria-label="Звук">
        <div className="ph-group">
          <button className="ph-wide" role="switch" aria-checked={ear} onClick={onSound}><Poly name="speaker" size={30} /><span className="grow">Звук гри</span><Switch on={ear} /></button>
          <Volume tone="light" icon="speaker" label="Загальна гучність" value={mix.master} disabled={!ear} onChange={(v) => mixer.set({ master: v })} />
        </div>
        <h3 className="ph-h">Гучність</h3>
        <div className="ph-group">
          {CHANNEL_ROWS.map(([c, label, icon]) => <Volume key={c} tone="light" icon={icon} label={label} value={mix[c]} disabled={!ear} onChange={(v) => mixer.set({ [c]: v })} />)}
        </div>
        {!ear && <p className="ph-hint left">Звук вимкнено. Повзунки запам’ятаються й запрацюють, коли ввімкнете звук.</p>}
        <h3 className="ph-h">Мікрофон і музика</h3>
        <div className="ph-group">
          <button className="ph-wide" role="switch" aria-checked={mic} onClick={onMic}><Poly name="mic" size={30} /><span className="grow">Мікрофон (V)</span><Switch on={mic} /></button>
          <button className="ph-wide" role="switch" aria-checked={music} onClick={onMusic}><Poly name="note" size={30} /><span className="grow">Фонова музика</span><Switch on={music} /></button>
          <button className="ph-wide" onClick={() => leave(onJukebox)}><Poly name="note" size={30} /><span className="grow">Музичний автомат</span><Line d={L.chev} /></button>
        </div>
        <h3 className="ph-h">Гравці</h3>
        {muted.length ? (
          <ul className="ph-group ph-list" aria-label="Гравці з особливою гучністю">
            {muted.map(([nick, p]) => (
              <li key={nick} className="ph-item">
                <Ava nick={nick} /><span className="grow"><b>{nick}</b><small>{p.mute ? 'Не чути' : `Гучність ${Math.round(p.vol * 100)}%`}</small></span>
                <button className="ph-pill" onClick={() => mixer.setPerson(nick, { mute: false, vol: 1 })}>Повернути звук</button>
              </li>
            ))}
          </ul>
        ) : <p className="ph-hint left">Щоб приглушити когось, відкрийте його профіль у барі.</p>}
        {onTime && <><h3 className="ph-h">Час доби (тест)</h3><div className="ph-item"><TimeSlider onShift={onTime} /></div></>}
      </section>
    );
  } else if (screen === 'profile') {
    page = (
      <section aria-label="Профіль">
        <p className="ph-hint left">{profile.vip ? 'VIP' : 'Гість'} · {profile.wallet} ₴</p>
        <button className="ph-wide" onClick={() => leave(() => onAction('wardrobe'))}><Poly name="shirt" size={30} /><span className="grow">Змінити вигляд героя</span><Line d={L.chev} /></button>
        <button className="ph-wide" onClick={() => leave(() => onAction('about'))}><Poly name="person" size={30} /><span className="grow">Про себе<small className="block font-semibold opacity-70">Вік, місто, хобі, соцмережі</small></span><Line d={L.chev} /></button>
        {onAccount && <button className="ph-wide" onClick={() => leave(onAccount)}><Poly name="card" size={30} /><span className="grow">Вхід і показ соцмереж</span><Line d={L.share} /></button>}
        <Install className="ph-wide"><Poly name="phone" size={30} /><span className="grow">Додати гру на екран</span><Line d={L.share} /></Install>
      </section>
    );
  } else {
    const list = friends?.list ?? null, rows = (state: 'in' | 'yes' | 'out') => list?.filter((f) => f.state === state) ?? [];
    const busy = (id: string) => friends?.busy === id;
    page = (
      <section aria-label="Друзі">
        <div className="ph-group">
          <button className="ph-wide" onClick={() => leave(onInvite)}><Poly name="person" size={30} /><span className="grow">Запросити друга в бар</span><Line d={L.share} /></button>
        </div>
        {friends?.error && <div className="ph-error" role="alert"><span>{friends.error}</span><button className="ph-pill" onClick={friends.onLoad}>Спробувати ще раз</button></div>}
        {!list && !friends?.error && <ul className="ph-group ph-list" aria-busy="true" aria-label="Завантаження друзів">{[0, 1, 2].map((i) => <li key={i} className="ph-item ph-skel"><span className="ph-ava" /><span className="grow"><i /><i /></span></li>)}</ul>}
        {!!rows('in').length && <>
          <h3 className="ph-h">Запити · {rows('in').length}</h3>
          <ul className="ph-group ph-list">{rows('in').map((f) => (
            <li key={f.id} className="ph-item ph-ask" aria-busy={busy(f.id)}>
              <Ava nick={f.nick} /><span className="grow"><b>{f.nick}</b><small>Хоче дружити</small></span>
              <span className="ph-acts">
                <button className="ph-pill ghost" disabled={busy(f.id)} onClick={() => friends?.onAnswer(f.id, false)}>Відхилити</button>
                <button className="ph-pill" disabled={busy(f.id)} onClick={() => friends?.onAnswer(f.id, true)}>Прийняти</button>
              </span>
            </li>
          ))}</ul>
        </>}
        {list && <>
          <h3 className="ph-h">Друзі · {rows('yes').length}</h3>
          {rows('yes').length ? <ul className="ph-group ph-list">{rows('yes').map((f) => (
            <li key={f.id} className="ph-item" aria-busy={busy(f.id)}>
              <Ava nick={f.nick} />
              <span className="grow"><b>{f.nick}</b><small className="ph-where" data-on={f.online}>{f.here ? 'Поруч, у вашій залі' : f.online ? 'У барі' : 'Не в барі'}</small></span>
              {dropping === f.id
                ? <><button className="ph-pill ghost" onClick={() => setDropping(null)}>Ні</button><button className="ph-pill danger" disabled={busy(f.id)} onClick={() => { setDropping(null); friends?.onRemove(f.id); }}>Видалити</button></>
                : <button className="ph-pill ghost ph-x" aria-label={`Видалити ${f.nick} з друзів`} onClick={() => setDropping(f.id)}><Line d={L.close} size={14} /></button>}
            </li>
          ))}</ul> : <p className="ph-hint left">Друзів ще немає. Торкніться гравця в барі, відкрийте профіль і натисніть «Додати в друзі».</p>}
        </>}
        {!!rows('out').length && <>
          <h3 className="ph-h">Надіслані</h3>
          <ul className="ph-group ph-list">{rows('out').map((f) => (
            <li key={f.id} className="ph-item" aria-busy={busy(f.id)}>
              <Ava nick={f.nick} /><span className="grow"><b>{f.nick}</b><small>Чекає на відповідь</small></span>
              <button className="ph-pill ghost" disabled={busy(f.id)} onClick={() => friends?.onRemove(f.id)}>Скасувати</button>
            </li>
          ))}</ul>
        </>}
      </section>
    );
  }

  const title = APPS.find((a) => a.go === screen)?.label;
  return (
    <div className="phone" role="dialog" aria-modal="false" aria-label="Телефон">
      <div className="ph-shell">
        <div className="ph-body">
          <Mesh />
          <div className="ph-status"><span>{kyivClock(now)}</span><button className="ph-close" onClick={onClose} aria-label="Закрити телефон"><Line d={L.close} size={16} /><span>Закрити</span></button></div>
          {screen !== 'home' && (
            <header className="ph-top">
              <button className="ph-back" aria-label="Назад" onClick={() => setScreen('home')}><Line d={L.back} /></button>
              <b>{title}</b>
            </header>
          )}
          <div className="ph-screen">{page}</div>
          <div className="ph-bottom">
            <span />
            <button className="ph-grip" aria-label="Сховати телефон" onClick={onClose} />
            <span />
          </div>
        </div>
      </div>
    </div>
  );
}
