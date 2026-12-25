/** What we know about a user after validating their token. */
export interface VerifiedIdentity {
  id: string;
  email: string;
  name: string;
}

/**
 * The token is authentic, but the account used a disallowed sign-in method.
 * Separate from "invalid token" because signing in again will not fix it.
 */
export class LoginMethodNotAllowedError extends Error {}

/**
 * PORT: login verification.
 * The API does not handle sign-in directly; it only verifies tokens issued by
 * the auth provider (Supabase Auth).
 */
export abstract class TokenVerifier {
  /** Returns the verified identity or throws if the token is invalid. */
  abstract verify(token: string): Promise<VerifiedIdentity>;
}
