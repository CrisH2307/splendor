import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

/**
 * A button that has the focus can leave the page or be switched off, like "Got it", or a jar once your turn is over.
 * Then the part of the page it stood in takes the focus, so keys and screen readers go on from there.
 */
export function useKeptFocus(): void {
  const path = useRef<HTMLElement[]>([]);
  useEffect(() => {
    const note = (e: FocusEvent) => { path.current = e.composedPath().filter((el) => el instanceof HTMLElement); };
    addEventListener('focusin', note);
    return () => removeEventListener('focusin', note);
  }, []);
  // After every drawing of the page.
  useLayoutEffect(() => {
    const [button, ...around] = path.current;
    if (!button || (button.isConnected && !button.matches(':disabled'))) return;
    if (document.activeElement !== document.body && document.activeElement !== button) return;
    const part = around.find((el) => el.isConnected && el.matches('section, header, footer, .app'));
    if (!part) return;
    part.tabIndex = -1;
    part.focus({ preventScroll: true });
  });
}
