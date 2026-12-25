import { Controller, Delete, HttpCode, UseGuards } from '@nestjs/common';
import type { MeDto } from '@cva/shared';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import { AccountService } from './account.service.js';

@Controller('me')
@UseGuards(AuthGuard)
export class AccountController {
  constructor(private readonly service: AccountService) {}

  /** Users can only delete their own account: the ID comes from the token. */
  @Delete()
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  deleteAccount(@CurrentUser() user: MeDto): Promise<void> {
    return this.service.deleteAccount(user);
  }
}
