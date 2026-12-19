import { useLayoutEffect, useRef } from "react";

const openers = new WeakMap<Element, HTMLElement>();
const controls = 'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, [tabindex="0"]';

// The city sheet and the service popup can each be replaced by a quote form.
// Remember the trigger outside the closing panel while it animates away.
export function quoteReturnTarget() {
  const active = document.activeElement;
  const dialog = active?.closest('[role="dialog"]');
  return (dialog && openers.get(dialog)) || (active instanceof HTMLElement ? active : null);
}

export function useDialogFocus() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const opener = document.activeElement;
    if (opener instanceof HTMLElement) openers.set(panel, opener);
    const close = panel.querySelector<HTMLElement>('button[aria-label^="Close"]');
    close?.focus({ preventScroll: true });
    function wrap(e: KeyboardEvent) {
      if (e.key !== "Tab" || e.defaultPrevented || !panel) return;
      const active = document.activeElement;
      if (active?.closest('[role="dialog"]') !== panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(controls)).filter(
        (el) => el.getClientRects().length,
      );
      const first = items.at(0),
        last = items.at(-1);
      if (!first || !last) return;
      if (e.shiftKey ? active === first : active === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
    panel.addEventListener("keydown", wrap);
    return () => {
      panel.removeEventListener("keydown", wrap);
      if (opener instanceof HTMLElement && panel.contains(document.activeElement))
        opener.focus({ preventScroll: true });
      openers.delete(panel);
    };
  }, []);
  return ref;
}
