import { useEffect, useRef, useState, type ReactNode } from 'react';

/** What a friend is told when the link they opened does not work. */
export const JOIN_NO = {
  gone: ['Запрошення вже не діє', 'Посилання діє 10 хвилин, поки автор у грі. Попросіть надіслати нове.'],
  busy: ['Автор зараз грає', 'Дочекайтеся, поки він закінчить, або попросіть нове посилання.'],
  self: ['Це ваше посилання', 'Надішліть його другові: він має відкрити його сам.'],
  mine: ['Ви вже в іншій грі', 'Вийдіть із неї й відкрийте посилання ще раз.'],
} as const;

/**
 * The link of a game or of the bar, the same everywhere: shown in full, one key to copy it, one to send it on, and a line that says what happened.
 * `url` is null while the link is being made; `failed` says it could not be (with `onRetry`). `slots` shows who is at the table and who is still missing.
 */
export function InviteLink({ url, text, hint, slots, failed, onRetry, telegram, onCopied, children }: { url: string | null; /** What a messenger shows next to the link. */ text: string; hint?: string; slots?: { n: number; max: number }; failed?: boolean; onRetry?: () => void; /** Also offers the link as a Telegram message. */ telegram?: boolean; onCopied?: () => void; children?: ReactNode }) {
  const [said, setSaid] = useState<'copied' | 'failed' | null>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!said) return; const k = setTimeout(() => setSaid(null), 3000); return () => clearTimeout(k); }, [said]);
  const copy = () => navigator.clipboard.writeText(url!).then(() => { setSaid('copied'); onCopied?.(); }, () => { setSaid('failed'); field.current?.select(); });
  const share = () => { if (navigator.share) void navigator.share({ title: 'BarBoss', text, url: url! }).catch(() => undefined); else void copy(); };
  const tg = url ? `https://t.me/share/url?${new URLSearchParams({ url, text })}` : '';
  return (
    <div className="invite-link text-left">
      {hint && <p className="mb-2 text-sm font-semibold">{hint}</p>}
      {failed ? <div role="alert"><p className="mb-2 text-sm font-bold text-cherry">Не вдалося створити посилання</p>{onRetry && <button className="btn btn-ghost w-full" onClick={onRetry}>Спробувати ще раз</button>}</div>
        : !url ? <p className="text-sm font-bold" role="status" aria-busy="true">Створюємо посилання…</p>
          : <>
            <div className="flex items-center gap-2 rounded-xl border border-wood/20 bg-cream-2 p-2">
              <input ref={field} readOnly value={url} aria-label="Посилання" onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none" />
              <button className="btn btn-primary" onClick={() => void copy()}>{said === 'copied' ? 'Готово' : 'Копіювати'}</button>
            </div>
            <div className={`mt-2 grid gap-2 ${telegram ? 'grid-cols-2' : ''}`}>
              {telegram && <a className="btn btn-ghost text-center" href={tg} target="_blank" rel="noopener noreferrer">Telegram</a>}
              <button className="btn btn-ghost" onClick={share}>Поділитися…</button>
            </div>
            <p className="mt-2 min-h-5 text-sm font-bold" role="status" aria-live="polite" data-said={said}>{said === 'copied' ? 'Посилання скопійовано' : said === 'failed' ? 'Не вдалося скопіювати. Виділіть посилання й скопіюйте вручну' : ''}</p>
          </>}
      {slots && !failed && <p className="mt-1 text-sm font-bold" role="status">{`Гравців ${slots.n} з ${slots.max}. ${slots.n >= slots.max ? 'Усі на місці' : `Чекаємо ще ${slots.max - slots.n}`}`}</p>}
      {children}
    </div>
  );
}
