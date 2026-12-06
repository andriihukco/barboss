import { useEffect, useState } from 'react';
import { api } from './api';

function Christmas({ onError }: { onError: (message: string) => void }) {
  const [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { void api.theme().then((t) => setOn(t.christmas)).catch(() => onError('Не вдалося прочитати тему')); }, [onError]);
  if (on === null) return <p className="font-bold">Завантажую…</p>;
  const flip = () => { setBusy(true); onError(''); api.setTheme(!on).then((t) => setOn(t.christmas)).catch((e: Error) => onError(e.message)).finally(() => setBusy(false)); };
  return (
    <section className="grid max-w-xl gap-3">
      <h2 className="text-xl font-black">Різдвяна тема</h2>
      <p className="font-bold text-wood/80">Сніг надворі, ялинки й гірлянди в залах. У гравців, що зараз у грі, сторінка перезавантажиться сама.</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lg font-extrabold"><input type="checkbox" className="h-6 w-6 shrink-0" checked={on} disabled={busy} onChange={flip} />{on ? 'Різдво увімкнено' : 'Різдво вимкнено'}</label>
    </section>
  );
}


/** Modes of the world the admin can switch, one card each. They change the bar for every player at once. */
export function Events({ onError }: { onError: (message: string) => void }) {
  return (
    <section className="grid gap-4">
      <article className="rounded-xl border border-wood/20 p-4"><Christmas onError={onError} /></article>
    </section>
  );
}
