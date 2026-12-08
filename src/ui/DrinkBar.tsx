import type { DrinkState } from '../scene/drink';
import { Poly } from './Icons';
import { Pad, type PadAct } from './Pad';

/**
 * The player's glass, in the left hand: what it is and how much is left sit in the top-left corner, a sip and putting it down are thumb buttons
 * on the left, opposite the cigarette's, so both can be used at once.
 * At the dish table in the scullery the glass earns aura; put down anywhere else, or dropped for something that needs the hand, it costs aura (the server decides).
 */
export function DrinkBar({ glass, onSip, onPut, keys = true }: { glass: DrinkState; onSip: () => void; onPut: () => void; keys?: boolean }) {
  const empty = glass.left <= 0.01;
  const sip: PadAct = { label: 'Відпити', icon: 'glass', run: onSip };
  const put: PadAct = { label: 'Поставити', name: glass.table ? 'Поставити на стіл мийної' : 'Поставити склянку тут', icon: 'tray', run: onPut };
  return (
    <>
      <section className="pad-status" aria-label={`Склянка: ${glass.name}`}>
        <span className="flex items-center gap-2"><Poly name="glass" size={20} />{glass.name}</span>
        <progress className="progress progress-warning" max={1} value={glass.left} aria-label="Залишок напою" />
        {empty && !glass.table && <p role="status">Порожня. Мийна за барною стійкою</p>}
      </section>
      <Pad side="left" label={`Склянка: ${glass.name}`} busy={glass.busy} keys={keys} main={empty ? put : sip} acts={empty ? [] : [put]} />
    </>
  );
}
