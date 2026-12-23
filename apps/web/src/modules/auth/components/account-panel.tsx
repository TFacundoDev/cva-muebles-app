'use client';

import Link from 'next/link';
import { useAuth } from '@/shared/auth/auth-context';
import { DevModeInfoButton } from '@/shared/ui/dev-mode-info-button';
import { Icon, Spinner } from '@/shared/ui/ui';
import { LoginPanel } from './login-panel';

function getInitials(name?: string | null) {
  if (!name) return 'CV';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Página /ingresar: muestra el login o, si ya entró, a dónde puede ir. */
export function AccountPanel() {
  const { status, me, signOut } = useAuth();
  if (status === 'loading') {
    return (
      <div className="mx-auto flex w-full max-w-[800px] justify-center py-8">
        <Spinner />
      </div>
    );
  }

  const isGuest = status === 'guest';
  const isOwner = me?.role === 'owner';

  return (
    <div className="mx-auto w-full max-w-[800px] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_20px_50px_-20px_rgba(31,27,24,0.18)] md:grid md:grid-cols-[1fr_1.1fr]">
      <div className="relative flex flex-col justify-between gap-6 bg-ink p-6 text-[#faf8f5] md:min-h-[360px] md:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-35 blur-2xl md:h-48 md:w-48"
            style={{ background: 'radial-gradient(circle, rgba(158, 74, 40, 0.8) 0%, transparent 70%)' }}
          />
        </div>

        <div className="relative z-20 flex items-center justify-between gap-3">
          <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#e08c69]">Mi cuenta</span>
          {isGuest && <DevModeInfoButton />}
        </div>

        <div className="relative z-10 flex flex-col gap-3">
          <h1 className="font-serif text-[30px] font-bold leading-tight text-[#faf8f5] md:text-[36px]">
            {isGuest ? 'Ingresar' : 'Tu cuenta'}
          </h1>
          <p className="text-[15px] leading-relaxed text-white/75">
            {isGuest
              ? 'Entrá con tu cuenta para subir fotos de tus muebles a la galería.'
              : 'Ya iniciaste sesión. Desde acá podés compartir fotos de tus muebles en la galería.'}
          </p>
        </div>

        <div className="relative z-10 hidden md:block">
          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-2 text-[14px] font-semibold text-tint transition-colors hover:text-white hover:underline"
          >
            <Icon name="left" size={16} />
            Volver a la tienda
          </Link>
        </div>
      </div>

      <div className="flex w-full flex-col justify-center bg-white p-6 md:p-9">
        {isGuest ? (
          <>
            <div className="mb-5 hidden md:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Acceso</p>
              <h2 className="mt-1 font-serif text-[22px] font-bold leading-tight text-ink">Iniciá sesión</h2>
            </div>
            <LoginPanel hideDevInfo />
          </>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3.5 rounded-xl border border-line bg-bg/70 p-4">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-ink font-serif text-[16px] font-bold text-[#faf8f5]"
              >
                {getInitials(me?.displayName)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{me?.displayName}</p>
                <p className="truncate text-[13px] text-muted">{me?.email}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <Link href="/galeria/subir" className="btn btn-primary w-full">
                Subir mi foto
              </Link>
              {isOwner && (
                <Link href="/admin" className="btn btn-outline w-full">
                  Ir al panel
                </Link>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className="mt-1 inline-flex min-h-10 w-full items-center justify-center rounded-full text-[14px] font-semibold text-muted transition-colors hover:bg-tint hover:text-ink"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 border-t border-line/70 pt-4 md:hidden">
          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-2 text-[14px] font-semibold text-acc transition-colors hover:text-acc-dark hover:underline"
          >
            <Icon name="left" size={16} />
            Volver a la tienda
          </Link>
        </div>
      </div>
    </div>
  );
}
