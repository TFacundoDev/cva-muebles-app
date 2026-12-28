'use client';

import { useEffect, useState } from 'react';

const TIMEOUT_MS = 20_000;

/**
 * Covers the preview until its first scene renders, and offers a retry when
 * nothing arrives in time.
 *
 * @returns Overlay filling the frame box.
 */
export function PreviewLoading({ onRetry }: { onRetry(): void }) {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg p-4 text-center text-[14px] text-muted">
      {timedOut ? (
        <>
          <p role="alert">La vista previa no responde.</p>
          <button type="button" onClick={onRetry} className="btn btn-outline min-h-11">
            Reintentar
          </button>
        </>
      ) : (
        <div role="status" className="flex flex-col items-center gap-3">
          <span
            aria-hidden="true"
            className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-acc motion-reduce:animate-none"
          />
          Cargando la vista previa…
        </div>
      )}
    </div>
  );
}
