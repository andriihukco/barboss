/** Shown while the player rides the bus: the ride is free and takes a few seconds, and can be cut short. */
export function BusRide({ onLeave }: { onLeave: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      <p className="rounded-full bg-black/55 px-4 py-1.5 text-sm font-bold text-white">Автобус везе вас містом. Проїзд безкоштовний</p>
      <button className="btn btn-primary pointer-events-auto" onClick={onLeave}>Вийти на наступній</button>
    </div>
  );
}
