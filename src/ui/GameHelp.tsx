import { useRef, type ReactNode } from 'react';
import type { HowTo } from '../game/howto';
import { useFocusScope } from './useDialog';

/** A dialog over a game screen: it keeps the focus, closes on Escape, and scrolls inside itself when the screen is short. */
export function GameDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useFocusScope(root);
  return (
    <div ref={root} className="game-dialog" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="panel">{children}</div>
    </div>
  );
}

const Part = ({ title, items }: { title: string; items: string[] }) => items.length > 0 && (
  <section className="howto-part"><h4>{title}</h4>{items.length === 1 ? <p>{items[0]}</p> : <ul>{items.map((t) => <li key={t}>{t}</li>)}</ul>}</section>
);

/** How to play: the aim, the controls, how it is won and a tip. `paused` says the game stands still while this is open. */
export function HowToSheet({ title, guide, paused, onClose }: { title: string; guide: HowTo; paused?: boolean; onClose: () => void }) {
  return (
    <GameDialog label={`Як грати: ${title}`} onClose={onClose}>
      <h3 className="text-xl font-black">{title}</h3>
      {paused && <p className="howto-pause" role="status">Гру призупинено</p>}
      <div className="howto">
        <Part title="Мета" items={[guide.goal]} />
        <Part title="Керування" items={guide.controls} />
        <Part title="Перемога" items={[guide.win]} />
        <Part title="Поради" items={guide.tips} />
      </div>
      <button className="btn btn-primary w-full" autoFocus onClick={onClose}>{paused ? 'Продовжити' : 'Закрити'}</button>
    </GameDialog>
  );
}

/** Asks before a way out that costs the game. The safe answer has the focus. */
export function LeaveConfirm({ note, onStay, onLeave }: { note: string; onStay: () => void; onLeave: () => void }) {
  return (
    <GameDialog label="Вийти з гри?" onClose={onStay}>
      <h3 className="text-xl font-black">Вийти з гри?</h3>
      <p className="my-3 font-semibold">{note}</p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-primary" autoFocus onClick={onStay}>Залишитися</button>
        <button className="btn btn-ghost" onClick={onLeave}>Вийти</button>
      </div>
    </GameDialog>
  );
}
