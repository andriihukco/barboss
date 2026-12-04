/**
 * Tracks the player can listen to at the bar.
 * Only files we may legally play: royalty-free / Creative Commons music, or tracks an artist gave written permission for.
 * Put the .mp3 in public/music/ and add a line below. Do NOT link to Spotify or YouTube pages: a browser cannot play those, and the licence would not cover it.
 * Each track needs a `licence` note so we can show who made it.
 */
export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  /** Path of a file in public/, for example '/music/song.mp3'. */
  url: string;
  category: 'ukrainian' | 'world';
  duration: number; // in seconds
  licence: string;
}

export const UKRAINIAN_HITS: MusicTrack[] = [
  { id: 'ua-sopilka-folk-rap', title: 'Ukrainian Sopilka Flute Folk Rap', artist: 'vjgalaxy', url: '/music/ua-sopilka-folk-rap.mp3', category: 'ukrainian', duration: 120, licence: 'Pixabay Content License (free for commercial use)' },
  { id: 'ua-freedom-hiphop', title: 'Freedom', artist: 'SoulProdMusic', url: '/music/ua-freedom-hiphop.mp3', category: 'ukrainian', duration: 152, licence: 'Pixabay Content License (free for commercial use)' },
  { id: 'ua-sopilka-trap', title: 'Ukrainian Sopilka Flute Trap', artist: 'vjgalaxy', url: '/music/ua-sopilka-trap.mp3', category: 'ukrainian', duration: 114, licence: 'Pixabay Content License (free for commercial use)' },
];
export const WORLD_HITS: MusicTrack[] = [
  { id: 'w-pop-upbeat', title: 'Pop Upbeat', artist: 'The_Mountain', url: '/music/w-pop-upbeat.mp3', category: 'world', duration: 102, licence: 'Pixabay Content License (free for commercial use)' },
  { id: 'w-dance-pop', title: 'Dance Upbeat Pop', artist: 'Kulakovka', url: '/music/w-dance-pop.mp3', category: 'world', duration: 132, licence: 'Pixabay Content License (free for commercial use)' },
  { id: 'w-upbeat', title: 'Upbeat', artist: 'HitsLab', url: '/music/w-upbeat.mp3', category: 'world', duration: 102, licence: 'Pixabay Content License (free for commercial use)' },
];
export const ALL_MUSIC = [...UKRAINIAN_HITS, ...WORLD_HITS];
