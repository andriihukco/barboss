import type { CigState } from '../scene/cigarette';
import { Pad, type PadAct } from './Pad';

/** What a butt does to the aura; the server decides, this is only shown while aiming, so the result is known before the throw. */
export const BUTT_AURA = { bin: 2, street: -5 } as const;

/**
 * The lit cigarette: its state sits in the top-left corner (how much is left, how much ash), the hand's actions are thumb buttons low on the right.
 * «Кинути» turns the next drag on the scene into aiming: an arc shows where the butt lands, green over an urn. Letting go throws it.
 * Walking off with it drops the butt on the pavement.
 */
export function SmokeBar({ cig, onPuff, onTap, onAim, keys = true }: { cig: CigState; onPuff: () => void; onTap: () => void; onAim: (on: boolean) => void; keys?: boolean }) {
  const out = cig.left <= 0.01;
  const puff: PadAct = { label: 'Затягнутися', icon: 'smoke', run: onPuff };
  const tap: PadAct = { label: 'Струсити', name: 'Струсити попіл', icon: 'ash', run: onTap, disabled: cig.ash < 0.02 };
  const toss: PadAct = { label: 'Кинути', name: 'Кинути бичок', icon: 'toss', run: () => onAim(true) };
  const aim = cig.target === 'bin' ? { t: `В урну: +${BUTT_AURA.bin} аури`, tone: 'good' } : cig.target === 'street' ? { t: `Мимо урни: ${BUTT_AURA.street} аури`, tone: 'bad' } : { t: 'Потягніть по сцені, куди кинути', tone: undefined };
  return (
    <>
      <section className="pad-status" aria-label="Цигарка">
        <div className="cig" role="meter" aria-label="Залишок цигарки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cig.left * 100)}>
          <i /><b style={{ width: `${cig.left * 72}%` }} />{!out && <em />}<s style={{ width: `${cig.ash * 72}%` }} />
        </div>
        {cig.aim ? <p role="status" data-tone={aim.tone}>{aim.t}</p> : out && <p role="status">Догоріла до фільтра</p>}
      </section>
      <Pad label="Цигарка" busy={cig.busy} keys={keys}
        main={cig.aim ? { label: 'Не кидати', icon: 'toss', off: true, run: () => onAim(false) } : out ? toss : puff}
        acts={cig.aim || out ? [] : [tap, toss]} />
    </>
  );
}
