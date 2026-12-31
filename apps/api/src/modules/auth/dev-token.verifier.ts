import { createHash } from 'node:crypto';
import type { TokenVerifier, VerifiedIdentity } from './token-verifier.port.js';

/**
 * Development-only {@link TokenVerifier} adapter accepting unsigned `dev.<base64url>` tokens.
 *
 * @remarks
 * Enables local testing without Supabase; forbidden when `NODE_ENV=production` by `AppConfig`.
 */
export class DevTokenVerifier implements TokenVerifier {
  /**
   * Decodes and validates a development token payload containing an email and optional name.
   *
   * @param token - Unsigned `dev.<base64url>` token string.
   * @returns Deterministic verified identity derived from the email address.
   * @throws `Error` when the token prefix or email payload is invalid.
   */
  async verify(token: string): Promise<VerifiedIdentity> {
    if (!token.startsWith('dev.')) throw new Error('Token de desarrollo inválido');
    const data = JSON.parse(Buffer.from(token.slice(4), 'base64url').toString('utf8')) as {
      email?: string;
      name?: string;
    };
    if (!data.email?.includes('@')) throw new Error('Token de desarrollo sin email');
    const email = data.email.toLowerCase();
    const id = `dev-${createHash('sha1').update(email).digest('hex').slice(0, 16)}`;
    return { id, email, name: data.name?.trim() || email.split('@')[0] };
  }
}
