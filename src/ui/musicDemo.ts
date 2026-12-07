import type { LibPlaylist, LibSong } from '../net/library';

/** A small library for the stories: a playlist, three decades, a few genres and a song with no year. */
const song = (id: number, title: string, artist: string, year: number | null, category: string, duration = 180): LibSong => ({ id, title, artist, year, country: 'Україна', category, duration, for_jukebox: true, for_karaoke: true, has_lyrics: true, synced: true });
export const DEMO_SONGS: LibSong[] = [
  song(1, 'Щедрик', 'Хор бару', 1916, 'Різдвяна', 95), song(2, 'Добрий вечір тобі', 'Хор бару', null, 'Різдвяна', 140),
  song(3, 'Світанок', 'Гурт «Ранок»', 1998, 'Поп'), song(4, 'Весна', 'Гурт «Ранок»', 1997, 'Рок'),
  song(5, 'Квітка', 'Дует «Сад»', 2001, 'Рок'), song(6, 'Старі фото', 'Дует «Сад»', 2005, 'Балада'),
  song(7, 'Тримай', 'Соло', 2015, 'Поп'), song(8, 'Плакала', 'Соло', 2018, 'Поп'), song(9, 'Обійми', 'Квартет', 2013, 'Рок'), song(10, 'Шум', 'Квартет', 2021, 'Фольк'),
];
export const DEMO_LISTS: LibPlaylist[] = [{ id: 1, name: 'Різдво', songs: [1, 2] }, { id: 2, name: 'Повільні', songs: [6, 2] }];
