import { RIDE_SECONDS } from '../scene/busride';

/**
 * Shown while the player rides the bus: where it goes, how much of the way is left, and a way to get there at once.
 * The bar under the line fills over the ride: the time left without a number to read.
 */
export function BusRide({ to, onLeave }: { to: string; onLeave: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      <div className="w-full max-w-xs overflow-hidden rounded-2xl bg-black/60 px-4 py-2 text-center text-white">
        <p className="text-sm font-bold">Їдете до зупинки «{to}»</p>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
          <div className="h-full origin-left rounded-full bg-amber-300" style={{ animation: `bus-ride ${RIDE_SECONDS}s linear forwards` }} />
        </div>
      </div>
      <button className="btn btn-primary pointer-events-auto min-h-11" onClick={onLeave}>Вийти на зупинці</button>
      <style>{'@keyframes bus-ride { from { transform: scaleX(0) } to { transform: scaleX(1) } }'}</style>
    </div>
  );
}
