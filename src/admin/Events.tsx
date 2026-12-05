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
      <p className="font-bold text-wood/80">Надворі іде сніг, тротуари, парк і дерева під снігом, квітів немає. У залах ялинки й гірлянди. Гравці у залах бачать зміну за кілька секунд: сторінка перезавантажується сама.</p>
      <label className="flex items-center gap-3 text-lg font-extrabold"><input type="checkbox" className="h-6 w-6" checked={on} disabled={busy} onChange={flip} />{on ? 'Різдво увімкнено' : 'Різдво вимкнено'}</label>
    </section>
  );
}


/** Every mode of the world that the admin can switch lives here. Each one is a card with its own switch. */
export function Events({ onError }: { onError: (message: string) => void }) {
  return (
    <section className="grid gap-4">
      <p className="max-w-2xl font-bold text-wood/80">Події змінюють вигляд і правила світу для всіх гравців одразу. Нові режими з’являтимуться тут окремими картками.</p>
      <article className="rounded-xl border border-wood/20 p-4"><Christmas onError={onError} /></article>
    </section>
  );
}
