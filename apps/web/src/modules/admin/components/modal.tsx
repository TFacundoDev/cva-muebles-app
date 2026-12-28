'use client';

import { type ReactNode, useEffect, useId, useRef } from 'react';
import { Icon } from '@/shared/ui/ui';
import { WoodGrain } from './shell/wood-grain';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), iframe';

/**
 * Dialog with a wooden header. Escape, the close button, and a click outside close it, unless
 * it is busy. Focus moves in on open, stays inside, and goes back to the opener.
 *
 * @returns Modal dialog.
 */
export function Modal({
  title,
  wide = false,
  busy = false,
  onClose,
  children,
}: {
  title: string;
  /** Fills most of the screen instead of fitting a form. */
  wide?: boolean;
  busy?: boolean;
  onClose(): void;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const field = dialog.current?.querySelector<HTMLElement>('input:not(:disabled)');
    (field ?? dialog.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const items = [...(dialog.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0])?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        disabled={busy}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-ink/60"
      />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`card relative flex max-h-full w-full flex-col overflow-hidden shadow-xl ${wide ? 'h-full max-w-[1200px]' : 'max-w-[460px]'}`}
      >
        <div className="relative flex flex-none items-center justify-between gap-3 overflow-hidden bg-oak py-3 pr-3 pl-5 text-white">
          <WoodGrain horizontal className="opacity-[0.12]" />
          <h2 id={titleId} className="relative min-w-0 truncate text-[21px]">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            disabled={busy}
            onClick={onClose}
            className="relative flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full bg-white text-ink focus-visible:outline-tint"
          >
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
