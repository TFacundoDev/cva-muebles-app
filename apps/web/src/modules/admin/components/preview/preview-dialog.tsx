'use client';

import { useEffect, useId, useRef } from 'react';
import { Icon } from '@/shared/ui/ui';
import { PreviewPanel, type PreviewProps } from './preview-panel';

/**
 * Full screen preview for screens without room for the side column.
 * It covers the admin bottom bar, closes with Escape, and returns focus on close.
 *
 * @returns Modal dialog.
 */
export function PreviewDialog({ onClose, onFeature, ...preview }: PreviewProps & { onClose(): void }) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      // Keeps keyboard focus inside the dialog.
      const items = [...(dialog.current?.querySelectorAll<HTMLElement>('button, iframe') ?? [])];
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0])?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col gap-2 bg-panel px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-2"
    >
      <div className="flex flex-none items-center justify-between gap-3">
        <h2 id={titleId} className="text-[20px]">
          Vista previa
        </h2>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Cerrar la vista previa"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-white"
        >
          <Icon name="x" size={20} />
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <PreviewPanel {...preview} onFeature={onFeature} />
      </div>
    </div>
  );
}
