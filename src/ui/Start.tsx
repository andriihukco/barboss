import { useState } from 'react';
import type { Appearance } from '../models/look';
import type { Passport as Details } from '../models/profile';
import { Passport } from './Passport';
import type { Inviter } from '../net/invite';
import { InviteBanner } from './InviteBanner';
import { Shot } from './Shot';
import { MailIcon, TelegramButton } from './TelegramLink';

const ABOUT: [string, string][] = [
  ['Твій герой', 'Одяг, зачіска й улюбленець. Ім’я бачать усі.'],
  ['Живий бар', 'Коктейлі, танці й знайомства в реальному часі.'],
  ['Караоке та ігри', 'Пісні зі словами, кубики й армрестлінг.'],
  ['Дбай про себе', 'Спрага, енергія й настрій. Гроші вигадані.'],
];

/** The hero this device already has, shown as a badge. `saved` is true once Telegram or an e-mail is linked. */
export interface Badge { /** The hero has no hobbies, character, age or city yet: entering asks for them first. */ incomplete?: boolean; look: Appearance; nick: string; aura: number; saved: boolean; /** The ID card shown to a signed-in player instead of the full first screen. */ passport?: Details; telegram?: string | null }

/**
 * The first screen. One column that scrolls when the window is short, so nothing is cut off.
 * Someone with a hero sees the badge first; someone new sees the way to make one. Both can come back by e-mail.
 * A saved hero (Telegram or e-mail linked) sees only the ID card, the way in and the way out.
 */
export function Start({ badge, inviter = null, busy = false, error = '', elsewhere = null, onEnter, onCreate, onNewGuest, onSignIn, telegram, onSave, onLogout }: {
  badge: Badge | null; /** Who sent the friend link that was opened, if any. */ inviter?: Inviter | null; busy?: boolean; error?: string; /** The hero is in the bar on another device (`open`), or another device just took it from this one (`taken`): entering here takes control. */ elsewhere?: 'open' | 'taken' | null; /** Present when the server has a Telegram login bot: the t.me link, whether the page waits for Telegram, and the tap. */ telegram?: { href: string | null; waiting: boolean; onOpen: () => void }; onEnter: () => void; onCreate: () => void; onNewGuest: () => void; onSignIn: () => void; onSave: () => void; onLogout: () => void;
}) {
  const [sure, setSure] = useState(false);
  const enterLabel = (b: Badge) => (busy ? 'Заходимо…' : elsewhere ? 'Взяти керування тут' : b.incomplete ? `Завершити героя ${b.nick}` : `Увійти як ${b.nick}`);
  const away = elsewhere && <p role="status" className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-center text-sm font-bold">{elsewhere === 'taken' ? 'Гру відкрили на іншому пристрої. Тут її закрито.' : 'Ваш герой уже в барі на іншому пристрої. Там гру буде закрито.'}</p>;
  if (badge?.saved && badge.passport) return (
    <aside className="absolute inset-0 z-10 overflow-y-auto overscroll-contain bg-gradient-to-t from-[#171310]/95 via-[#171310]/70 to-[#171310]/20 text-cream lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[min(420px,36vw)] lg:border-l lg:border-white/15 lg:bg-[#171310]/90 lg:backdrop-blur-xl">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-end gap-4 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] lg:justify-center lg:px-8 lg:py-8">
        <h1 className="mx-auto w-[min(14rem,60vw)]"><img src="/logo-barboss.webp" width={1000} height={352} alt="BarBoss" className="w-full drop-shadow-[0_0_24px_rgba(28,140,255,.35)]" /></h1>
        {inviter && <InviteBanner inviter={inviter} dark />}
        <section aria-label="Твоє посвідчення" className="text-wood"><Passport look={{ ...badge.look, name: badge.nick }} passport={badge.passport} telegram={badge.telegram ?? null} /></section>
        {away}
        <div className="grid gap-2">
          <button className="btn btn-primary !min-h-14 text-lg" disabled={busy} onClick={onEnter}>{enterLabel(badge)}</button>
          <button className="btn btn-ghost !min-h-12" disabled={busy} onClick={onLogout}>Вийти з акаунта</button>
        </div>
        {error && <p role="alert" className="text-center text-sm font-bold text-[#ff8a8a]">{error}</p>}
      </div>
    </aside>
  );
  return (
    <aside className="absolute inset-0 z-10 overflow-y-auto overscroll-contain bg-gradient-to-t from-[#171310]/95 via-[#171310]/70 to-[#171310]/20 text-cream lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[min(420px,36vw)] lg:border-l lg:border-white/15 lg:bg-[#171310]/90 lg:backdrop-blur-xl">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-end gap-4 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] lg:justify-center lg:px-8 lg:py-8">
        <h1 className="mx-auto w-[min(17rem,70vw)] lg:w-[min(20rem,100%)]"><img src="/logo-barboss.webp" width={1000} height={352} alt="BarBoss" className="w-full drop-shadow-[0_0_24px_rgba(28,140,255,.35)]" /></h1>
        <p className="text-center text-sm font-bold opacity-90 md:text-base">Український онлайн-бар для живих зустрічей, музики та вечорів із друзями.</p>

        {inviter && <InviteBanner inviter={inviter} dark />}

        {badge && (
          <section aria-label="Твій герой" className="flex items-center gap-3 rounded-2xl border border-[#e2a93b]/40 bg-white/[0.07] p-3">
            <Shot of={{ look: badge.look, frame: 'face' }} className="size-16 shrink-0 rounded-full bg-gradient-to-br from-[#f3d9b8] to-[#b3123d]/30 p-1" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-lg font-black">{badge.nick}</div>
              <div className="text-xs font-bold text-[#f1c86b]">✦ {badge.aura} аури</div>
              {badge.saved ? <div className="text-xs font-semibold text-cream/65">Героя збережено. Його можна повернути</div> : <button className="text-left text-xs font-bold text-[#f1c86b] underline underline-offset-2" onClick={onSave}>Не збережено. Прив’язати пошту</button>}
            </div>
          </section>
        )}

        {badge && away}
        <div className="grid gap-2">
          {badge
            ? <button className="btn btn-primary !min-h-14 text-lg" disabled={busy} onClick={onEnter}>{enterLabel(badge)}</button>
            : <button className="btn btn-primary !min-h-14 text-lg" disabled={busy} onClick={onCreate}>Створити героя й зайти</button>}
          <p className="mt-1 text-center text-xs font-extrabold uppercase tracking-wider text-cream/60">Вже є герой? Увійти через</p>
          <div className={`grid gap-2 ${telegram ? 'grid-cols-2' : ''}`}>
            {telegram && <TelegramButton label={telegram.waiting ? 'Чекаємо підтвердження в Telegram' : 'Увійти через Telegram'} href={telegram.href} busy={telegram.waiting} disabled={busy} onOpen={telegram.onOpen}>{telegram.waiting ? 'Чекаємо…' : 'Telegram'}</TelegramButton>}
            <button className="btn btn-ghost !min-h-12 !inline-flex items-center justify-center gap-2 leading-none" disabled={busy} aria-label="Увійти поштою" onClick={onSignIn}><MailIcon />Пошта</button>
          </div>
          {badge && !sure && <button className="btn btn-ghost !min-h-12" disabled={busy} onClick={() => (badge.saved ? onNewGuest() : setSure(true))}>Новий гість</button>}
          {badge && sure && (
            <div role="alertdialog" aria-label="Новий гість" className="rounded-2xl border border-cherry/60 bg-cherry/10 p-3 text-sm">
              <p className="font-bold">Героя {badge.nick} без пошти не можна буде повернути: гроші й одяг зникнуть.</p>
              <div className="mt-2 grid grid-cols-2 gap-2"><button className="btn btn-ghost !min-h-11" onClick={() => setSure(false)}>Лишитися</button><button className="btn btn-primary !min-h-11" disabled={busy} onClick={onNewGuest}>Так, новий</button></div>
            </div>
          )}
          {badge?.saved && <button className="text-center text-sm font-bold text-cream/70 underline underline-offset-2" disabled={busy} onClick={onLogout}>Вийти з акаунта</button>}
        </div>
        {error && <p role="alert" className="text-center text-sm font-bold text-[#ff8a8a]">{error}</p>}

        <ul className="grid grid-cols-2 gap-2 max-[900px]:hidden [@media(max-height:760px)]:hidden" aria-label="Про бар">
          {ABOUT.map(([title, detail]) => <li key={title} className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5"><h2 className="text-sm font-extrabold">{title}</h2><p className="mt-0.5 text-xs leading-snug text-cream/70">{detail}</p></li>)}
        </ul>
        <p className="text-center text-xs leading-relaxed text-cream/55">18+. Мікрофон не потрібен. Без нього ти слухаєш, а говорити можна вже в барі. Гроші в грі вигадані.</p>
      </div>
    </aside>
  );
}
