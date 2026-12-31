'use client';

import { type FormEvent, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useAuth } from '@/shared/auth/auth-context';
import { Notice } from '@/shared/ui/ui';

/**
 * Sign-in control. Shows a Google OAuth button in Supabase mode or a passwordless email/name form in dev mode.
 *
 * @param props - Component properties.
 * @returns Rendered authentication action button or dev-mode login form.
 */
export function LoginPanel({
  ownerHint = false,
  hideDevInfo = false,
  redirectTo,
}: {
  /** Pre-fills owner credentials and displays an `OWNER_EMAILS` hint in dev mode. */
  ownerHint?: boolean;
  /** Hides the inline dev-mode info toggle when the parent container already provides one. */
  hideDevInfo?: boolean;
  /** Relative or absolute URL to redirect to after Google OAuth completes. */
  redirectTo?: string;
}) {
  const { mode, signInWithGoogle, signInDev, error } = useAuth();
  const [email, setEmail] = useState(ownerHint ? 'dueno@cva.test' : 'cliente@cva.test');
  const [name, setName] = useState(ownerHint ? 'Dueño de prueba' : 'Clienta de prueba');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [showDevInfo, setShowDevInfo] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFailure(null);
    try {
      await action();
    } catch (cause) {
      setFailure(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {(failure ?? error) && <Notice kind="error">{failure ?? error}</Notice>}

      {mode === 'supabase' ? (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(() =>
              signInWithGoogle(
                redirectTo ? new URL(redirectTo, window.location.origin).toString() : undefined,
              ),
            )
          }
          className="btn btn-outline w-full"
        >
          {busy ? 'Abriendo Google…' : 'Continuar con Google'}
        </button>
      ) : (
        <form
          className="relative flex w-full flex-col gap-3"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void run(() => signInDev(email, name));
          }}
        >
          {!hideDevInfo && (
            <>
              <button
                type="button"
                aria-label="Aviso de modo desarrollo"
                aria-expanded={showDevInfo}
                title="Aviso de modo desarrollo"
                onClick={() => setShowDevInfo((prev) => !prev)}
                className="absolute right-0 -top-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-tint/70 text-acc transition-colors hover:border-acc hover:bg-tint"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5"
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
              {showDevInfo && (
                <div className="pr-9">
                  <Notice>
                    Modo desarrollo: entrás con cualquier email, sin contraseña.
                    {ownerHint && ' Para ver el panel usá un email que figure en OWNER_EMAILS de la API.'}
                  </Notice>
                </div>
              )}
            </>
          )}
          <div>
            <label htmlFor="dev-email" className="label">
              Email
            </label>
            <input id="dev-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="dev-name" className="label">
              Nombre
            </label>
            <input id="dev-name" required value={name} onChange={(e) => setName(e.target.value)} className="field" />
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      )}
    </div>
  );
}
