import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  type AdminGalleryQuery,
  adminGalleryQuerySchema,
  type GalleryAdminDto,
  type GalleryCountsDto,
  type GalleryCreate,
  galleryCreateSchema,
  type GalleryMineDto,
  type GalleryModerate,
  galleryModerateSchema,
  type GalleryPostDto,
  type GalleryQuery,
  galleryQuerySchema,
  type MeDto,
  type Paginated,
  type UploadRequest,
  uploadRequestSchema,
  type UploadTicketDto,
  type UserAdminDto,
} from '@cva/shared';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthGuard, CurrentUser, OwnerGuard } from '../auth/auth.guard.js';
import { MediaModule } from '../media/media.module.js';
import { ProductsModule } from '../products/products.module.js';
import { GalleryRepository, GalleryService } from './gallery.service.js';

/** Public and signed-in customer controller for customer gallery posts. */
@Controller('gallery')
export class GalleryController {
  constructor(private readonly service: GalleryService) {}

  /**
   * Lists paginated approved gallery posts for public viewing.
   *
   * @param query - Validated pagination and filter parameters.
   * @returns Paginated approved gallery posts.
   */
  @Get()
  @SkipThrottle()
  list(@Query(new ZodPipe(galleryQuerySchema)) query: GalleryQuery): Promise<Paginated<GalleryPostDto>> {
    return this.service.listApproved(query);
  }

  /**
   * Lists gallery posts submitted by the authenticated customer.
   *
   * @param user - Authenticated customer.
   * @returns Array of the customer's own gallery posts with moderation statuses.
   */
  @Get('mine')
  @UseGuards(AuthGuard)
  mine(@CurrentUser() user: MeDto): Promise<GalleryMineDto[]> {
    return this.service.listMine(user);
  }

  // Uploads have a lower rate limit than the rest of the API.
  /**
   * Issues a signed upload URL for a customer gallery photo.
   *
   * @param user - Authenticated customer.
   * @param body - Validated upload metadata request.
   * @returns Presigned upload ticket.
   */
  @Post('upload-url')
  @UseGuards(AuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  uploadUrl(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequest,
  ): Promise<UploadTicketDto> {
    return this.service.createUpload(user, body);
  }

  /**
   * Registers a newly uploaded customer gallery photo for owner moderation.
   *
   * @param user - Authenticated customer.
   * @param body - Validated gallery post creation payload.
   * @returns Newly created gallery post with `pending` status.
   */
  @Post()
  @UseGuards(AuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(galleryCreateSchema)) body: GalleryCreate,
  ): Promise<GalleryMineDto> {
    return this.service.create(user, body);
  }

  /**
   * Deletes one of the authenticated customer's own gallery posts.
   *
   * @param user - Authenticated customer.
   * @param id - Gallery post ID.
   */
  @Delete('mine/:id')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  deleteMine(@CurrentUser() user: MeDto, @Param('id') id: string): Promise<void> {
    return this.service.deleteOwn(user, id);
  }
}

/** Owner-only controller for moderating and deleting customer gallery posts. */
@Controller('admin/gallery')
@UseGuards(AuthGuard, OwnerGuard)
export class AdminGalleryController {
  constructor(private readonly service: GalleryService) {}

  /**
   * Lists paginated gallery posts filtered by moderation status for the admin panel.
   *
   * @param query - Validated admin gallery query parameters.
   * @returns Paginated gallery posts with author emails and moderation timestamps.
   */
  @Get()
  list(
    @Query(new ZodPipe(adminGalleryQuerySchema)) query: AdminGalleryQuery,
  ): Promise<Paginated<GalleryAdminDto>> {
    return this.service.adminList(query);
  }

  /**
   * Returns gallery post counts grouped by moderation status.
   *
   * @returns Status count map.
   */
  @Get('counts')
  counts(): Promise<GalleryCountsDto> {
    return this.service.counts();
  }

  /**
   * Approves, rejects, or hides a gallery post.
   *
   * @param id - Gallery post ID.
   * @param body - Moderation action payload.
   */
  @Patch(':id')
  @HttpCode(204)
  moderate(
    @Param('id') id: string,
    @Body(new ZodPipe(galleryModerateSchema)) body: GalleryModerate,
  ): Promise<void> {
    return this.service.moderate(id, body);
  }

  /**
   * Permanently deletes a gallery post and its stored image files.
   *
   * @param id - Gallery post ID.
   */
  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string): Promise<void> {
    return this.service.delete(id);
  }
}

/** Owner-only read-only controller listing registered users and their gallery post counts. */
@Controller('admin/users')
@UseGuards(AuthGuard, OwnerGuard)
export class AdminUsersController {
  constructor(private readonly service: GalleryService) {}

  /**
   * Lists registered users along with the count of gallery posts each uploaded.
   *
   * @returns Array of user admin summaries.
   */
  @Get()
  list(): Promise<UserAdminDto[]> {
    return this.service.usersWithCounts();
  }
}

@Module({
  imports: [MediaModule, ProductsModule],
  controllers: [GalleryController, AdminGalleryController, AdminUsersController],
  providers: [GalleryRepository, GalleryService],
})
export class GalleryModule {}
