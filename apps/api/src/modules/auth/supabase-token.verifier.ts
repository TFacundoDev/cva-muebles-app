import { createRemoteJWKSet, type JWTPayload, jwtVerify } from 'jose';
import { LoginMethodNotAllowedError, type TokenVerifier, type VerifiedIdentity } from './token-verifier.port.js';

interface SupabaseClaims extends JWTPayload {
  email?: string;
  /** Lo escribe solo el servidor de Supabase. */
  app_metadata?: { provider?: unknown; providers?: unknown };
  /** Lo puede editar cada usuario: sirve para mostrar el nombre, nunca para dar permisos. */
  user_metadata?: { full_name?: string; name?: string };
}

/**
 * ADAPTADOR: Supabase Auth.
 * Los proyectos nuevos firman con claves asimétricas y publican las públicas
 * en un JWKS; los viejos firman con un secreto compartido (HS256). Si se
 * configura SUPABASE_JWT_SECRET se usa el secreto; si no, el JWKS.
 *
 * Solo entran cuentas creadas con Google. El rol de dueño sale del email, y con
 * Google el email está comprobado; con email y contraseña, si alguien activara
 * ese registro sin confirmación, cualquiera podría anotarse con el del dueño.
 */
export class SupabaseTokenVerifier implements TokenVerifier {
  private readonly issuer: string;
  private readonly secret: Uint8Array | null;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(supabaseUrl: string, jwtSecret: string) {
    const base = supabaseUrl.replace(/\/$/, '');
    this.issuer = `${base}/auth/v1`;
    this.secret = jwtSecret ? new TextEncoder().encode(jwtSecret) : null;
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`));
  }

  async verify(token: string): Promise<VerifiedIdentity> {
    const options = { issuer: this.issuer, audience: 'authenticated' };
    const { payload } = this.secret
      ? await jwtVerify<SupabaseClaims>(token, this.secret, options)
      : await jwtVerify<SupabaseClaims>(token, this.jwks, options);

    if (!payload.sub || !payload.email) throw new Error('El token no trae usuario');
    assertGoogleAccount(payload.app_metadata);
    const name =
      payload.user_metadata?.full_name ?? payload.user_metadata?.name ?? payload.email.split('@')[0];
    return { id: payload.sub, email: payload.email.toLowerCase(), name };
  }
}

/**
 * Mira `provider` (con qué se creó la cuenta) y no alcanza con que Google figure
 * en `providers` (todo lo vinculado): alguien podría registrar antes el email del
 * dueño con contraseña y, cuando el dueño entre con Google, Supabase vincula las
 * dos cosas en la misma cuenta. Ese intruso tendría "google" en la lista.
 */
function assertGoogleAccount(metadata: SupabaseClaims['app_metadata']): void {
  const providers = metadata?.providers;
  const googleUnlinked = providers !== undefined && !(Array.isArray(providers) && providers.includes('google'));
  if (metadata?.provider !== 'google' || googleUnlinked) {
    throw new LoginMethodNotAllowedError('Esta cuenta no se creó con Google. Solo se puede entrar con Google');
  }
}
