import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ACHIEVEMENT_COUNT, BADGES, RAID_ACHIEVEMENTS, LEVEL_TITLES, XP_FOR, achievements, badgesOf, levelOf, levelTitle, topAchievements, xpOf, type Achievement, type PlayerStats } from '../game/ranks';
import { Modal, Screen } from './Modals';

/** Pictures on a 24 grid, drawn as strokes: one per counted thing and per one-off achievement. */
const PICTURE: Record<string, string> = {
  cocktail: 'M5 4h14l-7 8zM12 12v7M8 20h8', coffee: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3',
  soft: 'M10 3h4v4l2 3v10H8V10l2-3zM8 13h8', snack: 'M5 10a4 4 0 0 1 4-6h6a4 4 0 0 1 4 6v9H5z', smoke: 'M3 15h13v3H3zM18 15v3M21 15v3M18 12c0-2 2-2 2-4',
  butts: 'M6 7h12l-1 13H7zM4 7h16M10 4h4M10 11v6M14 11v6', glasses: 'M7 4h10l-1 16H8zM7.5 9h9', dishes: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  served: 'M8 8h8l-1 12H9zM9 8V5h6v3M10 3h4', sing: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  order: 'M9 18V5l10-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', piano: 'M3 5h18v14H3zM8 5v14M13 5v14M18 5v14M6.5 5v7M11.5 5v7M16.5 5v7',
  win: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4',
  match: 'M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5 2l-2-2H9l-2 2a3 3 0 0 1-5-2v-1a4 4 0 0 1 4-4zM7 11.5v3M5.5 13h3M16 13h.01M18 15h.01',
  ttt: 'M9 3v18M15 3v18M3 9h18M3 15h18', four: 'M3 4h18v16H3zM8 9h.01M12 9h.01M16 9h.01M8 14h.01M12 14h.01M16 14h.01',
  pool: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', hockey: 'M4 3l7 13h9v3H9L2 5M15 13h5',
  dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01', pets: 'M5 4l4 3h6l4-3v9a7 7 0 0 1-14 0zM9.5 12h.01M14.5 12h.01M11 15.5l1 .8 1-.8',
  upper: 'M3 20h5v-5h5v-5h5V5h3M16 3h5v5', cellar: 'M3 4h5v5h5v5h5v5h3M16 21h5v-5', shop: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  wardrobe: 'M12 6a2 2 0 1 1 2 2c-1 0-2 1-2 2l9 6H3l9-6', days: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3v3H8z', visits: 'M6 3h12v18H6zM14 12h.01M3 21h18',
  friends: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M17 5a3 3 0 0 1 0 6M18 14c2.4.6 3.5 2.5 3.5 6',
  invite: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M18 8v6M15 11h6', aura: 'M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3z',
  given: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', age: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  explorer: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z', critic: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  host: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5', vip: 'M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16M15 4l-3 16', all_games: 'M4 18h16l1-10-5 4-4-7-4 7-5-4z',
  clean: 'M4 20l7-7M14 4l6 6-5 5-6-6zM3 21h4', maze: 'M3 3h18v18H3zM3 9h12M9 15h12M9 9v6', finds: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  stars: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', secret: 'M6 4h12l-6 8zM12 12v7M8 20h8M18 2l1 2 2 1-2 1-1 2-1-2-2-1 2-1z',
  plumber: 'M4 8h10a4 4 0 0 1 0 8h-3M4 8v8M14 12h6M7 8V5h4v3',
  raider: 'M5 21V4h9v17M5 21h14M10 12h.01M16 9l4 3-4 3M20 12h-7', raid_veteran: 'M12 3l7 4v5c0 4-3 7-7 9-4-2-7-5-7-9V7zM12 8l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z', duelist: 'M4 20l9-9M13 11l3-7 4 4-7 3zM3 21h4',
  chest: 'M3 10h18v10H3zM3 10a9 5 0 0 1 18 0M11 13h2v3h-2z', stash: 'M5 10l2-6 3 4h4l3-4 2 6v5a7 5 0 0 1-14 0zM9 13h.01M15 13h.01', flip: 'M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3', pantry: 'M5 3h14v18H5zM5 9h14M5 15h14', all_round: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
};
/** Higher steps glow warmer: bronze, silver, gold, then cherry for the rarest. */
const TIER = ['bg-gold/30 text-wood', 'bg-[#e8c9a5] text-[#7a4a1f]', 'bg-[#dfe3e8] text-[#4a5563]', 'bg-gold text-wood', 'bg-cherry text-white', 'bg-wood text-gold'];
const tone = (a: Achievement) => (a.got ? TIER[Math.min(a.tier, TIER.length - 1)] : 'bg-wood/8 text-wood/35');

export const AchIcon = ({ a, size = 'size-12' }: { a: Achievement; size?: string }) => (
  <span className={`grid shrink-0 place-items-center rounded-2xl ${size} ${tone(a)}`} aria-hidden>
    <svg viewBox="0 0 24 24" className="size-[58%]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={PICTURE[a.icon] ?? PICTURE.aura} /></svg>
  </span>
);

/** Every achievement as cards, two to a row: picture, name, what to do, and how far along. */
export function AchievementGrid({ list }: { list: Achievement[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2" aria-label="Досягнення">
      {list.map((a) => (
        <li key={a.id} className={`grid content-start justify-items-center gap-1.5 rounded-2xl border p-3 text-center ${a.got ? 'border-gold/60 bg-white' : 'border-wood/10 bg-cream-2/60'}`} aria-label={`${a.title}: ${a.got ? 'отримано' : `${a.have} з ${a.need}`}`}>
          <AchIcon a={a} size="size-14" />
          <b className={`text-sm font-black leading-tight ${a.got ? '' : 'text-wood/60'}`}>{a.title}</b>
          <span className="text-xs leading-snug text-wood/70">{a.text}</span>
          {a.got ? <span className="text-xs font-black text-emerald-700">Отримано</span> : (
            <span className="mt-auto grid w-full gap-1">
              <span className="h-1.5 overflow-hidden rounded-full bg-wood/10"><i className="block h-full rounded-full bg-gold" style={{ width: `${(a.have / a.need) * 100}%` }} /></span>
              <span className="text-[11px] font-bold tabular-nums text-wood/60">{a.have} / {a.need}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Over everything else, whatever the frame around the caller: a card, a book page. */
export const OnTop = ({ children }: { children: ReactNode }) => createPortal(<div className="fixed inset-0 z-50">{children}</div>, document.body);

/** How the level is made, with this player's own numbers. */
export function LevelInfo({ stats, onClose }: { stats: PlayerStats; onClose: () => void }) {
  const got = achievements(stats).filter((a) => a.got).length, xp = xpOf(stats), lv = levelOf(xp);
  const rows: [string, string, number][] = [['Досягнення', `${got} × 20`, got * 20], ['Дні в барі', `${stats.days} × 10`, stats.days * 10], ['Аура', `${stats.aura} × 2`, stats.aura * 2]];
  return (
    <Modal title="Як рахується рівень" onClose={onClose}>
      <p className="text-sm">Рівень росте з досвідом. Досвід дають три речі:</p>
      <dl className="mt-3 grid gap-1.5">
        {rows.map(([k, how, n]) => <div key={k} className="flex items-center justify-between gap-3 rounded-xl bg-cream-2 px-3 py-2.5"><dt className="font-bold">{k} <span className="text-sm font-semibold text-wood/60">{how}</span></dt><dd className="font-black tabular-nums">{n}</dd></div>)}
        <div className="flex items-center justify-between gap-3 px-3 pt-1"><dt className="font-black">Разом</dt><dd className="text-lg font-black tabular-nums">{xp}</dd></div>
      </dl>
      <p className="mt-4 text-sm">Рівень 2 — від {XP_FOR(2)} досвіду, 3 — від {XP_FOR(3)}, 4 — від {XP_FOR(4)}: кожен наступний крок ширший. До рівня {lv.level + 1} лишилося {lv.to - xp}.</p>
      <h3 className="mt-4 text-xs font-black uppercase tracking-[0.16em] text-wood/55">Звання</h3>
      <ul className="mt-2 grid grid-cols-2 gap-1.5 text-sm">{LEVEL_TITLES.map(([n, t]) => <li key={n} className={`rounded-xl px-3 py-2 ${levelTitle(lv.level) === t ? 'bg-gold/40 font-black' : 'bg-cream-2'}`}><b>{n}+</b> {t}</li>)}</ul>
      <button className="btn btn-primary mt-4 min-h-11 w-full" onClick={onClose}>Зрозуміло</button>
    </Modal>
  );
}

/** All achievements on a page of their own. */
export function AchievementsPage({ stats, nick, onClose }: { stats: PlayerStats; nick?: string; onClose: () => void }) {
  const list = achievements(stats), got = list.filter((a) => a.got).length, [show, setShow] = useState<'all' | 'got' | 'raid'>('all'), shown = show === 'got' ? list.filter((a) => a.got) : show === 'raid' ? list.filter((a) => RAID_ACHIEVEMENTS.includes(a.id)) : list;
  return (
    <Screen title={nick ? `Досягнення: ${nick}` : 'Досягнення'} onClose={onClose} max={640}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <b className="text-lg font-black tabular-nums">{got} з {ACHIEVEMENT_COUNT}</b>
        <div role="group" aria-label="Показати" className="flex flex-wrap justify-end gap-1.5">
          {([['all', 'Усі'], ['got', 'Отримані'], ['raid', 'Рейд']] as const).map(([k, t]) => <button key={k} className="chip min-h-11" aria-pressed={show === k} onClick={() => setShow(k)}>{t}</button>)}
        </div>
      </div>
      {show === 'got' && !got ? <p className="rounded-2xl bg-cream-2 p-4 text-center text-sm font-semibold text-wood/70">Ще жодного. Почніть із коктейлю в барі.</p> : <AchievementGrid list={shown} />}
    </Screen>
  );
}

/** Level, roles and the best achievements on a profile; the rest opens on demand. */
export function Ranks({ stats, nick }: { stats: PlayerStats; nick?: string }) {
  const [open, setOpen] = useState<'level' | 'all' | null>(null), xp = xpOf(stats), lv = levelOf(xp), list = achievements(stats), top = topAchievements(list, 6), got = list.filter((a) => a.got).length, badges = badgesOf(stats);
  const part = Math.round(((xp - lv.from) / (lv.to - lv.from)) * 100);
  return (
    <section aria-label="Рівень і досягнення" className="mt-4 grid gap-3">
      <div className="rounded-2xl bg-cream-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <b className="text-lg font-black">Рівень {lv.level} <span className="text-sm font-bold text-wood/70">· {levelTitle(lv.level)}</span></b>
          <button className="grid size-11 place-items-center rounded-full text-wood/70 hover:bg-wood/10 hover:text-wood active:scale-95" aria-label="Як рахується рівень" onClick={() => setOpen('level')}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5h.01" /></svg>
          </button>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-wood/10" role="progressbar" aria-label="До наступного рівня" aria-valuemin={0} aria-valuemax={100} aria-valuenow={part}><i className="block h-full rounded-full bg-gold" style={{ width: `${part}%` }} /></div>
        <p className="mt-1 text-xs font-semibold text-wood/60">{xp} з {lv.to} досвіду до рівня {lv.level + 1}</p>
      </div>
      {!!badges.length && <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Ролі">{badges.map((id) => <li key={id} title={BADGES[id].text} className={`rounded-full px-3 py-1 text-xs font-black ${id === 'admin' ? 'bg-wood text-white' : id === 'vip' ? 'bg-cherry text-white' : id === 'newcomer' ? 'bg-emerald-700 text-white' : 'border border-wood/20 bg-gold/20 text-wood'}`}>{BADGES[id].label}</li>)}</ul>}
      <div>
        <h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Найкращі досягнення</h3>
        {top.length ? <ul className="mt-2 grid grid-cols-3 gap-2">{top.map((a) => <li key={a.id} className="grid justify-items-center gap-1 text-center" title={a.text}><AchIcon a={a} /><span className="text-[11px] font-extrabold leading-tight">{a.title}</span></li>)}</ul>
          : <p className="mt-1 text-sm font-semibold text-wood/60">Ще жодного.</p>}
        <button className="btn btn-ghost mt-3 min-h-11 w-full justify-between" onClick={() => setOpen('all')}><span>Усі досягнення</span><span className="tabular-nums">{got} з {ACHIEVEMENT_COUNT} ›</span></button>
      </div>
      {open === 'level' && <OnTop><LevelInfo stats={stats} onClose={() => setOpen(null)} /></OnTop>}
      {open === 'all' && <OnTop><AchievementsPage stats={stats} nick={nick} onClose={() => setOpen(null)} /></OnTop>}
    </section>
  );
}
