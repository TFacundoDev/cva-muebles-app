/** Lo que sabemos de una persona después de validar su token. */
export interface VerifiedIdentity {
  id: string;
  email: string;
  name: string;
}

/**
 * El token es auténtico, pero la cuenta no entró por una vía permitida.
 * Va aparte de "token inválido" porque volver a iniciar sesión no lo arregla.
 */
export class LoginMethodNotAllowedError extends Error {}

/**
 * PUERTO: cómo se valida el login.
 * La API no hace el login: solo recibe el token que emitió el proveedor
 * (Supabase Auth) y comprueba que sea auténtico.
 */
export abstract class TokenVerifier {
  /** Devuelve la identidad o lanza un error si el token no es válido. */
  abstract verify(token: string): Promise<VerifiedIdentity>;
}
