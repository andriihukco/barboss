import type { CigState } from '../scene/cigarette';

/** What a butt does to the aura; the server decides, these are only shown so the choice is clear before it is made. */
export const BUTT_AURA = { bin: 2, street: -5 } as const;

/**
 * The lit cigarette: how much is left and how much ash hangs on it, a drag, a tap of the ash, and where the butt goes.
 * One primary action: a drag while there is something to smoke, then the urn. Walking off with it drops the butt on the pavement.
 */
export function SmokeBar({ cig, onPuff, onTap, onDrop }: { cig: CigState; onPuff: () => void; onTap: () => void; onDrop: (place: 'bin' | 'street') => void }) {
  const out = cig.left <= 0.01, hold = cig.busy || cig.carrying;
  return (
    <section className="panel smoke-bar" aria-label="Цигарка" aria-busy={cig.carrying}>
      <div className="cig" role="meter" aria-label="Залишок цигарки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cig.left * 100)}>
        <i /><b style={{ width: `${cig.left * 72}%` }} />{!out && <em />}<s style={{ width: `${cig.ash * 72}%` }} />
      </div>
      {cig.carrying ? <p className="text-center text-sm font-bold" role="status">Несете бичок до урни</p> : (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            {out ? <button className="btn btn-primary min-h-11" disabled={hold} onClick={() => onDrop('bin')}>Викинути в урну <span aria-label={`плюс ${BUTT_AURA.bin} аури`}>+{BUTT_AURA.bin}</span></button>
              : <button className="btn btn-primary min-h-11" disabled={hold} onClick={onPuff}>Затягнутися</button>}
            <button className="btn btn-ghost min-h-11 disabled:opacity-50" disabled={hold || cig.ash < 0.02 || out} onClick={onTap}>Струсити попіл</button>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {!out && <button className="btn btn-ghost min-h-11 disabled:opacity-50" disabled={hold} onClick={() => onDrop('bin')}>В урну <span aria-label={`плюс ${BUTT_AURA.bin} аури`}>+{BUTT_AURA.bin}</span></button>}
            <button className="btn btn-ghost min-h-11 disabled:opacity-50" disabled={hold} onClick={() => onDrop('street')}>На тротуар <span aria-label={`мінус ${-BUTT_AURA.street} аури`}>{BUTT_AURA.street}</span></button>
          </div>
          <p className="text-center text-xs opacity-75">Якщо піти з цигаркою, бичок упаде на тротуар</p>
        </>
      )}
    </section>
  );
}
