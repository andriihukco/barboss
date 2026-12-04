import './hint.css';

/** What can be done right here: a key on a keyboard, a tap on a phone. The scene moves it with --hint. */
export const Hint = ({ text, touch, onAct }: { text: string; touch: boolean; onAct: () => void }) => (
  <button className="hint" onClick={onAct} tabIndex={-1} aria-label={touch ? text : `${text} (E)`}>{!touch && <kbd>E</kbd>}{text}</button>
);
