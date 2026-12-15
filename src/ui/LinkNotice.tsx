import { useEffect, useState } from 'react';
import type { LinkState } from './useLink';
import { layer } from './tokens';

const TEXT: Record<LinkState, [title: string, line: string]> = {
  lost: ['Немає зв’язку з баром', 'Повертаємо вас до зали'],
  offline: ['Немає інтернету', 'Перевірте мережу. У бар повернемо самі'],
  back: ['Ви знову в барі', ''],
  expired: ['Сеанс завершено', 'Оновіть сторінку, щоб увійти знову'],
  blocked: ['Доступ до бару закрито', 'Це рішення адміністратора'],
};

/**
 * The line to the bar is down or has just come back. It comes back by itself; the button only saves the wait. Silent: the hall falling
 * quiet is already heard, and a failing network would ring again and again. It stays in the first download, because without a network nothing more can be loaded.
 */
export function LinkNotice({ state, onRetry, onReload }: { state: LinkState; onRetry: () => void; onReload: () => void }) {
  const [trying, setTrying] = useState(false);
  useEffect(() => { if (!trying) return; const t = setTimeout(() => setTrying(false), 1500); return () => clearTimeout(t); }, [trying]);
  const [title, line] = TEXT[state];
  return (
    <section className="panel link-notice" data-state={state} style={{ zIndex: layer.alert }} aria-label="Зв’язок із баром">
      <i aria-hidden />
      <p role={state === 'back' ? 'status' : 'alert'}><b>{title}</b>{line && <span>{line}</span>}</p>
      {state === 'lost' && <button type="button" className="btn btn-primary min-h-11" disabled={trying} aria-busy={trying} onClick={() => { setTrying(true); onRetry(); }}>{trying ? 'Пробуємо' : 'Повернутися'}</button>}
      {state === 'expired' && <button type="button" className="btn btn-primary min-h-11" onClick={onReload}>Оновити</button>}
    </section>
  );
}
