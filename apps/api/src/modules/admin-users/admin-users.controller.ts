import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import {
  type UserAdminDto,
  type UserCreate,
  type UserDetailDto,
  type UserUpdate,
  userCreateSchema,
  userUpdateSchema,
} from '@cva/shared';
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
   * Adds a user by email, before their first sign-in.
   *
   * @param body - Validated name and email.
   * @returns Created user detail.
   */
  @Post()
  create(@Body(new ZodPipe(userCreateSchema)) body: UserCreate): Promise<UserDetailDto> {
    return this.service.create(body);
  }

  /**
   * Edits a user.
   *
   * @param id - User ID.
   * @param body - Validated fields to change.
   * @returns Updated user detail.
   */
  @Patch(':id')
  update(@Param('id') id: string, @Body(new ZodPipe(userUpdateSchema)) body: UserUpdate): Promise<UserDetailDto> {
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
