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

@Controller('me')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Patch()
  updateProfile(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(profileUpdateSchema)) body: ProfileUpdate,
  ): Promise<MeDto> {
    return this.service.updateProfile(user, body);
  }

  @Post('avatar/upload-url')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  uploadAvatarUrl(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequest,
  ): Promise<UploadTicketDto> {
    return this.service.createAvatarUpload(user, body);
  }

  @Post('avatar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirmAvatar(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(avatarConfirmSchema)) body: AvatarConfirm,
  ): Promise<MeDto> {
    return this.service.confirmAvatar(user, body);
  }

  @Delete('avatar')
  removeAvatar(@CurrentUser() user: MeDto): Promise<MeDto> {
    return this.service.removeAvatar(user);
  }
}
