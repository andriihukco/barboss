import { KIT } from '../game/smoking';
import type { CigState } from '../scene/cigarette';
import { Pad, type PadAct } from './Pad';

/** What a butt does to the aura; the server decides, this is only shown while aiming, so the result is known before the throw. */
export const BUTT_AURA = { bin: 2, street: -5 } as const;
/** What lights it, as said while it is being lit. */
const FIRE = { matches: 'сірником', lighter: 'запальничкою', 'lighter-clip': 'кліпером', 'lighter-petrol': 'бензиновою запальничкою' } as const;

/**
 * What is smoked in the right hand: its state sits in the top-left corner (how much is left, how much ash), the hand's actions are thumb
 * buttons low on the right, opposite the glass's. First it is lit, and the buttons wait. «Кинути» turns the next drag on the scene into
 * aiming: an arc shows where the butt lands, green over an urn. Letting go throws it. A vape leaves no butt: it is put away.
 * Walking off with a cigarette drops the butt on the pavement.
 */
export function SmokeBar({ cig, onPuff, onTap, onAim, onPutAway, keys = true }: { cig: CigState; onPuff: () => void; onTap: () => void; onAim: (on: boolean) => void; onPutAway: () => void; keys?: boolean }) {
  const kit = KIT[cig.kind], out = cig.left <= 0.01, lighting = cig.lit < 1;
  const what = cig.kind === 'cig' ? 'Цигарка' : cig.kind === 'stick' ? 'Стік у нагрівачі' : 'Вейп';
  const puff: PadAct = { label: 'Затягнутися', icon: 'smoke', run: onPuff };
  const tap: PadAct = { label: 'Струсити', name: 'Струсити попіл', icon: 'ash', run: onTap, disabled: cig.ash < 0.02 };
  const toss: PadAct = kit.butt ? { label: 'Кинути', name: cig.kind === 'stick' ? 'Кинути стік' : 'Кинути бичок', icon: 'toss', run: () => onAim(true) } : { label: 'Сховати', name: 'Сховати вейп', icon: 'toss', run: onPutAway };
  const aim = cig.target === 'bin' ? { t: `В урну: +${BUTT_AURA.bin} аури`, tone: 'good' } : cig.target === 'street' ? { t: `Мимо урни: ${BUTT_AURA.street} аури`, tone: 'bad' } : { t: 'Потягніть по сцені, куди кинути', tone: undefined };
  const note = lighting ? (cig.kind === 'cig' ? `Підпалюю ${FIRE[cig.lighter]}` : cig.kind === 'stick' ? 'Нагрівач гріє стік' : 'Вмикаю вейп') : cig.aim ? aim.t : out ? (cig.kind === 'cig' ? 'Догоріла до фільтра' : cig.kind === 'stick' ? 'Стік скінчився' : 'Затяжки скінчилися') : '';
  const acts = cig.aim || out || lighting ? [] : kit.ash ? [tap, toss] : [toss];
  return (
    <>
      <section className="pad-status" aria-label={what}>
        <span>{what}</span>
        <div className="cig" role="meter" aria-label={`Залишок: ${what.toLowerCase()}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cig.left * 100)}>
          <i /><b style={{ width: `${cig.left * 72}%` }} />{!out && !lighting && kit.ash && <em />}{kit.ash && <s style={{ width: `${cig.ash * 72}%` }} />}
        </div>
        {note && <p role="status" data-tone={cig.aim ? aim.tone : undefined}>{note}</p>}
      </section>
      <Pad label={what} busy={cig.busy} keys={keys}
        main={cig.aim ? { label: 'Не кидати', icon: 'toss', off: true, run: () => onAim(false) } : out ? toss : puff}
        acts={acts} />
    </>
  );
}
