import { IMAGE_CONTENT_TYPES } from '@cva/shared';
import { useRef } from 'react';
import { CvaLogo } from '@/shared/ui/cva-logo';
import { Icon } from '@/shared/ui/ui';

/** Logo state and actions, from `useStoreLogo`. */
export interface LogoControls {
  url: string | null;
  busy: boolean;
  error: string | null;
  upload(file: File): Promise<void>;
  remove(): Promise<void>;
}

/**
 * Current logo with buttons to upload another one or go back to the default mark.
 *
 * @returns Settings field that saves on its own.
 */
export function LogoField({ logo }: { logo: LogoControls }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="min-w-0">
      <span className="label">Logo</span>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-16 min-w-16 items-center justify-center rounded-xl bg-ink px-3">
          <CvaLogo logoUrl={logo.url} />
        </span>
        <input
          ref={input}
          type="file"
          accept={IMAGE_CONTENT_TYPES.join(',')}
          aria-label="Imagen del logo"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Cleared so picking the same file again counts as a change.
            event.target.value = '';
            if (file) void logo.upload(file);
          }}
        />
        <button
          type="button"
          aria-disabled={logo.busy}
          onClick={() => !logo.busy && input.current?.click()}
          className="btn btn-outline min-h-11"
        >
          <Icon name="up" size={18} />
          {logo.busy ? 'Guardando…' : logo.url ? 'Cambiar logo' : 'Subir logo'}
        </button>
        {logo.url && !logo.busy && (
          <button
            type="button"
            onClick={() => void logo.remove()}
            className="min-h-11 cursor-pointer px-2 text-[14px] font-semibold text-[#9b2c1f]"
          >
            Quitar
          </button>
        )}
      </div>
      {logo.error && (
        <p role="alert" className="mt-1.5 text-[13px] font-semibold text-[#9b2c1f]">
          {logo.error}
        </p>
      )}
    </div>
  );
}
