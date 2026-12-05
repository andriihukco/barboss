/** Rules of the music machine and the karaoke line. The server decides; the browser only shows. */
export const SONG_PRICE = 20;
/** Paid songs one player may have waiting (or playing) in a hall. */
export const SONG_LIMIT = 2;
/** A paid 30-second preview, and a short pause before the next song. */
export const PREVIEW_SECONDS = 30;
export const GAP_SECONDS = 1;
/** The singer's turn, and how long the next one has to say yes. */
export const TURN_SECONDS = 180;
export const ASK_SECONDS = 20;

/** What the music machine tells a browser. */
export interface NowPlaying { src: 'paid' | 'own'; key: string; title: string; artist: string; apple?: number; url?: string; by?: string; sec: number; ago: number }
export interface Waiting { id: number; title: string; artist: string; by: string; mine: boolean }
export interface JukeboxState { t: 'j'; now: NowPlaying | null; queue: Waiting[]; mine: number }
/** What the karaoke line tells a browser. `you` says where this browser's player stands. */
export interface Turn { id: string; nick: string; left: number }
export interface LineState { t: 'q'; singer: Turn | null; asking: Turn | null; line: { id: string; nick: string }[]; you: 'none' | 'line' | 'asking' | 'singing'; place: number }
