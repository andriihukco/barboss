/** Notes and songs of the piano. Every tune here is old enough to belong to everybody, and it is written out in the code: nothing is downloaded or licensed. */
export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
export const SOLFEGE = ['До', 'До♯', 'Ре', 'Ре♯', 'Мі', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Сі'] as const;
export const BLACK = new Set([1, 3, 6, 8, 10]);
/** The keyboard of the piano in the game: from C3 to C6. */
export const LOWEST = 48, HIGHEST = 84;
/** Middle C is 60, and A above it is 440 Hz. */
export const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const isBlack = (midi: number): boolean => BLACK.has(((midi % 12) + 12) % 12);
export const noteName = (midi: number, solfege = false): string => `${(solfege ? SOLFEGE : NOTE_NAMES)[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

export interface Note { midi: number; beats: number }
export interface Song { id: string; title: string; by: string; /** Quarter notes in a minute. */ bpm: number; notes: Note[] }
const n = (midi: number, beats = 1): Note => ({ midi, beats });
const run = (...pairs: [number, number?][]): Note[] => pairs.map(([m, b]) => n(m, b ?? 1));
const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79;

export const SONGS: Song[] = [
  { id: 'twinkle', title: 'Мерехти, зірочко', by: 'народна, XVIII ст.', bpm: 100, notes: run(
    [C4], [C4], [G4], [G4], [A4], [A4], [G4, 2], [F4], [F4], [E4], [E4], [D4], [D4], [C4, 2],
    [G4], [G4], [F4], [F4], [E4], [E4], [D4, 2], [G4], [G4], [F4], [F4], [E4], [E4], [D4, 2],
    [C4], [C4], [G4], [G4], [A4], [A4], [G4, 2], [F4], [F4], [E4], [E4], [D4], [D4], [C4, 2]) },
  { id: 'ode', title: 'Ода до радості', by: 'Л. ван Бетховен, 1824', bpm: 112, notes: run(
    [E4], [E4], [F4], [G4], [G4], [F4], [E4], [D4], [C4], [C4], [D4], [E4], [E4, 1.5], [D4, 0.5], [D4, 2],
    [E4], [E4], [F4], [G4], [G4], [F4], [E4], [D4], [C4], [C4], [D4], [E4], [D4, 1.5], [C4, 0.5], [C4, 2]) },
  { id: 'elise', title: 'Для Елізи (початок)', by: 'Л. ван Бетховен, 1810', bpm: 128, notes: run(
    [E5, 0.5], [75, 0.5], [E5, 0.5], [75, 0.5], [E5, 0.5], [B4, 0.5], [D5, 0.5], [C5, 0.5], [A4, 1.5],
    [C4, 0.5], [E4, 0.5], [A4, 0.5], [B4, 1.5], [E4, 0.5], [68, 0.5], [B4, 0.5], [C5, 1.5], [E4, 0.5],
    [E5, 0.5], [75, 0.5], [E5, 0.5], [75, 0.5], [E5, 0.5], [B4, 0.5], [D5, 0.5], [C5, 0.5], [A4, 1.5],
    [C4, 0.5], [E4, 0.5], [A4, 0.5], [B4, 1.5], [E4, 0.5], [C5, 0.5], [B4, 0.5], [A4, 2]) },
  { id: 'jingle', title: 'Дзвіночки (приспів)', by: 'Дж. Пірпонт, 1857', bpm: 132, notes: run(
    [E4], [E4], [E4, 2], [E4], [E4], [E4, 2], [E4], [G4], [C4, 1.5], [D4, 0.5], [E4, 4],
    [F4], [F4], [F4, 1.5], [F4, 0.5], [F4], [E4], [E4], [E4, 0.5], [E4, 0.5], [G4], [G4], [F4], [D4], [C4, 4]) },
  { id: 'birthday', title: 'З днем народження', by: 'сестри Гілл, 1893', bpm: 100, notes: run(
    [G4, 0.75], [G4, 0.25], [A4], [G4], [C5], [B4, 2], [G4, 0.75], [G4, 0.25], [A4], [G4], [D5], [C5, 2],
    [G4, 0.75], [G4, 0.25], [G5], [E5], [C5], [B4], [A4], [F5, 0.75], [F5, 0.25], [E5], [C5], [D5], [C5, 2]) },
  { id: 'canon', title: 'Канон ре мажор (тема)', by: 'Й. Пахельбель, бл. 1680', bpm: 80, notes: run(
    [78, 2], [E5, 2], [D5, 2], [73, 2], [B4, 2], [A4, 2], [B4, 2], [73, 2],
    [D5, 2], [73, 2], [B4, 2], [A4, 2], [G4, 2], [66, 2], [G4, 2], [E4, 2]) },
  { id: 'grace', title: 'Дивовижна благодать', by: 'Дж. Ньютон, 1779', bpm: 84, notes: run(
    [D4], [G4, 2], [B4, 0.5], [G4, 0.5], [B4, 2], [A4], [G4, 2], [E4], [D4, 2], [D4], [G4, 2], [B4, 0.5], [G4, 0.5], [B4, 2], [A4], [D5, 3]) },
  { id: 'saints', title: 'Коли святі крокують', by: 'американський спірчуел', bpm: 120, notes: run(
    [C4], [E4], [F4], [G4, 4], [C4], [E4], [F4], [G4, 4], [C4], [E4], [F4], [G4, 2], [E4, 2], [C4, 2], [E4, 2], [D4, 4]) },
  { id: 'shchedryk', title: 'Щедрик (мотив)', by: 'М. Леонтович, 1916', bpm: 120, notes: run(
    ...Array.from({ length: 8 }, () => [[A4, 0.5], [68, 0.5], [A4, 0.5], [E4, 0.5]] as [number, number][]).flat(),
    ...Array.from({ length: 4 }, () => [[B4, 0.5], [A4, 0.5], [B4, 0.5], [F4 + 1, 0.5]] as [number, number][]).flat(), [A4, 2]) },
];
export const songLength = (s: Song): number => s.notes.reduce((a, x) => a + x.beats, 0) * 60 / s.bpm;
export const songRange = (s: Song): [number, number] => [Math.min(...s.notes.map((x) => x.midi)), Math.max(...s.notes.map((x) => x.midi))];
