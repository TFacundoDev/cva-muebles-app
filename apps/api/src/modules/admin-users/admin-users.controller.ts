import { Body, Controller, Delete, Get, HttpCode, Param, Patch, UseGuards } from '@nestjs/common';
import { type ProfileUpdate, profileUpdateSchema, type UserAdminDto, type UserDetailDto } from '@cva/shared';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthGuard, OwnerGuard } from '../auth/auth.guard.js';
import { AdminUsersService } from './admin-users.service.js';

/** Owner-only controller for managing the store's users. */
@Controller('admin/users')
@UseGuards(AuthGuard, OwnerGuard)
export class AdminUsersController {
  constructor(private readonly service: AdminUsersService) {}

  /**
   * Lists users along with the count of gallery posts each uploaded.
   *
   * @returns Array of user admin summaries.
   */
  @Get()
  list(): Promise<UserAdminDto[]> {
    return this.service.list();
  }

  /**
   * Returns one user with their photos and favorites.
   *
   * @param id - User ID.
   * @returns User detail.
   */
  @Get(':id')
  detail(@Param('id') id: string): Promise<UserDetailDto> {
    return this.service.detail(id);
  }

  /**
   * Edits a user's name.
   *
   * @param id - User ID.
   * @param body - Validated name.
   * @returns Updated user detail.
   */
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodPipe(profileUpdateSchema)) body: ProfileUpdate,
  ): Promise<UserDetailDto> {
    return this.service.update(id, body);
  }

  /**
   * Deletes a customer with their photos and favorites.
   *
   * @param id - User ID.
   */
  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string): Promise<void> {
    return this.service.delete(id);
  }
}
