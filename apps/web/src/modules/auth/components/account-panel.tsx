'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/shared/auth/auth-context';
import { DevModeInfoButton } from '@/shared/ui/dev-mode-info-button';
import { Icon, Spinner } from '@/shared/ui/ui';
import { LoginPanel } from './login-panel';

function getSafeNext(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

/**
 * Sign-in page panel (`/ingresar`) that renders the login card or redirects authenticated users
 * to the validated `next` query route (defaulting to `/mi-cuenta`).
 *
 * @returns Loading spinner, redirect notice, or two-column sign-in card.
 */
export function AccountPanel() {
  const { status } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = getSafeNext(searchParams.get('next'));
  const destination = safeNext ?? '/mi-cuenta';

  useEffect(() => {
    if (status === 'user') {
      router.replace(destination);
    }
  }, [status, destination, router]);

  if (status === 'loading') {
    return (
      <div className="mx-auto flex w-full max-w-[800px] justify-center py-8">
        <Spinner />
      </div>
    );
  }

  if (status === 'user') {
    return (
      <div className="mx-auto flex w-full max-w-[480px] flex-col items-center gap-4 rounded-2xl border border-line bg-white p-8 text-center shadow-sm">
        <Spinner label="Redirigiendo a tu cuenta…" />
        <Link href="/mi-cuenta" className="btn btn-outline">
          Ir a mi cuenta
        </Link>
      </div>
    );
  }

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
          <DevModeInfoButton />
        </div>

        <div className="relative z-10 flex flex-col gap-3">
          <h1 className="font-serif text-[30px] font-bold leading-tight text-[#faf8f5] md:text-[36px]">
            Ingresar
          </h1>
          <p className="text-[15px] leading-relaxed text-white/75">
            Entrá con tu cuenta para guardar favoritos y subir fotos de tus muebles a la galería.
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
        <div className="mb-5 hidden md:block">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Acceso</p>
          <h2 className="mt-1 font-serif text-[22px] font-bold leading-tight text-ink">Iniciá sesión</h2>
        </div>
        <LoginPanel hideDevInfo redirectTo={destination} />
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Al ingresar guardamos tu nombre y tu email.{' '}
          <Link href="/privacidad" className="text-acc underline">
            Política de privacidad
          </Link>
        </p>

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
