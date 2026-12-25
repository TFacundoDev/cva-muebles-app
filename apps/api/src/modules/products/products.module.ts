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
  type AdminProductQuery,
  adminProductQuerySchema,
  type MeDto,
  type ModelAdminDto,
  type ModelUploadRequest,
  modelUploadRequestSchema,
  type Paginated,
  type ProductAdminDto,
  type ProductAdminSummaryDto,
  type ProductDetailDto,
  type ProductFacetsDto,
  type ProductInput,
  productInputSchema,
  type ProductQuery,
  productQuerySchema,
  type ProductSummaryDto,
  type ProductUpdate,
  productUpdateSchema,
  type RegisterFile,
  registerFileSchema,
  type RegisterModel,
  registerModelSchema,
  type UploadTicketDto,
} from '@cva/shared';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthGuard, CurrentUser, OwnerGuard } from '../auth/auth.guard.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { MediaModule } from '../media/media.module.js';
import { MediaService } from '../media/media.service.js';
import { Models3dModule } from '../models3d/models3d.module.js';
import { Models3dService } from '../models3d/models3d.service.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

/**
 * Public read-only controller for the published product catalog.
 *
 * @remarks
 * Unthrottled because requests primarily originate from the caching web server IP.
 */
@SkipThrottle()
@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  /**
   * Lists paginated published products matching optional search and filter criteria.
   *
   * @param query - Validated catalog query parameters.
   * @returns Paginated product summaries.
   */
  @Get()
  list(@Query(new ZodPipe(productQuerySchema)) query: ProductQuery): Promise<Paginated<ProductSummaryDto>> {
    return this.service.list(query);
  }

  /**
   * Returns available filter facets (such as wood types) across published products.
   *
   * @returns Product facets DTO.
   */
  @Get('facets')
  facets(): Promise<ProductFacetsDto> {
    return this.service.facets();
  }

  /**
   * Fetches full details for a single published product by slug.
   *
   * @param slug - Product URL slug.
   * @returns Published product detail DTO.
   */
  @Get(':slug')
  detail(@Param('slug') slug: string): Promise<ProductDetailDto> {
    return this.service.detailBySlug(slug);
  }
}

/** Owner-only controller for managing catalog products. */
@Controller('admin/products')
@UseGuards(AuthGuard, OwnerGuard)
export class AdminProductsController {
  constructor(private readonly service: ProductsService) {}

  /**
   * Lists paginated products (all statuses) for the admin panel.
   *
   * @param query - Validated admin product query parameters.
   * @returns Paginated admin product summaries.
   */
  @Get()
  list(
    @Query(new ZodPipe(adminProductQuerySchema)) query: AdminProductQuery,
  ): Promise<Paginated<ProductAdminSummaryDto>> {
    return this.service.adminList(query);
  }

  /**
   * Retrieves full admin details for a single product by ID.
   *
   * @param id - Product ID.
   * @returns Product admin detail DTO.
   */
  @Get(':id')
  get(@Param('id') id: string): Promise<ProductAdminDto> {
    return this.service.adminGet(id);
  }

  /**
   * Creates a new catalog product.
   *
   * @param body - Validated product creation payload.
   * @returns Created product admin detail DTO.
   */
  @Post()
  create(@Body(new ZodPipe(productInputSchema)) body: ProductInput): Promise<ProductAdminDto> {
    return this.service.create(body);
  }

  /**
   * Updates an existing catalog product.
   *
   * @param id - Product ID.
   * @param body - Validated partial product update payload.
   * @returns Updated product admin detail DTO.
   */
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodPipe(productUpdateSchema)) body: ProductUpdate,
  ): Promise<ProductAdminDto> {
    return this.service.update(id, body);
  }

  /**
   * Deletes a product and all associated media and 3D model files.
   *
   * @param id - Product ID.
   */
  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string): Promise<void> {
    return this.service.delete(id);
  }
}

/**
 * Owner-only controller managing product 3D models.
 *
 * @remarks
 * Colocated in `ProductsModule` instead of `Models3dModule` because it reads
 * product dimensions for scaling without introducing a module dependency cycle.
 */
@Controller('admin')
@UseGuards(AuthGuard, OwnerGuard)
export class ProductModelsController {
  constructor(
    private readonly products: ProductsService,
    private readonly models: Models3dService,
    private readonly media: MediaService,
  ) {}

  /**
   * Reports enabled 3D model generation capabilities.
   *
   * @returns Capability flags indicating whether AI generation is active.
   */
  @Get('model-capabilities')
  capabilities(): { ai: boolean } {
    return { ai: this.models.aiEnabled };
  }

  /**
   * Issues a signed upload URL for a `.glb` model or supporting image (AI input or poster).
   *
   * @param user - Authenticated owner.
   * @param body - Validated model upload request.
   * @returns Presigned upload ticket.
   */
  @Post('products/:id/model/upload-url')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  uploadUrl(
    @CurrentUser() user: MeDto,
    @Body(new ZodPipe(modelUploadRequestSchema)) body: ModelUploadRequest,
  ): Promise<UploadTicketDto> {
    // "image" is used for AI input photos and for the cover poster capture.
    return body.kind === 'image'
      ? this.media.createImageUpload(user, body)
      : this.models.createModelUpload(user, body);
  }

  /**
   * Registers a model source and starts asynchronous 3D processing for a product.
   *
   * @param user - Authenticated owner.
   * @param id - Target product ID.
   * @param body - Validated model registration payload.
   * @returns Initial `pending` admin model DTO.
   */
  @Post('products/:id/model')
  async start(
    @CurrentUser() user: MeDto,
    @Param('id') id: string,
    @Body(new ZodPipe(registerModelSchema)) body: RegisterModel,
  ): Promise<ModelAdminDto> {
    const dimensions = await this.products.dimensions(id);
    return this.models.start(user, id, dimensions, body);
  }

  /**
   * Returns the current 3D model processing status and metadata for a product.
   *
   * @param id - Product ID.
   * @returns Admin model DTO.
   */
  @Get('products/:id/model')
  status(@Param('id') id: string): Promise<ModelAdminDto> {
    return this.models.getAdminOrFail(id);
  }

  /**
   * Attaches a captured poster image to a product's ready 3D model.
   *
   * @param user - Authenticated owner.
   * @param id - Target product ID.
   * @param body - Uploaded temporary poster key payload.
   * @returns Updated admin model DTO.
   */
  @Post('products/:id/model/poster')
  poster(
    @CurrentUser() user: MeDto,
    @Param('id') id: string,
    @Body(new ZodPipe(registerFileSchema)) body: RegisterFile,
  ): Promise<ModelAdminDto> {
    return this.models.setPoster(user, id, body.key);
  }

  /**
   * Deletes the 3D model and associated files from a product.
   *
   * @param id - Product ID.
   */
  @Delete('products/:id/model')
  @HttpCode(204)
  remove(@Param('id') id: string): Promise<void> {
    return this.models.removeForProduct(id);
  }
}

@Module({
  imports: [CategoriesModule, MediaModule, Models3dModule],
  controllers: [ProductsController, AdminProductsController, ProductModelsController],
  providers: [ProductsRepository, ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
