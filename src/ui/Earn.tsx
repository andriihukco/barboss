import { REWARDS, type Reward } from '../game/content';

/** The ways to earn hryvnias and what each pays. Used by the book in the bar and by the sign-up, where a locked costume asks how to get the money. */
export const EARN: [Reward, string][] = [['serve_perfect', 'Коктейль точно за рецептом'], ['karaoke', 'Пісня в караоке'], ['dishes', 'Помитий посуд'], ['duel_win', 'Перемога в дуелі'], ['arcade', 'Ігрові автомати']];

export function EarnList({ className = '' }: { className?: string }) {
  return <ul className={`text-sm ${className}`}>{EARN.map(([k, label]) => <li key={k} className="flex justify-between gap-3 border-b border-wood/10 py-1.5 last:border-0"><span>{label}</span><b className="shrink-0">{REWARDS[k]} ₴</b></li>)}</ul>;
}
