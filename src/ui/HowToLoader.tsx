import { howTo } from '../game/howto';
import { HowToSheet } from './GameHelp';

/** The help of one game. Its texts load only when a player opens «Як грати», not with the first screen. */
export default function HowToLoader({ game, title, paused, onClose }: { game: Parameters<typeof howTo>[0]; title: string; paused?: boolean; onClose: () => void }) {
  const guide = howTo(game);
  return guide ? <HowToSheet title={title} guide={guide} paused={paused} onClose={onClose} /> : null;
}
