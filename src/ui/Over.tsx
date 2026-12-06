import { useEffect } from 'react';
import { MEDICINE } from '../game/content';
import { HITS } from '../game/hits';
import { summarize, type Run } from '../game/stats';
import type { Medicine } from '../game/content';
import type { Profile } from '../net/store';

const GAMES: Record<string, string> = { ttt: 'Хрестики-нулики', four: 'Чотири в ряд', pool: 'Більярд', hockey: 'Аерохокей', dice: 'Кості', catch: 'Вишнепад', snake: 'Змійка', pinball: 'Пінбол', karaoke: 'Караоке', duel: 'Дуелі' };
const CAUSE = { car: 'Вас збила машина', health: 'Здоров’я закінчилося' } as const;

/** While the film plays the screen is clean: only a way to skip it, and the fade to white at the end. */
export function Dying({ fade, onSkip }: { fade: boolean; onSkip: () => void }) {
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') onSkip(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onSkip]);
  return (
    <div className="pointer-events-none absolute inset-0 z-40" aria-live="polite">
      <div className="absolute inset-0 bg-white transition-opacity duration-[1800ms]" style={{ opacity: fade ? 0.85 : 0 }} />
      <button className="btn btn-ghost pointer-events-auto absolute bottom-5 right-5 !bg-black/40 !text-white" onClick={onSkip}>Пропустити</button>
    </div>
  );
}

/** Last chance: the organ has failed and a few seconds remain, so medicine works here and now, straight from the wallet. */
export function LastChance({ seconds, profile, busy, onTake }: { seconds: number; profile: Profile; busy: boolean; onTake: (m: Medicine) => void }) {
  return (
    <div role="alert" className="panel absolute left-1/2 top-24 z-40 w-[min(92vw,420px)] -translate-x-1/2 border-2 border-[#c2341f] p-3 text-center md:top-20">
      <div className="text-lg font-black text-[#c2341f]">Орган відмовляє! Ще {seconds} с</div>
      <p className="mb-2 text-sm font-bold">Прийміть ліки негайно, поки не пізно</p>
      <div className="grid grid-cols-2 gap-2">{MEDICINE.map((m) => <button key={m.id} className="btn btn-primary" disabled={busy || profile.wallet < m.price} onClick={() => onTake(m)}>{m.name}<small className="block text-[12px] font-bold opacity-90">{m.price} ₴</small></button>)}</div>
    </div>
  );
}

const Tile = ({ label, value, note }: { label: string; value: string; note?: string }) => <div className="rounded-xl bg-cream-2 p-2.5 text-center leading-tight"><div className="text-[13px] font-extrabold text-wood/70">{label}</div><b className="text-xl font-black">{value}</b>{note && <div className="text-xs font-bold text-wood/60">{note}</div>}</div>;
const Table = ({ title, rows }: { title: string; rows: [string, string, string?][] }) => rows.length ? (
  <section className="mt-3"><h3 className="mb-1 text-sm font-extrabold">{title}</h3>
    <ul className="rounded-xl bg-cream-2 p-1.5 text-sm">{rows.map(([a, b, c]) => <li key={a} className="flex justify-between gap-3 px-1.5 py-0.5"><span className="min-w-0 truncate">{a}</span><span className="shrink-0 font-extrabold">{b}{c ? ` · ${c}` : ''}</span></li>)}</ul></section>
) : null;

/** What the life was made of: time, money, drinks, songs, smoke, games and distance. */
export function Summary({ cause, run, onAgain }: { cause: 'car' | 'health'; run: Run; onAgain: () => void }) {
  const s = summarize(run), g = s.groups, games = Object.entries(run.games).sort((a, b) => b[1] - a[1]), sum = (l: [string, number, number][]) => l.reduce((t, x) => t + x[2], 0);
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/55 p-3">
      <section role="dialog" aria-label="Підсумки гри" className="panel scroll-y max-h-[92dvh] w-full max-w-[560px] overflow-y-auto p-4">
        <p className="text-center text-sm font-extrabold uppercase tracking-wide text-wood/70">Гру завершено</p>
        <h2 className="mb-3 text-center text-2xl font-black">{CAUSE[cause]}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Tile label="Прожито" value={`${s.minutes} хв`} />
          <Tile label="Витрачено" value={`${s.spent} ₴`} note={`Зароблено ${run.earned} ₴`} />
          <Tile label="Коктейлів" value={String(s.cocktails)} note={`на ${sum(g.drinks)} ₴`} />
          <Tile label="Пісень" value={String(s.songsTotal)} note={`${s.songs.length} різних`} />
          <Tile label="Цигарок" value={String(run.cigs)} />
          <Tile label="Пройдено" value={`${Math.round(run.metres)} м`} />
        </div>
        <Table title="Скільки коктейлів і на яку суму" rows={g.drinks.map(([n, c, m]) => [n, `${c} шт.`, `${m} ₴`])} />
        <Table title="Автомат і сигарети" rows={g.shop.map(([n, c, m]) => [n, `${c} шт.`, `${m} ₴`])} />
        <Table title="Аптека" rows={g.medicine.map(([n, c, m]) => [n, `${c} шт.`, `${m} ₴`])} />
        <Table title="Найчастіші пісні" rows={s.songs.slice(0, 6).map(([n, c]) => [`${HITS[n - 1]?.title ?? '?'}, ${HITS[n - 1]?.artist ?? ''}`, `${c} раз.`])} />
        <Table title="Ігри" rows={games.map(([k, c]) => [GAMES[k] ?? k, `${c} раз.`])} />
        {run.topped > 0 && <p className="mt-3 text-center text-sm font-bold text-wood/70">Поповнено в банкоматі: {run.topped} ₴</p>}
        <button className="btn btn-primary mt-4 w-full" onClick={onAgain}>Грати знову</button>
      </section>
    </div>
  );
}
