import { useEffect } from 'react';
import { PARTY } from '../game/party';
import type { Call } from '../net/party';

/** Somebody in the hall is gathering a table. It does not cover the bar and goes away by itself. */
export function TableCall({ call, onYes, onNo }: { call: Call; onYes: () => void; onNo: () => void }) {
  useEffect(() => { const t = setTimeout(onNo, 20000); return () => clearTimeout(t); }, [call]); // eslint-disable-line
  return (
    <div role="alertdialog" aria-label="Запрошення до столу" className="panel absolute left-1/2 top-20 z-40 w-[min(360px,94vw)] -translate-x-1/2 p-4 text-center">
      <p className="mb-3 font-bold">{call.name} збирає стіл: {PARTY[call.game].title}</p>
      <div className="grid grid-cols-2 gap-2"><button className="btn btn-primary" onClick={onYes}>Сісти</button><button className="btn btn-ghost" onClick={onNo}>Не зараз</button></div>
    </div>
  );
}
