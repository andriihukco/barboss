/**
 * Christmas songs the bar plays. All four tunes are in the public domain (Leontovych d. 1921, Pierpont d. 1893, Gruber d. 1863, a traditional English carol),
 * and they are played by the browser itself from these notes, so there is nothing to license and nothing to download.
 * A note is [MIDI number, length in beats, optional low octave under it].
 */
export type Note = [midi: number, beats: number, low?: boolean];
export interface Carol { /** Number for the music machine: after the 100 hits. */ n: number; id: string; title: string; artist: string; /** Seconds per beat. */ beat: number; notes: Note[] }

const motif = (a: number, b: number, c: number): Note[] => [[a, 0.5, true], [b, 0.5], [a, 0.5], [c, 0.5]];
export const CAROLS: Carol[] = [
  { n: 101, id: 'xmas-shchedryk', title: 'Щедрик', artist: 'Микола Леонтович', beat: 0.32,
    notes: [...Array.from({ length: 4 }, () => motif(70, 69, 67)).flat(), ...Array.from({ length: 2 }, () => motif(74, 72, 70)).flat(), ...Array.from({ length: 2 }, () => motif(70, 69, 67)).flat()] },
  { n: 102, id: 'xmas-jingle', title: 'Jingle Bells', artist: 'James Pierpont, 1857', beat: 0.3,
    notes: [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4],
      [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2]] },
  { n: 103, id: 'xmas-wish', title: 'We Wish You a Merry Christmas', artist: 'народна англійська', beat: 0.36,
    notes: [[67, 1], [72, 1], [72, 0.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 1], [69, 1], [69, 1], [74, 1], [74, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [71, 1], [67, 1], [67, 1], [76, 1], [76, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [72, 1], [69, 1], [67, 0.5], [67, 0.5], [69, 1], [74, 1], [71, 1], [72, 3]] },
  { n: 104, id: 'xmas-silent', title: 'Тиха ніч', artist: 'Франц Грубер, 1818', beat: 0.4,
    notes: [[67, 1.5], [69, 0.5], [67, 1], [64, 3], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3],
      [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, 0.5], [62, 1], [60, 3]] },
];
export const CAROL_FIRST = 101;
export const carolById = (id: string): Carol | undefined => CAROLS.find((c) => c.id === id);
/** Seconds one run of the tune takes. */
export const carolLength = (c: Carol): number => c.notes.reduce((s, n) => s + n[1], 0) * c.beat;
/** Every note with the second it starts, for one run. */
export const carolTimes = (c: Carol): { at: number; note: Note }[] => { let t = 0; return c.notes.map((note) => { const at = t; t += note[1] * c.beat; return { at, note }; }); };
