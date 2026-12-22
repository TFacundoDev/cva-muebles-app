import Link from 'next/link';
import { LoginPanel } from '@/modules/auth';
import { AdminDevInfoButton } from '../components/admin-dev-info-button';
import { FurnitureBackdrop } from '../components/furniture-backdrop';

/**
 * Vista de ingreso al panel de administración a pantalla completa.
 * Responsive: tarjeta compacta de 1 columna en celular y diseño amplio de 2 columnas
 * en computadora, manteniendo la identidad en nogal oscuro (bg-ink) y el fondo
 * ilustrado de muebles visible en todos los tamaños de pantalla.
 */
export function AdminLoginView() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-bg px-4 py-10 sm:px-6">
      <FurnitureBackdrop />

      <main className="relative z-10 w-full max-w-[420px] md:max-w-[800px]">
        <div className="overflow-hidden rounded-2xl border border-line/80 bg-white/95 shadow-[0_24px_60px_-20px_rgba(45,31,22,0.22)] backdrop-blur-[2px] md:grid md:grid-cols-[1fr_1.1fr]">
          {/* Cabecera en celular / columna izquierda en computadora (nogal oscuro) */}
          <div className="relative flex flex-col justify-between gap-4 bg-ink px-6 py-5 text-white md:min-h-[380px] md:gap-8 md:p-9">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className="absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-35 blur-2xl md:h-48 md:w-48"
                style={{ background: 'radial-gradient(circle, rgba(138, 74, 40, 0.75) 0%, transparent 70%)' }}
              />
              {/* Trazo fino de carpintería/mueble visible en desktop */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 220"
                fill="none"
                className="absolute -bottom-5 -right-6 hidden h-48 w-56 text-tint opacity-[0.13] md:block"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M52 138 V72 C52 54 66 44 88 44 H172 C194 44 208 54 208 72 V138" />
                <path d="M36 122 C36 106 58 106 58 122 V154 H202 V122 C202 106 224 106 224 122 V166 C224 176 216 184 206 184 H54 C44 184 36 176 36 166 Z" />
                <path d="M68 184 L62 212 M192 184 L198 212" />
                <path d="M58 128 H202" strokeDasharray="4 4" strokeWidth="1.1" />
              </svg>
            </div>

            <div className="relative z-20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 flex-none items-center justify-center rounded-lg border border-white/20 bg-white/10 text-tint md:h-8 md:w-8"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" />
                    <path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 1 1 4 0v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4Z" />
                    <path d="M6 19v2M18 19v2" />
                  </svg>
                </span>
                <span className="font-serif text-[15px] font-bold tracking-tight text-tint md:text-[17px]">
                  CVA · Panel
                </span>
              </div>

              <AdminDevInfoButton />
            </div>

            <div className="relative z-10 flex flex-col gap-1.5 md:gap-3">
              <h1 className="font-serif text-[26px] font-bold leading-tight text-white md:text-[34px]">
                Ingresar al panel
              </h1>
              <p className="text-sm leading-relaxed text-white/75 md:max-w-[30ch] md:text-[15px]">
                Entrá con la cuenta del negocio para cargar muebles y moderar la galería.
              </p>
            </div>

            {/* Vuelta a la tienda en desktop (columna izquierda) */}
            <div className="relative z-10 hidden md:block">
              <Link
                href="/"
                className="inline-flex min-h-9 items-center gap-2 text-[14px] font-semibold text-tint transition-colors hover:text-white hover:underline"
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
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                Volver a la tienda
              </Link>
            </div>
          </div>

          {/* Cuerpo en celular / columna derecha en computadora */}
          <div className="flex w-full flex-col justify-center bg-white/95 px-6 py-5 md:p-9">
            <div className="mb-5 hidden md:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Acceso</p>
              <h2 className="mt-1 font-serif text-[22px] font-bold leading-tight text-ink">Iniciá sesión</h2>
            </div>

            <LoginPanel ownerHint hideDevInfo />

            {/* Vuelta a la tienda en celular */}
            <div className="mt-4 border-t border-line/70 pt-3.5 md:hidden">
              <Link
                href="/"
                className="inline-flex min-h-9 items-center gap-2 text-[14px] font-semibold text-acc transition-colors hover:text-acc-dark hover:underline"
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
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                Volver a la tienda
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
