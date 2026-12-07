/** Rules of the music machine and the karaoke line. The server decides; the browser only shows. */
export const SONG_PRICE = 20;
/** Paid songs one player may have waiting (or playing) in a hall. */
export const SONG_LIMIT = 2;
/** Songs of the bar's own library are ordered by this number plus their id. */
export const LIB_BASE = 100000;
/** One library song plays at most this long in the music machine, even when the file is longer. */
export const MAX_PLAY = 300;
/** A paid 30-second preview, and a short pause before the next song. */
export const PREVIEW_SECONDS = 30;
export const GAP_SECONDS = 1;
/** Longest a turn may last (one song is far shorter: finishing it hands the microphone on), and how long the next one has to press start. */
export const TURN_SECONDS = 180;
export const ASK_SECONDS = 10;

/** What the music machine tells a browser. */
export interface NowPlaying { src: 'paid' | 'own'; key: string; title: string; artist: string; apple?: number; url?: string; /** A Christmas song the browser plays itself (game/carols.ts). */ carol?: string; by?: string; sec: number; ago: number }
export interface Waiting { id: number; title: string; artist: string; by: string; mine: boolean }
export interface JukeboxState { t: 'j'; now: NowPlaying | null; queue: Waiting[]; mine: number; /** The admin's volume for the whole hall, 0 to 1. */ vol?: number; /** The bar's own music is on (paid songs play either way). */ barOn?: boolean }
/** What the karaoke line tells a browser. `you` says where this browser's player stands. */
export interface Turn { id: string; nick: string; left: number; song: string }
export interface LineState { t: 'q'; singer: Turn | null; asking: Turn | null; line: { id: string; nick: string; song: string }[]; you: 'none' | 'line' | 'asking' | 'singing'; place: number }
