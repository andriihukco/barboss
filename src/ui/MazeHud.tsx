import { DAY_FINDS, DAY_STARS } from '../game/maze';
import { starsText } from '../game/wear';
import './maze.css';

/** A friend somewhere in the maze: how many rooms away, and the way to them as an angle on the screen (0 = straight ahead). */
export interface MazeFriend { id: string; name: string; rooms: number; turn: number }
/** The last find: what it was and what the server said (`got` stars for a rare one). */
export interface MazeToast { name: string; color: string; state: 'wait' | 'ok' | 'limit' | 'no'; got?: number }

const roomsText = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'кімната' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'кімнати' : 'кімнат'}`;
const toastText = (t: MazeToast) => t.state === 'wait' ? `${t.name}…` : t.state === 'ok' ? (t.got ? `+${starsText(t.got)}: ${t.name}` : `Знайдено: ${t.name}`) : t.state === 'limit' ? `Не зараховано: ліміт на сьогодні вичерпано` : `Не зараховано: ${t.name}. Підійдіть ближче`;

/**
 * Over the scene while the player is in Задзеркалля. The way out («Повернутися») is always in the same place at the bottom;
 * above it, the last find and the friends who are in the maze too.
 */
export function MazeHud({ depth, best, finds, stars, toast, friends, going, error, onBack, onGo }: {
  depth: number; best: number; finds: number; stars: number; toast: MazeToast | null; friends: MazeFriend[];
  /** The friend the player is going to, while the server checks. */ going?: string | null; error?: string; onBack: () => void; onGo: (id: string) => void;
}) {
  const full = finds >= DAY_FINDS && stars >= DAY_STARS;
  return (
    <>
      <section className="maze-top" aria-label="Задзеркалля">
        <div><b>Кімната {depth}</b> · рекорд {Math.max(best, depth)}</div>
        <div>Знахідки {Math.min(finds, DAY_FINDS)}/{DAY_FINDS} · зірки {Math.min(stars, DAY_STARS)}/{DAY_STARS}</div>
        {full && <div className="is-full">На сьогодні все знайдено: нове з’явиться о 06:00</div>}
      </section>
      <div className="maze-bottom">
        {toast && <div className="maze-toast" role="status" aria-live="polite"><span className="dot" style={{ color: toast.color, background: toast.color }} aria-hidden="true" />{toastText(toast)}</div>}
        {error && <div className="maze-error" role="alert">{error}</div>}
        {friends.length > 0 && (
          <ul className="maze-friends" aria-label="Друзі в Задзеркаллі">
            {friends.map((f) => (
              <li key={f.id} className="maze-friend">
                <span className="arrow" style={{ transform: `rotate(${f.turn}rad)` }} aria-hidden="true">↑</span>
                <span>{f.name} · {f.rooms ? roomsText(f.rooms) : 'тут'}</span>
                {f.rooms > 0 && <button disabled={going === f.id} aria-label={`Піти до друга ${f.name}`} onClick={() => onGo(f.id)}>{going === f.id ? 'Йдемо…' : 'Піти'}</button>}
              </li>
            ))}
          </ul>
        )}
        <button className="btn btn-primary min-w-44" onClick={onBack}>Повернутися</button>
      </div>
    </>
  );
}
