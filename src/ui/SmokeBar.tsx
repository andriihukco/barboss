import type { CigState } from '../scene/cigarette';

/** What a butt does to the aura; the server decides, these are only shown so the choice is clear before it is made. */
export const BUTT_AURA = { bin: 2, street: -5 } as const;

/**
 * The lit cigarette: how much is left and how much ash hangs on it, and three things the hand can do: a drag, a tap of the ash, a throw.
 * «Кинути бичок» turns the next drag on the scene into aiming: an arc shows where the butt lands, green over an urn. Letting go throws it.
 * Walking off with it drops the butt on the pavement.
 */
export function SmokeBar({ cig, onPuff, onTap, onAim }: { cig: CigState; onPuff: () => void; onTap: () => void; onAim: (on: boolean) => void }) {
  const out = cig.left <= 0.01;
  return (
    <section className="panel smoke-bar" aria-label="Цигарка" aria-busy={cig.busy}>
      <div className="cig" role="meter" aria-label="Залишок цигарки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cig.left * 100)}>
        <i /><b style={{ width: `${cig.left * 72}%` }} />{!out && <em />}<s style={{ width: `${cig.ash * 72}%` }} />
      </div>
      {cig.aim ? (
        <>
          <p className="text-center text-sm font-bold" role="status">
            {cig.target === 'bin' ? `Влучить в урну: +${BUTT_AURA.bin} аури` : cig.target === 'street' ? `Мимо урни: ${BUTT_AURA.street} аури` : 'Потягніть по сцені, куди кинути'}
          </p>
          <div className="flex justify-center"><button className="btn btn-ghost min-h-11" onClick={() => onAim(false)}>Не кидати</button></div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            {!out && <button className="btn btn-primary min-h-11" disabled={cig.busy} onClick={onPuff}>Затягнутися</button>}
            <button className="btn btn-ghost min-h-11 disabled:opacity-50" disabled={cig.busy || cig.ash < 0.02 || out} onClick={onTap}>Струсити попіл</button>
            <button className={`btn ${out ? 'btn-primary' : 'btn-ghost'} min-h-11 disabled:opacity-50`} disabled={cig.busy} onClick={() => onAim(true)}>Кинути бичок</button>
          </div>
          <p className="text-center text-xs opacity-75">В урну +{BUTT_AURA.bin} аури, мимо {BUTT_AURA.street}. Піти з цигаркою — бичок на тротуарі</p>
        </>
      )}
    </section>
  );
}
