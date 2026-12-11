import { useEffect, useState } from 'react';
import { cleanLinks } from '../game/tv';
import { api } from './api';

/** What the television in the lounge shows. */
export function TvAdmin({ onError }: { onError: (message: string) => void }) {
  const [text, setText] = useState<string | null>(null), [enabled, setEnabled] = useState(true), [busy, setBusy] = useState(false), [saved, setSaved] = useState('');
  useEffect(() => { void api.tv().then((tv) => { setText(tv.links.join('\n')); setEnabled(tv.enabled); }).catch((e: Error) => onError(e.message)); }, [onError]);
  if (text === null) return <p className="font-bold">Завантажую…</p>;
  const lines = text.split('\n').filter((l) => l.trim()), good = cleanLinks(lines).length;
  const save = () => {
    setBusy(true); setSaved(''); onError('');
    api.setTv({ enabled, links: lines }).then((tv) => { setText(tv.links.join('\n')); setSaved(`Збережено посилань: ${tv.links.length}`); }).catch((e: Error) => onError(e.message)).finally(() => setBusy(false));
  };
  return (
    <section className="grid max-w-xl gap-3">
      <h2 className="text-xl font-black">Телевізор у лаунжі</h2>
      <p className="font-bold text-wood/80">Вставте посилання на плейлисти YouTube або на окремі ролики, по одному в рядку. Телевізор у лаунжі працює як музичний автомат: один ефір для всіх, ролики йдуть по колу в цьому порядку, а гості бачать однакову мить. Зміна посилань запускає ефір спочатку.</p>
      <label className="text-sm font-extrabold">Посилання
        <textarea className="field mt-1 w-full font-mono text-sm" rows={10} value={text} onChange={(e) => { setText(e.target.value); setSaved(''); }} placeholder="https://www.youtube.com/playlist?list=…" />
      </label>
      {lines.length > good && <p role="alert" className="font-bold text-cherry">Рядків, які не буде збережено: {lines.length - good}. Приймаються тільки різні посилання YouTube.</p>}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lg font-extrabold"><input type="checkbox" className="h-6 w-6 shrink-0" checked={enabled} onChange={(e) => { setEnabled(e.target.checked); setSaved(''); }} />Телевізор увімкнений</label>
      <button className="btn btn-primary justify-self-start" disabled={busy} onClick={save}>{busy ? 'Зберігаю…' : 'Зберегти'}</button>
      <p role="status" className="font-bold">{saved}</p>
    </section>
  );
}
