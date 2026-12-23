'use client';

import { useState } from 'react';
import { useAuth } from '@/shared/auth/auth-context';

/**
 * Botón discreto de aviso de modo desarrollo para la esquina superior derecha
 * de las tarjetas oscuras de acceso. Solo se muestra cuando `mode === 'dev'`.
 */
export function DevModeInfoButton({ message }: { message?: string }) {
  const { mode } = useAuth();
  const [open, setOpen] = useState(false);

  if (mode !== 'dev') return null;

  return (
    <div className="relative flex-none">
      <button
        type="button"
        aria-label="Aviso de modo desarrollo"
        aria-expanded={open}
        title="Aviso de modo desarrollo"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-tint transition-colors hover:border-white/45 hover:bg-white/20 hover:text-white"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      </button>

      {open && (
        <div
          role="note"
          className="absolute right-0 top-10 z-20 w-[260px] rounded-xl border border-line bg-white p-3 text-[12.5px] leading-relaxed text-ink shadow-[0_14px_32px_-8px_rgba(31,27,24,0.35)] sm:w-[280px]"
        >
          {message ?? 'Modo desarrollo: entrás con cualquier email, sin contraseña.'}
        </div>
      )}
    </div>
  );
}
