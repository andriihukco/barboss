import { useEffect, useMemo, useRef, useState } from 'react';
import type { Screen } from '../game/company/screen';
import { named } from './named';
import { clack } from './sound';
import './company.css';

/** Seconds left, counted here between the server's answers. */
function useClock(v: Screen): number {
  const until = useMemo(() => Date.now() + v.left * 1000, [v]);
  const [, tick] = useState(0);
  useEffect(() => { const k = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(k); }, []);
  return v.left ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0;
}

/**
 * One screen for the newer company games: what to do, the thing everybody looks at, then your own controls at the bottom.
 * The server says what is on it; the browser only says what was pressed.
 */
export default function Company({ v, names, sending, onMove }: { v: Screen; seat: number; names: string[]; sending?: boolean; onMove: (m: object) => void }) {
  const [text, setText] = useState(''), [picked, setPicked] = useState<string[]>([]);
  const left = useClock(v), t = (s: string) => named(s, names);
  const hand = v.hand ?? [];
  // A card that has gone, or a turn that has passed, is no longer picked.
  const mine = picked.filter((id) => hand.some((c) => c.id === id && c.can));
  const wild = hand.some((c) => mine.includes(c.id) && c.wild);
  const send = (m: object) => { clack(0.2); onMove(m); };
  const toggle = (id: string) => { clack(0.2); setPicked(mine.includes(id) ? mine.filter((x) => x !== id) : v.multi === 1 ? [id] : [...mine, id].slice(-(v.multi ?? 4))); };
  const write = (act: string) => { const s = text.trim(); if (!s || sending) return; send({ do: act, text: s }); setText(''); };
  const actions = (v.actions ?? []).filter((a) => !a.take || !!a.wild === wild);
  // Boards that are pushed rather than pressed take swipes and arrow keys.
  const from = useRef<[number, number] | null>(null);
  const push = (dx: number, dy: number) => { if (!sending) send({ do: 'move', id: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up' }); };
  const pushRef = useRef(push); pushRef.current = push;
  useEffect(() => {
    if (!v.swipe) return;
    const key = (e: KeyboardEvent) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { e.preventDefault(); pushRef.current(d[0], d[1]); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [v.swipe]);
  const swipe = v.swipe ? {
    onPointerDown: (e: React.PointerEvent) => { from.current = [e.clientX, e.clientY]; },
    onPointerUp: (e: React.PointerEvent) => { const s = from.current; from.current = null; if (s && Math.max(Math.abs(e.clientX - s[0]), Math.abs(e.clientY - s[1])) > 24) push(e.clientX - s[0], e.clientY - s[1]); },
  } : {};
  return (
    <div className="company">
      <header className="company-head">
        <p><b>{t(v.title)}</b><span role="status">{t(v.say)}</span></p>
        {left > 0 && <span className="company-clock" data-low={left <= 5} role="timer" aria-label={`Лишилося ${left} секунд`}>{left}</span>}
      </header>
      {v.teamScore && <p className="company-score" aria-label="Рахунок"><span data-team="0">Червоні {v.teamScore[0]}</span><span data-team="1">Сині {v.teamScore[1]}</span></p>}
      {v.card && <section className="company-card"><small>{t(v.card.label)}</small><b data-long={v.card.big.length > 24}>{v.card.big}</b>{v.card.note && <small>{t(v.card.note)}</small>}</section>}
      {v.grid && <ul className="company-grid" style={{ gridTemplateColumns: `repeat(${v.grid.cols}, minmax(0, 1fr))` }} data-cols={v.grid.cols} data-square={v.grid.square} data-boxes={v.grid.boxes} data-swipe={v.swipe} {...swipe}>
        {v.grid.cells.map((c) => {
          const body = <><span>{c.text}</span>{c.mark && <small>{t(c.mark)}</small>}</>;
          return <li key={c.id} data-tone={c.tone} data-open={c.open}>{c.can ? <button type="button" disabled={sending} onClick={() => send({ do: 'pick', id: c.id })}>{body}</button> : <div>{body}</div>}</li>;
        })}
      </ul>}
      {v.choices && <ul className="company-choices" data-row={v.row}>
        {v.choices.map((c) => <li key={c.id}><button type="button" aria-pressed={!!c.on} disabled={!c.can || sending} onClick={() => send({ do: 'choose', id: c.id })}>
          <span>{c.seat !== undefined ? names[c.seat] ?? 'Гість' : c.label}</span>{c.note && <small>{t(c.note)}</small>}
        </button></li>)}
      </ul>}
      {v.feed && v.feed.length > 0 && <ol className="company-feed" aria-live="polite" aria-label="Що було">
        {v.feed.slice(-8).reverse().map((f, i) => <li key={v.feed!.length - i}>{f.by !== null && <b>{names[f.by] ?? 'Гість'} </b>}{f.text}</li>)}
      </ol>}
      <footer className="company-foot">
        {v.hand && <ul className="company-hand" aria-label="Ваші карти">
          {hand.length ? hand.map((c) => <li key={c.id}><button type="button" data-tone={c.tone} aria-pressed={mine.includes(c.id)} disabled={!c.can} onClick={() => toggle(c.id)} aria-label={`${c.text} ${c.sign ?? ''}`}><b>{c.text}</b><span aria-hidden>{c.sign}</span></button></li>) : <li className="company-none">Карт немає</li>}
        </ul>}
        {v.input && <form className="company-input" onSubmit={(e) => { e.preventDefault(); write(v.input!.do); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={v.input.max} aria-label={v.input.label} placeholder={v.input.label} autoComplete="off" enterKeyHint="send" inputMode={v.input.numeric ? 'numeric' : undefined} />
          <button className="btn btn-primary" disabled={!text.trim() || sending}>{v.input.button}</button>
          {v.input.alt && <button type="button" className="btn btn-ghost" disabled={!text.trim() || sending} onClick={() => write(v.input!.alt!.do)}>{v.input.alt.label}</button>}
        </form>}
        {actions.length > 0 && <div className="company-actions" data-many={actions.length > 5}>
          {actions.map((a) => <button key={`${a.do}${a.id ?? ''}`} type="button" className={`btn ${a.primary ? 'btn-primary' : 'btn-ghost'}`} disabled={sending || (a.take && !mine.length)}
            onClick={() => { send({ do: a.do, id: a.id, ids: a.take ? mine : undefined }); if (a.take) setPicked([]); }}>{a.label}</button>)}
        </div>}
      </footer>
    </div>
  );
}
