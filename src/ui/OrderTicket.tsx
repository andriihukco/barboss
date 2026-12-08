import { glass, layer } from './tokens';

/** A drink ordered from the player behind the counter: where it stands in the line, and a way out. Nothing is paid until it is served. */
export function OrderTicket({ drink, price, place, by, onCancel }: { drink: string; price: number; /** No place yet: the order is on its way to the bar. */ place?: number; by?: string; onCancel: () => void }) {
  return (
    <aside className="absolute left-1/2 top-[calc(env(safe-area-inset-top)+7.5rem)] flex w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl py-2 pl-3 pr-2" style={{ ...glass.bar, zIndex: layer.hud }} role="status">
      <div className="min-w-0 flex-1 text-sm">
        <b className="block truncate">{drink}</b>
        <span className="block">{place === undefined ? 'Передаємо замовлення…' : place === 1 ? `Готує ${by}` : `Черга: ${place}`}</span>
        <span className="block opacity-80">{price} ₴ після подачі</span>
      </div>
      <button className="btn btn-ghost min-h-11 shrink-0" onClick={onCancel}>Скасувати</button>
    </aside>
  );
}
