/** Identity claims extracted from a verified authentication token. */
export interface VerifiedIdentity {
  id: string;
  email: string;
  name: string;
}

/**
 * Error indicating an authentic token whose account used a disallowed sign-in method.
 *
 * @remarks
 * Distinguished from invalid tokens because re-authenticating with the same
 * account will not resolve it.
 */
export class LoginMethodNotAllowedError extends Error {}

/**
 * Authentication verification port.
 *
 * @remarks
 * The API delegates sign-in to an external provider (e.g., Supabase Auth) and
 * only verifies issued bearer tokens through this port.
 */
export abstract class TokenVerifier {
  /**
   * Validates a bearer token and resolves the caller's identity.
   *
   * @param token - Raw bearer token string.
   * @returns Verified user identity.
   * @throws `Error` when the token is invalid or expired.
   * @throws `LoginMethodNotAllowedError` when the sign-in provider is disallowed.
   */
  abstract verify(token: string): Promise<VerifiedIdentity>;
}
