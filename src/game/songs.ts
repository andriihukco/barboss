/** Original songs written for this bar. Syllables are split with "-"; each takes one beat, a line has eight. */
export interface Song { id: string; title: string; beat: number; lines: string[]; tune: number[][] }
const A = [0, 2, 4, 4, 5, 4, 2, 0], B = [4, 4, 5, 7, 5, 4, 2, 4], C = [5, 5, 4, 2, 4, 2, 0, 0], D = [7, 5, 4, 5, 4, 2, 2, 0], E = [2, 2, 4, 5, 4, 2, 0, 2];
export const SONGS: Song[] = [
  { id: 'podil', title: 'Вечір на Подолі', beat: 0.44, tune: [A, B, E, C, D, C, B, A], lines: ['Ве-чір сів на наш По-діл', 'ліх-та-рі йо-го зу-стрі-ли', 'хтось при-су-нув ще сті-лець', 'щоб у-сі ря-доч-ком сі-ли', 'Три виш-ні, три виш-ні', 'в ке-ли-ху на ден-ці', 'од-на за те-бе, дру-же', 'а дві за на-ше сер-це'] },
  { id: 'tram', title: 'Останній трамвай', beat: 0.4, tune: [E, A, B, C, D, E, B, A], lines: ['Час і-ти, та не хо-четь-ся', 'за вік-ном сніг і трам-вай', 'він дзвін-ком до ме-не кли-че', 'а я ка-жу: по-че-кай', 'Трам-ва-ю мій, трам-ва-ю', 'їдь сьо-год-ні без ме-не', 'тут га-ря-чий чай у чаш-ці', 'і роз-мо-ва не скін-че-на'] },
  { id: 'cat', title: 'Кіт за стійкою', beat: 0.34, tune: [B, E, B, C, D, D, E, A], lines: ['Кіт жи-ве у нас за ба-ром', 'він ра-ху-є всі риб-ки', 'за-мов-ляй у ньо-го мо-ре', 'він на-сип-ле три круп-ки', 'Няв, бар-ме-не, няв, бар-ме-не', 'в_те-бе ву-са, як у каз-ці', 'на-лий ме-ні крап-лю лас-ки', 'і про-сти ме-ні ков-бас-ки'] },
];
export interface Beat { at: number; line: number; text: string; note: number; end: boolean }
/** Every syllable with the second it starts. `end` marks the last syllable of a word. */
export function beats(s: Song): Beat[] {
  return s.lines.flatMap((l, line) => {
    let i = 0;
    return l.split(' ').flatMap((w) => w.split('-').map((p, k, all) => ({ at: 2 + (line * 8 + i) * s.beat, line, text: p.replace('_', ' '), note: s.tune[line][i++], end: k === all.length - 1 })));
  });
}
export const length = (s: Song) => 2 + s.lines.length * 8 * s.beat + 1;
/** How well a tap matches the nearest syllable: 2 exact, 1 close, 0 missed. */
export const judge = (off: number): 0 | 1 | 2 => (Math.abs(off) < 0.1 ? 2 : Math.abs(off) < 0.2 ? 1 : 0);
