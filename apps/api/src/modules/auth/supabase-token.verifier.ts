import { createRemoteJWKSet, type JWTPayload, jwtVerify } from 'jose';
import { LoginMethodNotAllowedError, type TokenVerifier, type VerifiedIdentity } from './token-verifier.port.js';

interface SupabaseClaims extends JWTPayload {
  email?: string;
  /** Written exclusively by the Supabase server. */
  app_metadata?: { provider?: unknown; providers?: unknown };
  /** Editable by each user: used for display name only, never for authorization. */
  user_metadata?: { full_name?: string; name?: string };
}

/**
 * ADAPTER: Supabase Auth.
 * Newer projects sign with asymmetric keys and publish public keys via JWKS;
 * older ones sign with a shared secret (HS256). Uses the secret if
 * SUPABASE_JWT_SECRET is set; otherwise falls back to JWKS.
 *
 * Only Google-created accounts are allowed. Owner role is derived from email,
 * and Google guarantees a verified email; with email/password, if unconfirmed
 * signups were enabled, anyone could register using the owner's address.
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
 * Checks `provider` (how the account was created), not just whether Google appears
 * in `providers` (all linked methods): an attacker could pre-register the owner's
 * email with a password, and when the owner later logs in with Google, Supabase
 * links both into the same account, putting "google" in the list.
 */
function assertGoogleAccount(metadata: SupabaseClaims['app_metadata']): void {
  const providers = metadata?.providers;
  const googleUnlinked = providers !== undefined && !(Array.isArray(providers) && providers.includes('google'));
  if (metadata?.provider !== 'google' || googleUnlinked) {
    throw new LoginMethodNotAllowedError('Esta cuenta no se creó con Google. Solo se puede entrar con Google');
  }
}
