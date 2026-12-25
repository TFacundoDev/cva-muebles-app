import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import {
  CACHE_TAGS,
  MAX_MODEL_UPLOAD_BYTES,
  type MeDto,
  type ModelAdminDto,
  type ModelPublicDto,
  type ModelStatus,
  type RegisterModel,
  type UploadRequest,
  type UploadTicketDto,
} from '@cva/shared';
import type { Model3d, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { FileStorage } from '../../infrastructure/storage/file-storage.port.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { assertOwnUpload, MediaService, uploadPrefix } from '../media/media.service.js';
import { ModelProcessor, type TargetDimensions } from './model-processor.js';
import { AiModelProvider, MODEL_SOURCE_ADAPTERS, ModelProcessingError, ModelSource } from './ports.js';

/** Repository encapsulating Prisma persistence for product 3D models. */
@Injectable()
export class Models3dRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Finds the 3D model record associated with a product.
   *
   * @param productId - Product ID.
   * @returns Model record, or `null` if none exists.
   */
  findByProduct(productId: string): Promise<Model3d | null> {
    return this.prisma.model3d.findUnique({ where: { productId } });
  }

  /**
   * Batch-loads 3D model records for multiple products.
   *
   * @param productIds - Product IDs.
   * @returns Matching 3D model records.
   */
  findByProducts(productIds: string[]): Promise<Model3d[]> {
    return this.prisma.model3d.findMany({ where: { productId: { in: productIds } } });
  }

  /**
   * Returns IDs of all products that have a processed `.glb` file ready.
   *
   * @returns Array of product IDs with a ready 3D model.
   */
  async productIdsWithModel(): Promise<string[]> {
    const rows = await this.prisma.model3d.findMany({
      where: { glbPath: { not: null } },
      select: { productId: true },
    });
    return rows.map((row) => row.productId);
  }

  /**
   * Lists model records left in `pending` or `processing` status.
   *
   * @returns Unfinished model records.
   */
  findUnfinished(): Promise<Model3d[]> {
    return this.prisma.model3d.findMany({ where: { status: { in: ['pending', 'processing'] } } });
  }

  /**
   * Creates or replaces a product's 3D model record.
   *
   * @param productId - Owning product ID.
   * @param data - Model fields to insert or update.
   * @returns Upserted model record.
   */
  upsert(productId: string, data: Omit<Prisma.Model3dUncheckedCreateInput, 'productId'>): Promise<Model3d> {
    return this.prisma.model3d.upsert({
      where: { productId },
      create: { ...data, productId },
      update: data,
    });
  }

  /**
   * Updates fields on an existing 3D model record.
   *
   * @param productId - Owning product ID.
   * @param data - Partial model fields to update.
   * @returns Updated model record.
   */
  update(productId: string, data: Prisma.Model3dUncheckedUpdateInput): Promise<Model3d> {
    return this.prisma.model3d.update({ where: { productId }, data });
  }

  /**
   * Deletes the 3D model record for a product if one exists.
   *
   * @param productId - Owning product ID.
   */
  async delete(productId: string): Promise<void> {
    await this.prisma.model3d.deleteMany({ where: { productId } });
  }
}

/**
 * Service managing 3D model ingestion, sequential background processing, and cleanup.
 *
 * @remarks
 * Status lifecycle: `pending` -> `processing` -> `ready` (or `error`).
 * Jobs run sequentially through an in-memory FIFO queue to bound memory usage.
 */
@Injectable()
export class Models3dService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Models3dService.name);
  // Simple FIFO queue: one model at a time to avoid running out of memory on a small server.
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly repository: Models3dRepository,
    private readonly storage: FileStorage,
    private readonly media: MediaService,
    private readonly processor: ModelProcessor,
    private readonly webCache: WebCacheService,
    private readonly ai: AiModelProvider,
    @Inject(MODEL_SOURCE_ADAPTERS) private readonly sources: ModelSource[],
  ) {}

  /** Resumes unfinished model jobs after a server restart or marks unrecoverable ones as `error`. */
  async onApplicationBootstrap(): Promise<void> {
    for (const row of await this.repository.findUnfinished()) {
      if (row.originalPath || row.sourceImages.length > 0) {
        await this.repository.update(row.productId, { status: 'pending' });
        this.enqueue(row.productId);
      } else {
        await this.repository.update(row.productId, {
          status: 'error',
          error: 'El procesamiento se interrumpió. Volvé a subir el modelo.',
        });
      }
    }
  }

  /** Whether AI 3D model generation is enabled in the active configuration. */
  get aiEnabled(): boolean {
    return this.ai.enabled;
  }

  /**
   * Generates a presigned upload ticket for a `.glb` model file.
   *
   * @param user - Authenticated owner.
   * @param request - File size and MIME type metadata.
   * @returns Presigned upload ticket.
   * @throws `BadRequestException` when the file exceeds `MAX_MODEL_UPLOAD_BYTES`.
   */
  createModelUpload(user: MeDto, request: UploadRequest): Promise<UploadTicketDto> {
    if (request.sizeBytes > MAX_MODEL_UPLOAD_BYTES) {
      throw new BadRequestException('El archivo pesa demasiado. El máximo es 100 MB');
    }
    // Browsers do not always recognize the MIME type of a .glb: store as generic binary.
    return this.storage.createUploadUrl(
      `${uploadPrefix(user)}${randomUUID()}.glb`,
      request.contentType || 'application/octet-stream',
    );
  }

  /**
   * Registers a model source for a product and enqueues background processing.
   *
   * @param user - Authenticated owner.
   * @param productId - Target product ID.
   * @param target - Real-world product dimensions in centimeters.
   * @param input - Model source registration payload.
   * @returns Initial `pending` admin model DTO.
   * @throws `BadRequestException` if another model is already queued/processing or the input is invalid.
   */
  async start(
    user: MeDto,
    productId: string,
    target: TargetDimensions,
    input: RegisterModel,
  ): Promise<ModelAdminDto> {
    const previous = await this.repository.findByProduct(productId);
    if (previous && (previous.status === 'pending' || previous.status === 'processing')) {
      throw new BadRequestException('Ya hay un modelo procesándose para este producto. Esperá a que termine');
    }

    let originalPath: string | null = null;
    const sourceImages: string[] = [];
    if (input.source === 'ai') {
      if (!this.ai.enabled) throw new BadRequestException('La generación con IA no está configurada');
      for (const key of input.imageKeys ?? []) {
        sourceImages.push(await this.media.ingestImage(user, key, `models/${productId}/ia`, 1536));
      }
    } else {
      // Already enforced by the schema; this only satisfies the compiler.
      if (!input.key) throw new BadRequestException('Falta el archivo del modelo');
      originalPath = input.key;
      assertOwnUpload(user, originalPath);
      if (!(await this.storage.stat(originalPath))) {
        throw new BadRequestException('No encontramos el archivo subido. Probá de nuevo');
      }
    }

    // Leftovers from a previous failed attempt.
    await this.media.removeFile(previous?.originalPath);
    for (const key of previous?.sourceImages ?? []) await this.media.removeFile(key);

    const row = await this.repository.upsert(productId, {
      source: input.source,
      status: 'pending',
      originalPath,
      sourceImages,
      targetWidth: target.widthCm,
      targetDepth: target.depthCm,
      targetHeight: target.heightCm,
      error: null,
      warning: null,
    });
    this.enqueue(productId);
    return this.toAdmin(row);
  }

  private enqueue(productId: string): void {
    this.queue = this.queue
      .then(() => this.process(productId))
      .catch((error: Error) => this.logger.error(`Cola de modelos: ${error.message}`));
  }

  private async process(productId: string): Promise<void> {
    const row = await this.repository.findByProduct(productId);
    if (row?.status !== 'pending') return;
    await this.repository.update(productId, { status: 'processing' });

    try {
      const source = this.sources.find((adapter) => adapter.kinds.includes(row.source));
      if (!source) throw new ModelProcessingError('Origen de modelo no soportado.');

      const original = await source.fetchOriginal({
        productId,
        source: row.source,
        originalPath: row.originalPath,
        sourceImages: row.sourceImages,
      });
      const result = await this.processor.process(original, {
        widthCm: row.targetWidth,
        depthCm: row.targetDepth,
        heightCm: row.targetHeight,
      });

      const glbPath = `models/${productId}/${randomUUID()}.glb`;
      await this.storage.write(glbPath, result.glb, 'model/gltf-binary');
      // Replace the previous model only after the new one is saved so the product page never loses its viewer.
      await this.repository.update(productId, {
        status: 'ready',
        glbPath,
        sizeBytes: result.glb.length,
        warning: result.warning,
        error: null,
        posterPath: null,
        originalPath: null,
        sourceImages: [],
      });
      await this.media.removeFile(row.glbPath);
      await this.media.removeFile(row.posterPath);
      await this.media.removeFile(row.originalPath);
      for (const key of row.sourceImages) await this.media.removeFile(key);

      this.webCache.revalidate(CACHE_TAGS.products);
      this.logger.log(`Modelo listo para el producto ${productId} (${result.glb.length} bytes)`);
    } catch (error) {
      const friendly =
        error instanceof ModelProcessingError
          ? error.message
          : 'No se pudo procesar el modelo. Probá de nuevo o subí otro archivo.';
      if (!(error instanceof ModelProcessingError)) {
        this.logger.error(`Falló el modelo de ${productId}: ${(error as Error).stack}`);
      }
      await this.repository.update(productId, { status: 'error', error: friendly });
    }
  }

  /**
   * Ingests a captured poster image for an existing ready 3D model and updates its poster URL.
   *
   * @param user - Authenticated owner.
   * @param productId - Target product ID.
   * @param tempKey - Temporary storage key of the uploaded poster screenshot.
   * @returns Updated admin model DTO.
   * @throws `BadRequestException` if the product has no ready `.glb` model.
   */
  async setPoster(user: MeDto, productId: string, tempKey: string): Promise<ModelAdminDto> {
    const row = await this.repository.findByProduct(productId);
    if (!row?.glbPath) throw new BadRequestException('El producto todavía no tiene un modelo listo');
    const posterPath = await this.media.ingestImage(user, tempKey, `models/${productId}`, 1200);
    const updated = await this.repository.update(productId, { posterPath });
    await this.media.removeFile(row.posterPath);
    this.webCache.revalidate(CACHE_TAGS.products);
    return this.toAdmin(updated);
  }

  /**
   * Retrieves the admin 3D model DTO for a product if one exists.
   *
   * @param productId - Product ID.
   * @returns Admin model DTO, or `null` if the product has no model record.
   */
  async getAdmin(productId: string): Promise<ModelAdminDto | null> {
    const row = await this.repository.findByProduct(productId);
    return row ? this.toAdmin(row) : null;
  }

  /**
   * Retrieves the admin 3D model DTO for a product or throws if missing.
   *
   * @param productId - Product ID.
   * @returns Admin model DTO.
   * @throws `NotFoundException` when the product has no 3D model.
   */
  async getAdminOrFail(productId: string): Promise<ModelAdminDto> {
    const dto = await this.getAdmin(productId);
    if (!dto) throw new NotFoundException('El producto no tiene modelo 3D');
    return dto;
  }

  /**
   * Returns published 3D model DTOs keyed by product ID for products with a ready `.glb`.
   *
   * @param productIds - Product IDs to look up.
   * @returns Map from product ID to public model DTO.
   */
  async publicByProducts(productIds: string[]): Promise<Map<string, ModelPublicDto>> {
    const result = new Map<string, ModelPublicDto>();
    if (productIds.length === 0) return result;
    for (const row of await this.repository.findByProducts(productIds)) {
      if (!row.glbPath) continue;
      result.set(row.productId, {
        glbUrl: this.storage.publicUrl(row.glbPath),
        posterUrl: row.posterPath ? this.storage.publicUrl(row.posterPath) : null,
        sizeBytes: row.sizeBytes,
      });
    }
    return result;
  }

  /**
   * Batch-loads processing statuses for multiple products.
   *
   * @param productIds - Product IDs to look up.
   * @returns Map from product ID to model status.
   */
  async statusByProducts(productIds: string[]): Promise<Map<string, ModelStatus>> {
    if (productIds.length === 0) return new Map();
    const rows = await this.repository.findByProducts(productIds);
    return new Map(rows.map((row) => [row.productId, row.status]));
  }

  /**
   * Lists all product IDs that currently have a ready `.glb` model.
   *
   * @returns Array of product IDs.
   */
  productIdsWithModel(): Promise<string[]> {
    return this.repository.productIdsWithModel();
  }

  /**
   * Deletes a product's 3D model record and cleans up all associated files from storage.
   *
   * @param productId - Product ID whose 3D model should be removed.
   */
  async removeForProduct(productId: string): Promise<void> {
    const row = await this.repository.findByProduct(productId);
    if (!row) return;
    await this.repository.delete(productId);
    await this.media.removeFile(row.glbPath);
    await this.media.removeFile(row.posterPath);
    await this.media.removeFile(row.originalPath);
    for (const key of row.sourceImages) await this.media.removeFile(key);
    this.webCache.revalidate(CACHE_TAGS.products);
  }

  private toAdmin(row: Model3d): ModelAdminDto {
    return {
      source: row.source,
      status: row.status,
      glbUrl: row.glbPath ? this.storage.publicUrl(row.glbPath) : null,
      posterUrl: row.posterPath ? this.storage.publicUrl(row.posterPath) : null,
      sizeBytes: row.sizeBytes,
      error: row.error,
      warning: row.warning,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
