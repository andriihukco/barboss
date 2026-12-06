import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAT_MAX, mentions, typing, type ChatLine } from '../game/chat';
import { Poly } from './Icons';
import { useSheet } from './Sheet';
import './hud.css';

interface ChatProps { lines: ChatLine[]; me: string; names: string[]; busy?: boolean; error?: string; onSend: (text: string) => void; onClose: () => void }
const hhmm = (at: number) => new Date(at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

/** The chat of the whole bar, as a bottom sheet: it opens at about half the screen, and grows to nearly full height by the handle, a flick, or the expand button. Dragging it down closes it. */
export function Chat({ lines, me, names, busy, error, onSend, onClose }: ChatProps) {
  const sheet = useSheet([46, 94], 0, onClose), tall = sheet.index === 1;
  const [draft, setDraft] = useState(''), end = useRef<HTMLDivElement>(null), box = useRef<HTMLInputElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lines.length]);
  useEffect(() => { box.current?.focus(); }, []);
  const partial = typing(draft), hints = useMemo(() => (partial === null ? [] : names.filter((n) => n !== me && n.toLowerCase().startsWith(partial.toLowerCase())).slice(0, 5)), [partial, names, me]);
  const send = () => { const t = draft.trim(); if (!t || busy) return; onSend(t); setDraft(''); };
  const pick = (n: string) => { setDraft((d) => d.replace(/@[\p{L}\p{N}_-]*$/u, `@${n} `)); box.current?.focus(); };
  return (
    <section className="chat" role="dialog" aria-label="Чат бару" style={sheet.style}>
      <div {...sheet.handle} role="separator" aria-label="Потягніть, щоб змінити висоту чату" className="chat-grab"><span /></div>
      <header>
        <b>Чат бару</b>
        <button className="chat-x" aria-label={tall ? 'Згорнути чат' : 'Розгорнути чат'} aria-pressed={tall} onClick={() => sheet.set(tall ? 0 : 1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden><path d={tall ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} /></svg>
        </button>
        <button className="chat-x" aria-label="Закрити чат" onClick={onClose}>×</button>
      </header>
      <div className="chat-log" role="log" aria-live="polite">
        {lines.length === 0 && <p className="chat-empty">Тут поки тихо. Напишіть першим.</p>}
        {lines.map((l) => (
          <p key={l.id} className={`chat-line ${l.kind}${mentions(l.text, me) ? ' me' : ''}`}>
            {l.kind === 'sys' ? <span>{l.text}</span> : <><time>{hhmm(l.at)}</time> <b>{l.from}</b> <span>{l.text}</span></>}
          </p>
        ))}
        <div ref={end} />
      </div>
      {hints.length > 0 && <div className="chat-hints">{hints.map((n) => <button key={n} onClick={() => pick(n)}>@{n}</button>)}</div>}
      {error && <p className="chat-error" role="alert">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input ref={box} value={draft} maxLength={CHAT_MAX} placeholder="Повідомлення. @ім’я, щоб покликати" aria-label="Повідомлення" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); e.stopPropagation(); }} />
        <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()}>{busy ? '…' : 'Надіслати'}</button>
      </form>
    </section>
  );
}

/** The button that opens the chat; a dot shows lines nobody has read, a stronger one when somebody called you. */
export const ChatButton = ({ unread, called, onClick }: { unread: number; called: boolean; onClick: () => void }) => (
  <button className="hud-key hud-nav" aria-label={unread ? `Чат: нових ${unread}` : 'Чат'} title="Чат бару" onClick={onClick}>
    <Poly name="chat" size={30} />{unread > 0 && <b className={`chat-badge${called ? ' called' : ''}`}>{unread > 9 ? '9+' : unread}</b>}
  </button>
);
