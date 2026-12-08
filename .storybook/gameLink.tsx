import type { Decorator } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../src/models/look';
import { GameContext, type GameLink } from '../src/ui/gameLink';

const no = () => undefined;
/** The bar as a game screen sees it, without a hall or a microphone: voice keys and the player's own face. */
const link: GameLink = { me: { name: 'Оксана', look: DEFAULT_APPEARANCE }, mic: false, ear: true, onMic: no, onEar: no, person: () => ({ reach: 'near', vol: 1, mute: false }), onVol: no, onMute: no };
export const inBar: Decorator = (Story) => <GameContext value={link}><Story /></GameContext>;
