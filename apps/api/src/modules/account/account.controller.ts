import { Controller, Delete, HttpCode, UseGuards } from '@nestjs/common';
import type { MeDto } from '@cva/shared';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import { AccountService } from './account.service.js';

/** Controller for managing the authenticated user's own account lifecycle. */
@Controller('me')
@UseGuards(AuthGuard)
export class AccountController {
  constructor(private readonly service: AccountService) {}

  /**
   * Deletes the authenticated user's store profile, favorites, gallery posts, and uploaded files.
   *
   * @param user - Authenticated user resolved from the bearer token.
   */
  @Delete()
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  deleteAccount(@CurrentUser() user: MeDto): Promise<void> {
    return this.service.deleteAccount(user);
  }
}
