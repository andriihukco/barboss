import { useEffect, useState, type RefObject } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * For a dialog that lies over the screen: puts focus inside when it opens (on whatever asks for it with `autoFocus`, else on the dialog itself),
 * keeps Tab and Shift+Tab inside, and gives focus back to what had it before when the dialog goes away.
 * Dialogs inside dialogs work: only the innermost `aria-modal` one moves the focus.
 */
export function useFocusScope(root: RefObject<HTMLElement | null>): void {
  // Taken while rendering: a button inside the dialog with `autoFocus` has the focus already when the effects run.
  const [opener] = useState(() => (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      const at = document.activeElement;
      if (e.key !== 'Tab' || !at || at.closest('[aria-modal="true"]') !== el) return;
      const list = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.getClientRects().length > 0);
      if (!list.length) { e.preventDefault(); return; }
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [root, opener]);
}
