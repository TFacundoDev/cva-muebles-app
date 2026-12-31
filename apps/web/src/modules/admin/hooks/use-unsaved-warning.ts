'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Links, plus controls marked as leaving the page (sign out). */
const LEAVING = 'a[href], [data-leaves-page]';

/** Whether a click on the element would take this tab away from the current page. */
function leavesPage(element: HTMLElement, event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (!(element instanceof HTMLAnchorElement)) return true;
  if ((element.target && element.target !== '_self') || element.hasAttribute('download')) return false;
  const url = new URL(element.href, window.location.href);
  // Fragment links stay on the page; external ones are left to the browser.
  const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
  return url.origin === window.location.origin && !samePage;
}

/**
 * Guards unsaved changes: the browser asks before closing or reloading, and in-app
 * links are held until the owner confirms.
 *
 * @remarks
 * Browser back and forward are not intercepted: the App Router cannot cancel them.
 *
 * @returns Whether a confirmation is pending, and the handlers that resolve it.
 */
export function useUnsavedWarning(dirty: boolean) {
  const [held, setHeld] = useState<HTMLElement | null>(null);
  const confirmed = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const hold = (event: MouseEvent) => {
      const element = (event.target as Element).closest?.<HTMLElement>(LEAVING);
      if (!element || confirmed.current || !leavesPage(element, event)) return;
      // Capturing on the window runs before React, so neither the link nor its handlers act.
      event.preventDefault();
      event.stopPropagation();
      setHeld(element);
    };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('click', hold, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('click', hold, true);
    };
  }, [dirty]);

  /** Repeats the held click, this time letting it through. */
  const confirm = useCallback(() => {
    setHeld(null);
    confirmed.current = true;
    held?.click();
    confirmed.current = false;
  }, [held]);

  const cancel = useCallback(() => {
    setHeld(null);
    held?.focus();
  }, [held]);

  return { open: held !== null, confirm, cancel };
}
