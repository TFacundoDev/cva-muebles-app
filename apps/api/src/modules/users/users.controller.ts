import { Body, Controller, Delete, Patch, Post, UseGuards } from '@nestjs/common';
import {
  type AvatarConfirm,
  avatarConfirmSchema,
  type MeDto,
  type ProfileUpdate,
  profileUpdateSchema,
  type UploadRequest,
  uploadRequestSchema,
  type UploadTicketDto,
} from '@cva/shared';
import { Throttle } from '@nestjs/throttler';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import { UsersService } from './users.service.js';

/** Controller for managing the authenticated user's profile and avatar. */
@Controller('me')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly service: UsersService) {}

  /**
   * Updates the authenticated user's display name.
   *
   * @param user - Authenticated user.
   * @param body - Validated profile update payload.
   * @returns Updated user profile DTO.
   */
  @Patch()
  updateProfile(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(profileUpdateSchema)) body: ProfileUpdate,
  ): Promise<MeDto> {
    return this.service.updateProfile(user, body);
  }

  /**
   * Issues a signed upload URL for a new user avatar image.
   *
   * @param user - Authenticated user.
   * @param body - Validated image upload request.
   * @returns Presigned upload ticket.
   */
  @Post('avatar/upload-url')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  uploadAvatarUrl(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequest,
  ): Promise<UploadTicketDto> {
    return this.service.createAvatarUpload(user, body);
  }

  /**
   * Processes an uploaded avatar image and sets it on the user's profile.
   *
   * @param user - Authenticated user.
   * @param body - Uploaded temporary key confirmation payload.
   * @returns Updated user profile DTO.
   */
  @Post('avatar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirmAvatar(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(avatarConfirmSchema)) body: AvatarConfirm,
  ): Promise<MeDto> {
    return this.service.confirmAvatar(user, body);
  }

  /**
   * Removes the authenticated user's custom avatar.
   *
   * @param user - Authenticated user.
   * @returns Updated user profile DTO with `avatarUrl: null`.
   */
  @Delete('avatar')
  removeAvatar(@CurrentUser() user: MeDto): Promise<MeDto> {
    return this.service.removeAvatar(user);
  }
}
