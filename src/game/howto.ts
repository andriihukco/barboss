import { isMatch, isSolo, MATCHES, SOLO } from './games';
import { isParty, PARTY } from './party';
import { isPuzzle, PUZZLES } from './puzzles';

/** What a player reads before or during a game: the aim, the controls, how it is won, and a tip or two. */
export interface HowTo { goal: string; controls: string[]; win: string; tips: string[] }

const ARCADE: Record<keyof typeof SOLO, HowTo> = {
  pinball: { goal: 'Не дайте кулі впасти й наберіть якнайбільше очок', controls: ['Торкніться лівої чи правої половини екрана, щоб підняти лапку', 'З клавіатури: стрілки вліво й вправо або A і D'], win: 'Найкращий рахунок потрапляє в таблицю рекордів', tips: ['Двома пальцями можна бити обома лапками разом'] },
  catch: { goal: 'Ловіть вишні в кошик', controls: ['Ведіть кошик пальцем або мишкою', 'З клавіатури: стрілки вліво й вправо або A і D'], win: 'Найкращий рахунок потрапляє в таблицю рекордів', tips: [] },
  snake: { goal: 'Збирайте їжу, не врізаючись у стіни й у власний хвіст', controls: ['Проведіть пальцем у бік, куди хочете повернути', 'З клавіатури: стрілки або W, A, S, D'], win: 'Найкращий рахунок потрапляє в таблицю рекордів', tips: [] },
};

const MOVE: Record<string, string> = {
  ttt: 'Торкніться вільної клітинки на своєму ході',
  four: 'Торкніться стовпця, щоб кинути в нього фішку',
  pool: 'Потягніть, щоб прицілитися, і відпустіть. Силу задає кий збоку',
  hockey: 'Ведіть біту пальцем або мишкою',
  dice: 'На своєму ході натисніть «Кинути кості»',
  chess: 'Торкніться своєї фігури, потім клітинки, куди йти',
  checkers: 'Торкніться своєї шашки, потім клітинки, куди йти',
  reversi: 'Торкніться клітинки, щоб поставити фішку',
  gomoku: 'Торкніться клітинки, щоб поставити камінь',
  hex: 'Торкніться клітинки, щоб поставити камінь',
  sea: 'Розставте флот і підтвердьте. Потім торкайтеся клітинок суперника',
  kalah: 'Торкніться своєї лунки, щоб розкласти каміння',
};

/** Help for any game of the launcher; null for an id nobody knows. */
export function howTo(game: string): HowTo | null {
  if (isSolo(game)) return ARCADE[game];
  if (isMatch(game)) {
    const m = MATCHES[game];
    return {
      goal: m.help,
      controls: [MOVE[game]],
      win: 'Перемагає той, хто виконає мету раніше за суперника',
      tips: [],
    };
  }
  if (isParty(game)) {
    const p = PARTY[game];
    return {
      goal: p.help,
      controls: ['Господар обирає правила й починає гру', 'Усе, що можна зробити, видно на екрані на вашому ході'],
      win: p.teams ? 'Виграє команда, яка виконає мету' : 'Виграє той, хто першим виконає мету',
      tips: [`Гравців: від ${p.min} до ${p.max}`, 'Хто вийшов, того гра далі не чекає'],
    };
  }
  if (isPuzzle(game)) {
    const p = PUZZLES[game];
    return { goal: p.help, controls: ['Торкайтеся клітинок і кнопок на екрані', 'Складність обирається перед початком'], win: `Мета: ${p.goal}`, tips: ['Результат потрапляє в таблицю рекордів'] };
  }
  return null;
}
