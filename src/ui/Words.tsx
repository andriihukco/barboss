import { useEffect, useRef, useState } from 'react';
import { norm, stem } from '../game/words';
import './games.css';
import './party.css';

export interface WordsView {
  teams: number[]; gone: boolean[]; score: [number, number]; team: 0 | 1; explainer: number; phase: 'ready' | 'turn' | 'over'; turns: number; target: number; most: number;
  left: number; word: string; letters: number; done: { word: string; ok: boolean | null }[]; talk: { by: number; text: string; kind: 'hint' | 'guess' | 'ok' }[];
}
export const TEAM = ['Червоні', 'Сині'] as const;

/** «Поясни слово»: the explainer sees the word and types hints, their team types guesses, the other team watches. */
export function Words({ v, seat, names, sending, onMove }: { v: WordsView; seat: number; names: string[]; sending?: boolean; onMove: (m: object) => void }) {
  const [text, setText] = useState(''), [bad, setBad] = useState(''), feed = useRef<HTMLOListElement>(null);
  const me = seat, explaining = me === v.explainer, mine = v.teams[me] === v.team, turn = v.phase === 'turn';
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight }); }, [v.talk.length]);
  useEffect(() => { setText(''); setBad(''); }, [v.word, v.phase]);
  const name = (p: number) => names[p] ?? 'Гість';
  const send = () => {
    const t = text.trim();
    if (!t) return;
    // The same check as the server's, at once: a hint may not name the word.
    if (explaining && norm(t).includes(stem(v.word))) { setBad('Не можна називати саме слово'); return; }
    onMove({ do: 'say', text: t }); setText(''); setBad('');
  };
  const can = turn && (explaining || mine);
  return (
    <div className="words">
      <div className="words-score" aria-label="Рахунок">
        {[0, 1].map((t) => <div key={t} data-team={t} data-on={v.team === t && v.phase !== 'over'}><b>{TEAM[t]}</b><span>{v.score[t]}</span></div>)}
        <small>до {v.target}</small>
      </div>
      {v.phase === 'ready' && <div className="words-card" role="status">
        <p>{v.teams[v.explainer] === v.teams[me] ? (explaining ? 'Зараз пояснюєте ви' : `Пояснює ${name(v.explainer)}, вгадуєте ви`) : `Пояснює ${name(v.explainer)}, вгадує команда «${TEAM[v.team]}»`}</p>
        <b className="text-3xl tabular-nums">{v.left}</b>
        {v.done.length > 0 && <ul className="words-done" aria-label="Слова минулого ходу">{v.done.map((d, i) => <li key={i} data-ok={d.ok}>{d.ok ? 'Вгадано' : d.ok === false ? 'Пропущено' : 'Не встигли'}: {d.word}</li>)}</ul>}
      </div>}
      {turn && <div className="words-card">
        {explaining ? <><small>Поясніть слово</small><b className="words-word">{v.word}</b></>
          : <><small>{mine ? `Пояснює ${name(v.explainer)}` : `Вгадує команда «${TEAM[v.team]}»`}</small><b className="words-word" aria-label={`Слово з ${v.letters} літер`}>{'•'.repeat(Math.min(v.letters, 14))}</b></>}
        <span className="words-clock" data-low={v.left <= 10} role="timer" aria-label={`Лишилося ${v.left} секунд`}>{v.left}</span>
      </div>}
      <ol ref={feed} className="words-feed" aria-live="polite" aria-label="Підказки й відповіді">
        {v.talk.map((t, i) => <li key={i} data-kind={t.kind}><b>{name(t.by)}</b> {t.kind === 'ok' ? `вгадує: ${t.text}` : t.text}</li>)}
        {!v.talk.length && turn && <li className="opacity-70">{explaining ? 'Пишіть підказки або пояснюйте вголос' : 'Тут з’являться підказки'}</li>}
      </ol>
      {turn && <form className="words-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {bad && <p role="alert" className="words-bad">{bad}</p>}
        <div className="flex gap-2">
          <input value={text} onChange={(e) => { setText(e.target.value); setBad(''); }} maxLength={60} disabled={!can} enterKeyHint="send" autoComplete="off"
            aria-label={explaining ? 'Підказка' : 'Ваша відповідь'} placeholder={!can ? 'Зараз вгадує інша команда' : explaining ? 'Підказка без самого слова' : 'Ваша відповідь'} />
          <button className="btn btn-primary" disabled={!can || !text.trim() || sending}>{explaining ? 'Написати' : 'Відповісти'}</button>
        </div>
        {explaining && <button type="button" className="btn btn-ghost w-full" onClick={() => onMove({ do: 'skip' })}>Пропустити слово (−1)</button>}
      </form>}
    </div>
  );
}
