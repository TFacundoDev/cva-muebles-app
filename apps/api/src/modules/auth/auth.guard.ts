import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { MeDto } from '@cva/shared';
import type { Request } from 'express';
import { UsersService } from '../users/users.service.js';
import { LoginMethodNotAllowedError, TokenVerifier, type VerifiedIdentity } from './token-verifier.port.js';

type RequestWithUser = Request & { user?: MeDto };

/**
 * Route guard that verifies a Bearer token and attaches the user profile to `request.user`.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly verifier: TokenVerifier,
    private readonly users: UsersService,
  ) {}

  /**
   * Validates the Authorization Bearer token and hydrates `request.user`.
   *
   * @param context - NestJS execution context.
   * @returns `true` when authentication succeeds.
   * @throws `UnauthorizedException` when the token is missing or invalid.
   * @throws `ForbiddenException` when the account used a disallowed sign-in provider.
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException('Tenés que iniciar sesión');

    let identity: VerifiedIdentity;
    try {
      identity = await this.verifier.verify(token);
    } catch (error) {
      // 403 instead of 401 so the web frontend displays the reason instead of treating it as an expired session.
      if (error instanceof LoginMethodNotAllowedError) throw new ForbiddenException(error.message);
      throw new UnauthorizedException('La sesión venció. Volvé a iniciar sesión');
    }
    req.user = await this.users.ensureProfile(identity);
    return true;
  }
}

/**
 * Route guard restricting access to store owners; must run after {@link AuthGuard}.
 */
@Injectable()
export class OwnerGuard implements CanActivate {
  /**
   * Ensures the authenticated user has the `owner` role.
   *
   * @param context - NestJS execution context.
   * @returns `true` if `request.user.role === 'owner'`.
   * @throws `ForbiddenException` when the user is not an owner.
   */
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    if (req.user?.role !== 'owner') {
      throw new ForbiddenException('Esta sección es solo para el dueño del negocio');
    }
    return true;
  }
}

/** Parameter decorator injecting the authenticated {@link MeDto} profile from the request. */
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): MeDto => {
  const req = context.switchToHttp().getRequest<RequestWithUser>();
  if (!req.user) throw new UnauthorizedException();
  return req.user;
});
