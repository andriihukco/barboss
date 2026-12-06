import { NICK_MAX, nickProblem } from '../game/names';
import type { NickState } from './useNickCheck';

const WHY = { nick_form: 'Від 4 до 25 символів. Літери, цифри та # @ ? _', nick_rude: 'Такий нікнейм заборонено', nick_reserved: 'Цей нікнейм зарезервовано' };
const STATUS: Partial<Record<NickState, [text: string, tone: string]>> = {
  checking: ['Перевіряємо', 'text-wood/70'], free: ['Нікнейм вільний', 'text-leaf'], taken: ['Цей нікнейм уже зайнятий', 'text-cherry'], offline: ['Немає зв’язку. Перевіримо під час збереження', 'text-wood/70'],
};
/** The nickname everybody sees. The dice sits beside the field, not inside it. */
export const Dice = ({ className = 'h-5 w-5' }: { className?: string }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="2.6" /></svg>;
const Spinner = () => <span className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-wood/25 border-t-cherry" aria-hidden />;
const Tick = () => <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.500 4.500L19 7" /></svg>;

export function Nick({ value, onChange, onEnter, dice, status }: { value: string; onChange: (v: string) => void; onEnter?: () => void; dice?: () => void; status?: NickState }) {
  const problem = nickProblem(value), shown = status && !problem ? STATUS[status] : undefined;
  return (
    <div className="w-full min-w-0">
      <div className="flex items-center gap-2">
        <input aria-label="Нікнейм" placeholder="Нікнейм" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={NICK_MAX} value={value} aria-invalid={(!!value && !!problem) || status === 'taken'} aria-describedby="nick-why" onChange={(e) => onChange(e.target.value.trim())} onKeyDown={(e) => { if (e.key === 'Enter' && !problem) onEnter?.(); }} className="field min-w-0 flex-1 text-lg" />
        {dice && <button type="button" className="btn btn-ghost !min-h-12 !w-12 shrink-0 !px-0 text-cherry active:scale-90" aria-label="Випадкове ім’я" title="Випадкове ім’я" onClick={dice}><Dice /></button>}
      </div>
      <p id="nick-why" aria-live="polite" className={`mt-1 flex min-h-5 items-center gap-1.5 text-xs font-bold ${shown ? shown[1] : value && problem !== 'nick_form' ? 'text-cherry' : 'text-wood/75'}`}>
        {problem ? WHY[problem] : shown && <>{status === 'checking' ? <Spinner /> : status === 'free' ? <Tick /> : null}{shown[0]}</>}
      </p>
    </div>
  );
}
