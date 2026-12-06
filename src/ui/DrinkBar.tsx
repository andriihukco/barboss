import type { DrinkState } from '../scene/drink';

/** What the glass does to the aura; the server decides, these are only shown so the choice is clear before it is made. */
export const GLASS_AURA = { tray: 2, floor: -3 } as const;

/**
 * The player's glass: how much is left, a sip, and putting it down. One primary action: a sip while there is drink, then the dish table.
 * At the dish table in the scullery the glass earns aura; put down anywhere else, or dropped for something that needs the hand, it costs aura.
 */
export function DrinkBar({ glass, onSip, onPut }: { glass: DrinkState; onSip: () => void; onPut: () => void }) {
  const empty = glass.left <= 0.01, put = glass.table ? `Поставити на стіл +${GLASS_AURA.tray}` : `Поставити тут ${GLASS_AURA.floor}`;
  return (
    <section className="panel smoke-bar" aria-label={`Склянка: ${glass.name}`} aria-busy={glass.busy}>
      <div className="flex items-center gap-2 text-sm font-bold">
        <span>{glass.name}</span>
        <progress className="progress progress-warning w-28" max={1} value={glass.left} aria-label="Залишок напою" />
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {!empty && <button className="btn btn-primary min-h-11" disabled={glass.busy} onClick={onSip}>Відпити</button>}
        <button className={`btn ${empty && glass.table ? 'btn-primary' : 'btn-ghost'} min-h-11 disabled:opacity-50`} disabled={glass.busy} onClick={onPut}>{put}</button>
      </div>
      <p className="text-center text-xs opacity-75" role={empty ? 'status' : undefined}>
        {empty && !glass.table ? `Склянка порожня. Віднесіть у мийну за барною стійкою: +${GLASS_AURA.tray} аури` : `Мийна за барною стійкою: +${GLASS_AURA.tray} аури. Деінде ${GLASS_AURA.floor}`}
      </p>
    </section>
  );
}
