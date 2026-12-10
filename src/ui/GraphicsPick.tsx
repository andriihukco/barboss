import { Poly } from './Icons';
import type { Pref, Tier } from '../scene/quality';

const OPTIONS: [Pref, string, string][] = [
  ['auto', 'Авто', 'Гра сама підбере вигляд за вашим пристроєм'],
  ['high', 'Висока', 'Дерево з волокнами, метал і м’яке світло. Потребує сильнішого пристрою'],
  ['low', 'Низька', 'Простий вигляд: найплавніше на слабких телефонах'],
];

/**
 * The look of the bar: three choices and what each one costs. The choice is kept on the device and applies on the next start,
 * so when it differs from what is running the card says so and offers the restart.
 * `running` is the look drawn now; `wanted` is what the saved choice gives on this device.
 */
export function GraphicsPick({ pref, running, wanted, onPick, onReload }: { pref: Pref; running: Tier; wanted: Tier; onPick: (p: Pref) => void; onReload: () => void }) {
  const stale = running !== wanted;
  return (
    <section aria-label="Графіка">
      <div className="ph-group" role="radiogroup" aria-label="Вигляд бару">
        {OPTIONS.map(([id, name, note]) => (
          <label key={id} className="ph-wide ph-opt">
            <Poly name="view" size={30} />
            <span className="grow"><b>{name}</b><small>{note}</small></span>
            {pref === id && <em>Обрано</em>}
            <input type="radio" name="graphics" value={id} checked={pref === id} onChange={() => onPick(id)} />
          </label>
        ))}
      </div>
      <p className="ph-hint left" role="status">
        {stale ? 'Зміна запрацює після перезавантаження.' : `Зараз у грі: ${running === 'high' ? 'висока графіка' : 'низька графіка'}.`}
      </p>
      {stale && <button className="ph-pill" onClick={onReload}>Перезавантажити гру</button>}
    </section>
  );
}
