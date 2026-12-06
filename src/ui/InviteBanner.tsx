import type { Inviter } from '../net/invite';
import { invitePills } from './inviteArt';
import { Shot } from './Shot';

/** Who sent a friend link: their hero, their name and a few numbers as pills. `dark` is for the first screen, the plain one for panels. */
export function InviteBanner({ inviter, dark = false, title = 'запрошує тебе у BarBoss' }: { inviter: Inviter; dark?: boolean; title?: string }) {
  return (
    <section aria-label="Запрошення" className={`flex items-center gap-3 rounded-2xl border p-3 ${dark ? 'border-[#e2a93b]/40 bg-white/[0.07] text-cream' : 'border-wood/15 bg-cream-2 text-wood'}`}>
      <Shot of={{ look: inviter.appearance, frame: 'outfit' }} className="h-28 w-20 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xl font-black leading-tight">{inviter.nick}</div>
        <p className={`text-sm font-bold ${dark ? 'text-cream/75' : 'text-wood/70'}`}>{title}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">{invitePills(inviter).map((p, i) => <li key={p} className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${i === 0 ? 'bg-[#e2a93b] text-[#1a1a1c]' : dark ? 'bg-white/15 text-cream' : 'bg-wood/10 text-wood'}`}>{p}</li>)}</ul>
      </div>
    </section>
  );
}
