import { NICK_MAX, nickProblem } from '../game/names';

const WHY = { nick_form: '4–25 символів: літери, цифри, # @ ? \' _', nick_rude: 'Такий нікнейм заборонено', nick_reserved: 'Цей нікнейм зарезервовано' };
/** The nickname everybody sees. Whether it is free is known only after saving. */
export const Dice = ({ className = 'h-5 w-5' }: { className?: string }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="2.6" /></svg>;
export function Nick({ value, onChange, onEnter, dice }: { value: string; onChange: (v: string) => void; onEnter?: () => void; dice?: () => void }) {
  const problem = nickProblem(value);
  return (
    <div className="w-full min-w-0">
      <div className="relative">
        <input aria-label="Нікнейм" placeholder="Нікнейм" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={NICK_MAX} value={value} aria-invalid={!!value && !!problem} aria-describedby="nick-why" onChange={(e) => onChange(e.target.value.trim())} onKeyDown={(e) => { if (e.key === 'Enter' && !problem) onEnter?.(); }} className={`field w-full text-lg ${dice ? '!pr-14' : ''}`} />
        {dice && <button type="button" className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl bg-cream-2 text-cherry active:scale-90" aria-label="Випадкове ім’я" title="Випадкове ім’я" onClick={dice}><Dice /></button>}
      </div>
      {problem && <p id="nick-why" className={`mt-1 text-xs font-bold ${value && problem !== 'nick_form' ? 'text-cherry' : 'text-wood/75'}`}>{WHY[problem]}</p>}
    </div>
  );
}
