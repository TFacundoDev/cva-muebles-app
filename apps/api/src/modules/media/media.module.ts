import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Module,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  type ImageDto,
  type MeDto,
  type RegisterFile,
  registerFileSchema,
  type ReorderImages,
  reorderImagesSchema,
  type UploadRequest,
  uploadRequestSchema,
  type UploadTicketDto,
} from '@cva/shared';
import { Throttle } from '@nestjs/throttler';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthGuard, CurrentUser, OwnerGuard } from '../auth/auth.guard.js';
import { MediaRepository, MediaService } from './media.service.js';

/** Owner-only controller managing product photo uploads, ordering, and deletion. */
@Controller('admin/products/:productId/images')
@UseGuards(AuthGuard, OwnerGuard)
export class AdminProductImagesController {
  constructor(private readonly service: MediaService) {}

  /**
   * Generates a signed upload URL for a new product image.
   *
   * @param user - Authenticated owner.
   * @param body - Validated image upload request.
   * @returns Presigned upload ticket.
   */
  @Post('upload-url')
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  uploadUrl(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequest,
  ): Promise<UploadTicketDto> {
    return this.service.createImageUpload(user, body);
  }

  /**
   * Ingests an uploaded image and attaches it to the product.
   *
   * @param user - Authenticated owner.
   * @param productId - Target product ID.
   * @param body - Uploaded temporary storage key payload.
   * @returns Created product image DTO.
   */
  @Post()
  add(
    @CurrentUser() user: MeDto,
    @Param('productId') productId: string,
    @Body(new ZodPipe(registerFileSchema)) body: RegisterFile,
  ): Promise<ImageDto> {
    return this.service.addProductImage(user, productId, body.key);
  }

  /**
   * Updates the display order of a product's images.
   *
   * @param productId - Target product ID.
   * @param body - Ordered list of image IDs.
   * @returns Reordered product image DTOs.
   */
  @Put('order')
  reorder(
    @Param('productId') productId: string,
    @Body(new ZodPipe(reorderImagesSchema)) body: ReorderImages,
  ): Promise<ImageDto[]> {
    return this.service.reorderProductImages(productId, body.ids);
  }

  /**
   * Deletes an image from a product and removes its stored file.
   *
   * @param productId - Product ID.
   * @param imageId - Image ID to delete.
   */
  @Delete(':imageId')
  @HttpCode(204)
  remove(@Param('productId') productId: string, @Param('imageId') imageId: string): Promise<void> {
    return this.service.removeProductImage(productId, imageId);
  }
}

@Module({
  controllers: [AdminProductImagesController],
  providers: [MediaRepository, MediaService],
  exports: [MediaService],
})
export class MediaModule {}
