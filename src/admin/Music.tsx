import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isSynced, parseLrc, plainRows, spread, toLrc } from '../game/lrc';
import { findLyrics } from '../ui/lyrics';
import { api, type Track, type TrackFacts } from './api';

const CATEGORIES = ['Поп', 'Рок', 'Фольк', 'Хіп-хоп', 'Танцювальна', 'Балада', 'Інді', 'Електроніка', 'Різдвяна', 'Інше'];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const EMPTY: TrackFacts = { title: '', artist: '', year: null, country: 'Україна', category: '', for_jukebox: true, for_karaoke: true, enabled: true };
const factsOf = (t: Track): TrackFacts => ({ title: t.title, artist: t.artist, year: t.year, country: t.country, category: t.category, for_jukebox: t.for_jukebox, for_karaoke: t.for_karaoke, enabled: t.enabled });
/** "Artist - Title.mp3" into its two halves; a file name with no dash is all title. */
const fromName = (name: string): Pick<TrackFacts, 'title' | 'artist'> => {
  const base = name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ').trim(), at = base.indexOf(' - ');
  return at > 0 ? { artist: base.slice(0, at).trim(), title: base.slice(at + 3).trim() } : { artist: '', title: base };
};
/** How long a file plays, read by the browser itself. */
const lengthOf = (file: File) => new Promise<number>((ok) => {
  const url = URL.createObjectURL(file), a = new Audio(url), done = (n: number) => { URL.revokeObjectURL(url); ok(n); };
  a.addEventListener('loadedmetadata', () => done(Number.isFinite(a.duration) ? a.duration : 0), { once: true }); a.addEventListener('error', () => done(0), { once: true });
});

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="grid gap-1 text-sm font-extrabold">{label}{children}</label>;

/** The facts of one song, as a form. */
function Facts({ value, onChange }: { value: TrackFacts; onChange: (f: TrackFacts) => void }) {
  const set = (p: Partial<TrackFacts>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Назва"><input className="field" required maxLength={120} value={value.title} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="Виконавець"><input className="field" maxLength={120} value={value.artist} onChange={(e) => set({ artist: e.target.value })} /></Field>
      <Field label="Рік"><input className="field" inputMode="numeric" min={1900} max={2100} type="number" value={value.year ?? ''} onChange={(e) => set({ year: e.target.value ? Number(e.target.value) : null })} /></Field>
      <Field label="Країна"><input className="field" maxLength={60} value={value.country} onChange={(e) => set({ country: e.target.value })} /></Field>
      <Field label="Категорія"><input className="field" maxLength={40} list="music-categories" value={value.category} onChange={(e) => set({ category: e.target.value })} /></Field>
      <fieldset className="flex flex-wrap items-end gap-x-4 gap-y-2 pb-1"><legend className="sr-only">Де грає</legend>
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5" checked={value.for_jukebox} onChange={(e) => set({ for_jukebox: e.target.checked })} />Музичний автомат</label>
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5" checked={value.for_karaoke} onChange={(e) => set({ for_karaoke: e.target.checked })} />Караоке</label>
      </fieldset>
    </div>
  );
}

/** Tapping the words onto the song: the song plays, and each tap of the big button stamps the time on the next line. */
function SyncPad({ rows, audio, onDone, onCancel }: { rows: string[]; audio: HTMLAudioElement; onDone: (lrc: string) => void; onCancel: () => void }) {
  const [stamps, setStamps] = useState<number[]>([]);
  const next = stamps.length, LAG = 0.25;
  const tap = useCallback(() => { if (next < rows.length) setStamps((s) => [...s, Math.max(0, audio.currentTime - LAG)]); }, [next, rows.length, audio]);
  const undo = () => { setStamps((s) => s.slice(0, -1)); audio.currentTime = Math.max(0, (stamps[stamps.length - 2] ?? 0) - 1); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' && !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); tap(); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [tap]);
  useEffect(() => { audio.currentTime = 0; void audio.play().catch(() => undefined); return () => audio.pause(); }, [audio]);
  const finished = next >= rows.length;
  return (
    <section className="grid gap-3 rounded-xl border-2 border-wood p-3" aria-label="Розмітка тексту">
      <p className="text-sm font-bold">Пісня грає. Натискайте велику кнопку (або пробіл) у мить, коли починається рядок. Помилилися — «Крок назад».</p>
      <div className="rounded-lg bg-cream-2 p-4 text-center" aria-live="polite">
        <p className="min-h-6 text-sm font-bold text-wood/60">{rows[next - 1] ?? '…'}</p>
        <p className="text-2xl font-black">{finished ? 'Усі рядки розмічено' : rows[next]}</p>
        <p className="min-h-6 text-sm font-bold text-wood/60">{rows[next + 1] ?? ''}</p>
      </div>
      <button className="btn btn-primary !min-h-16 text-xl" disabled={finished} onPointerDown={(e) => { e.preventDefault(); tap(); }}>Рядок {Math.min(next + 1, rows.length)} з {rows.length}</button>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-ghost" disabled={!next} onClick={undo}>Крок назад</button>
        <button className="btn btn-ghost" onClick={() => (audio.paused ? void audio.play() : audio.pause())}>Пауза / далі</button>
        <button className="btn btn-primary" disabled={!finished} onClick={() => onDone(toLrc(rows.map((text, i) => ({ t: stamps[i], text }))))}>Прийняти розмітку</button>
        <button className="chip ml-auto" onClick={onCancel}>Скасувати</button>
      </div>
    </section>
  );
}

/** Words of one song: paste them, fetch them, or set the times; then listen and save. */
function Lyrics({ track, onSaved, onError }: { track: Track; onSaved: () => void; onError: (m: string) => void }) {
  const [text, setText] = useState(track.lyrics), [sync, setSync] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const audio = useRef<HTMLAudioElement>(null), [at, setAt] = useState(0), dirty = text !== track.lyrics;
  const lines = useMemo(() => (isSynced(text) ? parseLrc(text) : []), [text]), rows = useMemo(() => (isSynced(text) ? parseLrc(text).map((l) => l.text) : plainRows(text)), [text]);
  const now = lines.reduce((k, l, i) => (l.t <= at ? i : k), -1);
  const find = async () => {
    setBusy(true); setNote('');
    const r = await findLyrics(track.title, track.artist, track.duration);
    setBusy(false);
    if (!r) return setNote('У LRCLIB цієї пісні немає. Вставте текст самі.');
    setText(r.synced ? toLrc(r.lines) : r.lines.map((l) => l.text).join('\n')); setNote(r.synced ? 'Знайдено текст із часом. Послухайте й перевірте.' : 'Знайдено текст без часу. Розмітьте його тапами або розподіліть рівномірно.');
  };
  const save = () => { setBusy(true); void api.saveTrack(track.id, factsOf(track), { lyrics: text }).then(() => { setNote('Збережено'); onSaved(); }).catch((e: Error) => onError(e.message)).finally(() => setBusy(false)); };
  return (
    <div className="grid gap-3">
      <audio ref={audio} controls preload="metadata" src={`/api/library/${track.id}/audio`} className="w-full" onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
      {sync && audio.current ? <SyncPad rows={rows} audio={audio.current} onCancel={() => setSync(false)} onDone={(lrc) => { setText(lrc); setSync(false); setNote('Розмітку прийнято. Натисніть «Зберегти текст».'); }} /> : (
        <>
          <Field label="Текст пісні (звичайний або LRC з мітками часу [00:12.50])"><textarea className="field min-h-48 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={'Вставте слова: один рядок пісні в одному рядку.\nПорожні рядки й мітки на кшталт [Приспів] ігноруються.'} /></Field>
          <p className="text-sm font-bold text-wood/75">{lines.length ? `Синхронізовано: ${lines.length} рядків.${now >= 0 ? ` Зараз: «${lines[now].text}»` : ''}` : rows.length ? `Звичайний текст: ${rows.length} рядків. Без розмітки слова розподіляються рівномірно за довжиною пісні (${mmss(track.duration)}).` : 'Тексту ще немає: у караоке гравець співатиме без слів.'}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" disabled={busy} onClick={() => void find()}>Знайти в LRCLIB</button>
            <button className="btn btn-ghost" disabled={!rows.length} onClick={() => setSync(true)}>Розмітити тапами</button>
            <button className="btn btn-ghost" disabled={!rows.length || !!lines.length || !track.duration} onClick={() => setText(toLrc(spread(rows, track.duration)))}>Розподілити рівномірно</button>
            <button className="btn btn-ghost" disabled={!lines.length} onClick={() => setText(rows.join('\n'))}>Прибрати час</button>
            <button className="btn btn-primary ml-auto" disabled={busy || !dirty} onClick={save}>Зберегти текст</button>
          </div>
        </>
      )}
      {note && <p role="status" className="text-sm font-bold">{note}</p>}
    </div>
  );
}

function Row({ t, open, onOpen, onChanged, onError }: { t: Track; open: boolean; onOpen: () => void; onChanged: () => void; onError: (m: string) => void }) {
  const [f, setF] = useState(factsOf(t)), [busy, setBusy] = useState(false), dirty = JSON.stringify(f) !== JSON.stringify(factsOf(t));
  useEffect(() => { setF(factsOf(t)); }, [t]);
  const act = (p: Promise<unknown>) => { setBusy(true); void p.then(onChanged).catch((e: Error) => onError(e.message)).finally(() => setBusy(false)); };
  const flip = (p: Partial<TrackFacts>) => { setF({ ...f, ...p }); act(api.saveTrack(t.id, { ...factsOf(t), ...p })); };
  return (
    <li className={`grid gap-3 rounded-xl border p-3 ${t.enabled ? 'border-wood/20' : 'border-wood/10 opacity-70'}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto min-w-0"><b className="block truncate text-lg">{t.title}</b>
          <span className="text-sm font-bold text-wood/70">{[t.artist, t.year, t.country, t.category, mmss(t.duration)].filter(Boolean).join(' · ')}{t.synced ? ' · текст із часом' : t.has_lyrics ? ' · текст без часу' : ' · без тексту'}</span></div>
        <label className="flex items-center gap-1.5 text-sm font-bold"><input type="checkbox" className="h-5 w-5" disabled={busy} checked={t.for_jukebox} onChange={(e) => flip({ for_jukebox: e.target.checked })} />Автомат</label>
        <label className="flex items-center gap-1.5 text-sm font-bold"><input type="checkbox" className="h-5 w-5" disabled={busy} checked={t.for_karaoke} onChange={(e) => flip({ for_karaoke: e.target.checked })} />Караоке</label>
        <label className="flex items-center gap-1.5 text-sm font-bold"><input type="checkbox" className="h-5 w-5" disabled={busy} checked={t.enabled} onChange={(e) => flip({ enabled: e.target.checked })} />Увімкнено</label>
        <button className="btn btn-ghost" aria-expanded={open} onClick={onOpen}>{open ? 'Згорнути' : 'Редагувати'}</button>
      </div>
      {open && (
        <div className="grid gap-4 border-t border-wood/15 pt-3">
          <Facts value={f} onChange={setF} />
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={busy || !dirty || !f.title.trim()} onClick={() => act(api.saveTrack(t.id, f))}>Зберегти дані</button>
            <button className="btn btn-ghost ml-auto" disabled={busy} onClick={() => { if (confirm(`Видалити «${t.title}» разом із файлом? Це не можна скасувати.`)) act(api.removeTrack(t.id)); }}>Видалити пісню</button>
          </div>
          <Lyrics track={t} onSaved={onChanged} onError={onError} />
        </div>
      )}
    </li>
  );
}

function Upload({ onDone, onError }: { onDone: () => void; onError: (m: string) => void }) {
  const [file, setFile] = useState<File | null>(null), [f, setF] = useState(EMPTY), [length, setLength] = useState(0), [busy, setBusy] = useState(false), input = useRef<HTMLInputElement>(null);
  const pick = async (x: File | undefined) => { if (!x) return; setFile(x); setF((o) => ({ ...o, ...fromName(x.name) })); setLength(await lengthOf(x)); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); if (!file) return; onError(''); setBusy(true);
    void api.upload(file, f, length).then(() => { setFile(null); setF(EMPTY); setLength(0); if (input.current) input.current.value = ''; onDone(); }).catch((x: Error) => onError(x.message)).finally(() => setBusy(false));
  };
  return (
    <form className="grid gap-3 rounded-xl border-2 border-dashed border-wood/30 p-3" onSubmit={submit} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}>
      <h3 className="text-lg font-black">Додати пісню</h3>
      <Field label="Аудіофайл (MP3, M4A, OGG, WAV, WebM; до 12 МБ). Можна перетягнути сюди"><input ref={input} className="field" type="file" accept="audio/*" required onChange={(e) => void pick(e.target.files?.[0])} /></Field>
      {file && <>
        <p className="text-sm font-bold text-wood/75">Тривалість: {length ? mmss(length) : 'не вдалося визначити'}. Назву й виконавця взято з імені файлу: поправте, якщо треба.</p>
        <Facts value={f} onChange={setF} />
        <div><button className="btn btn-primary" disabled={busy || !f.title.trim() || file.size > 12_000_000}>{busy ? 'Завантажую…' : 'Додати в бібліотеку'}</button>{file.size > 12_000_000 && <span role="alert" className="ml-3 font-bold text-cherry">Файл завеликий: до 12 МБ</span>}</div>
      </>}
    </form>
  );
}

/** The bar's song library: the same songs play in the music machine and in the karaoke. */
export function Music({ onError }: { onError: (m: string) => void }) {
  const [tracks, setTracks] = useState<Track[] | null>(null), [q, setQ] = useState(''), [cat, setCat] = useState(''), [open, setOpen] = useState<number | null>(null);
  const load = useCallback(() => api.tracks().then(setTracks).catch((e: Error) => onError(e.message)), [onError]);
  useEffect(() => { void load(); }, [load]);
  const cats = useMemo(() => [...new Set((tracks ?? []).map((t) => t.category).filter(Boolean))].sort(), [tracks]);
  const list = (tracks ?? []).filter((t) => (!cat || t.category === cat) && (!q || `${t.title} ${t.artist} ${t.country}`.toLocaleLowerCase('uk').includes(q.toLocaleLowerCase('uk'))));
  return (
    <section className="grid gap-4">
      <datalist id="music-categories">{[...new Set([...CATEGORIES, ...cats])].map((c) => <option key={c} value={c} />)}</datalist>
      <p className="max-w-3xl text-sm font-bold text-wood/75">Пісні бібліотеки грають у музичному автоматі (самі й за замовленням гравців) і доступні в караоке. Завантажуйте лише те, що вам дозволено грати.</p>
      <Upload onDone={() => void load()} onError={onError} />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Фільтри">
        <button className="chip" aria-pressed={!cat} onClick={() => setCat('')}>Усі: {tracks?.length ?? 0}</button>
        {cats.map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
        <input aria-label="Пошук пісні" placeholder="Пошук: назва, виконавець, країна" className="field ml-auto w-full max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!tracks ? <p className="font-bold">Завантажую…</p> : !list.length ? <p className="font-bold">{tracks.length ? 'Нічого не знайдено.' : 'Бібліотека порожня. Додайте першу пісню вище.'}</p>
        : <ul className="grid gap-2">{list.map((t) => <Row key={t.id} t={t} open={open === t.id} onOpen={() => setOpen(open === t.id ? null : t.id)} onChanged={() => void load()} onError={onError} />)}</ul>}
    </section>
  );
}
