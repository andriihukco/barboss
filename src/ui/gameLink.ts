import { createContext } from 'react';
import type { Appearance } from '../models/look';

/** Voices carry by distance. `near`: within earshot; `far`: in this hall, but too far; `away`: not in this hall. */
export type Reach = 'near' | 'far' | 'away';
export interface Heard { reach: Reach; vol: number; mute: boolean; look?: Appearance }
export interface VoicePerson { id: string; name: string }
/** What every game screen needs from the bar: who the player is, and the voice. Given once by the app, so games pass no voice props. */
export interface GameLink {
  me: { name: string; look?: Appearance };
  mic: boolean; ear: boolean; onMic: () => void; onEar: () => void;
  person: (id: string, name: string) => Heard;
  onVol: (id: string, name: string, vol: number) => void;
  onMute: (id: string, name: string, mute: boolean) => void;
  /** A dialog lies over the game (the microphone one): Escape belongs to it, not to the game. */
  covered?: boolean;
}
export const GameContext = createContext<GameLink | null>(null);
