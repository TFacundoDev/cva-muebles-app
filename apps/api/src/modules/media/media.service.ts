import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  CACHE_TAGS,
  IMAGE_CONTENT_TYPES,
  type ImageDto,
  MAX_IMAGE_BYTES,
  type MeDto,
  type UploadRequest,
  type UploadTicketDto,
} from '@cva/shared';
import sharp from 'sharp';
import type { ProductImage } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { FileStorage, isPrivateKey } from '../../infrastructure/storage/file-storage.port.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Lifetime in seconds of a signed URL to view a private photo. */
export const READ_URL_TTL_SECONDS = 15 * 60;

/**
 * Returns the temporary upload folder prefix scoped to a user.
 *
 * @param user - Authenticated user.
 * @returns Sanitized upload key prefix ending with `/`.
 */
export function uploadPrefix(user: MeDto): string {
  return `uploads/${user.id.replace(/[^a-zA-Z0-9_-]/g, '')}/`;
}

/**
 * Ensures a temporary upload key belongs to the requesting user and contains no traversal.
 *
 * @param user - Authenticated user.
 * @param key - Temporary upload storage key.
 * @throws `ForbiddenException` when the key does not belong to the user or contains `..`.
 */
export function assertOwnUpload(user: MeDto, key: string): void {
  if (!key.startsWith(uploadPrefix(user)) || key.includes('..')) {
    throw new ForbiddenException('Ese archivo no es tuyo');
  }
}

/** Repository encapsulating Prisma persistence for product images. */
@Injectable()
export class MediaRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lists images belonging to the specified products ordered by `sortOrder` then `createdAt`.
   *
   * @param productIds - Product IDs to query.
   * @returns Ordered product image records.
   */
  listByProducts(productIds: string[]): Promise<ProductImage[]> {
    return this.prisma.productImage.findMany({
      where: { productId: { in: productIds } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Finds a product image by ID.
   *
   * @param id - Product image ID.
   * @returns Matching record, or `null` if not found.
   */
  findById(id: string): Promise<ProductImage | null> {
    return this.prisma.productImage.findUnique({ where: { id } });
  }

  /**
   * Counts images currently attached to a product.
   *
   * @param productId - Product ID.
   * @returns Number of attached images.
   */
  count(productId: string): Promise<number> {
    return this.prisma.productImage.count({ where: { productId } });
  }

  /**
   * Inserts a new product image record.
   *
   * @param data - Image record fields.
   * @returns Created product image record.
   */
  create(data: { productId: string; path: string; sortOrder: number }): Promise<ProductImage> {
    return this.prisma.productImage.create({ data });
  }

  /**
   * Deletes a product image record by ID.
   *
   * @param id - Product image ID.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.productImage.delete({ where: { id } });
  }

  /**
   * Persists a new sort order for a product's images in a single transaction.
   *
   * @param productId - Product ID.
   * @param ids - Image IDs in their desired display order.
   */
  async reorder(productId: string, ids: string[]): Promise<void> {
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.productImage.updateMany({ where: { id, productId }, data: { sortOrder: index } }),
      ),
    );
  }
}

/**
 * Media service handling signed image uploads, WebP conversion, and product image CRUD.
 */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly repository: MediaRepository,
    private readonly storage: FileStorage,
    private readonly webCache: WebCacheService,
  ) {}

  /**
   * Resolves a readable URL for a stored image key.
   *
   * @remarks
   * Returns a direct public URL for public keys or an expiring signed URL for private keys.
   *
   * @param key - Object storage key.
   * @returns Public or signed read URL.
   */
  async readUrl(key: string): Promise<string> {
    return isPrivateKey(key) ? this.storage.signedReadUrl(key, READ_URL_TTL_SECONDS) : this.storage.publicUrl(key);
  }

  /**
   * Copies an already-processed WebP image between storage locations (e.g., private to public).
   *
   * @param from - Source storage key.
   * @param to - Destination storage key.
   */
  copyImage(from: string, to: string): Promise<void> {
    return this.storage.copy(from, to, 'image/webp');
  }

  /**
   * Validates image upload metadata and issues a signed upload URL.
   *
   * @param user - Authenticated user requesting the upload.
   * @param request - MIME type and byte size metadata.
   * @returns Presigned upload ticket.
   * @throws `BadRequestException` if the image type or size is disallowed.
   */
  createImageUpload(user: MeDto, request: UploadRequest): Promise<UploadTicketDto> {
    const extension = EXTENSIONS[request.contentType];
    if (!extension || !(IMAGE_CONTENT_TYPES as readonly string[]).includes(request.contentType)) {
      throw new BadRequestException('Subí una foto en formato JPG, PNG o WebP');
    }
    if (request.sizeBytes > MAX_IMAGE_BYTES) {
      throw new BadRequestException('La foto pesa demasiado. El máximo es 10 MB');
    }
    return this.storage.createUploadUrl(
      `${uploadPrefix(user)}${randomUUID()}.${extension}`,
      request.contentType,
    );
  }

  /**
   * Validates a temporary uploaded image, converts it to WebP, and moves it to its destination folder.
   *
   * @param user - Authenticated uploader.
   * @param tempKey - Temporary storage key under the user's upload prefix.
   * @param destination - Destination folder prefix without trailing slash.
   * @param options - Maximum dimension or square crop configuration (`1600` px max side by default).
   * @returns Final storage key of the converted WebP image.
   * @throws `ForbiddenException` if `tempKey` does not belong to `user`.
   * @throws `BadRequestException` if the file is missing, oversized, or not a valid image.
   */
  async ingestImage(
    user: MeDto,
    tempKey: string,
    destination: string,
    options: number | { maxSide?: number; square?: number } = 1600,
  ): Promise<string> {
    assertOwnUpload(user, tempKey);
    const info = await this.storage.stat(tempKey);
    if (!info) throw new BadRequestException('No encontramos la foto subida. Probá de nuevo');
    if (info.size > MAX_IMAGE_BYTES) {
      await this.storage.remove(tempKey);
      throw new BadRequestException('La foto pesa demasiado. El máximo es 10 MB');
    }

    const original = await this.storage.read(tempKey);
    const square = typeof options === 'object' ? options.square : undefined;
    const maxSide = typeof options === 'number' ? options : (options.maxSide ?? 1600);
    let webp: Buffer;
    try {
      const pipeline = sharp(original).rotate(); // respect EXIF orientation from the camera
      webp = await (square
        ? pipeline.resize(square, square, { fit: 'cover', position: 'centre' })
        : pipeline.resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
      )
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      await this.storage.remove(tempKey);
      throw new BadRequestException('El archivo no es una imagen válida');
    }

    const key = `${destination}/${randomUUID()}.webp`;
    await this.storage.write(key, webp, 'image/webp');
    await this.storage.remove(tempKey);
    return key;
  }

  /**
   * Best-effort deletion of a stored file, logging a warning instead of throwing on failure.
   *
   * @param key - Storage key to delete, or nullish to skip.
   */
  async removeFile(key: string | null | undefined): Promise<void> {
    if (!key) return;
    // Do not abort the operation: logged for manual cleanup.
    await this.storage.remove(key).catch((error: Error) => {
      this.logger.warn(`No se pudo borrar el archivo ${key}: ${error.message}`);
    });
  }

  /**
   * Deletes a public storage file, throwing if deletion fails so unpublished media cannot stay exposed.
   *
   * @param key - Public storage key to delete.
   * @throws `ServiceUnavailableException` if storage deletion fails.
   */
  async removePublicFile(key: string): Promise<void> {
    try {
      await this.storage.remove(key);
    } catch (error) {
      this.logger.error(`No se pudo borrar el archivo público ${key}: ${(error as Error).message}`);
      throw new ServiceUnavailableException(
        'Se guardó el cambio, pero la foto todavía no se pudo borrar del sitio público. Probá de nuevo.',
      );
    }
  }

  // ---------- Product photos ----------

  /**
   * Lists product image DTOs grouped by product ID.
   *
   * @param productIds - Product IDs to query.
   * @returns Map from product ID to ordered image DTOs.
   */
  async listByProducts(productIds: string[]): Promise<Map<string, ImageDto[]>> {
    const result = new Map<string, ImageDto[]>();
    if (productIds.length === 0) return result;
    for (const row of await this.repository.listByProducts(productIds)) {
      const list = result.get(row.productId) ?? [];
      list.push(this.toDto(row));
      result.set(row.productId, list);
    }
    return result;
  }

  /**
   * Ingests an uploaded image and attaches it to a product (up to 12 images per product).
   *
   * @param user - Authenticated owner.
   * @param productId - Target product ID.
   * @param tempKey - Temporary upload key.
   * @returns Created product image DTO.
   * @throws `BadRequestException` if the product already has 12 images or the upload is invalid.
   * @throws `NotFoundException` if the target product does not exist.
   */
  async addProductImage(user: MeDto, productId: string, tempKey: string): Promise<ImageDto> {
    const count = await this.repository.count(productId);
    if (count >= 12) throw new BadRequestException('Un producto puede tener hasta 12 fotos');
    const path = await this.ingestImage(user, tempKey, `products/${productId}`);
    try {
      const row = await this.repository.create({ productId, path, sortOrder: count });
      this.webCache.revalidate(CACHE_TAGS.products);
      return this.toDto(row);
    } catch (error) {
      await this.removeFile(path);
      if ((error as { code?: string }).code === 'P2003') throw new NotFoundException('El producto no existe');
      throw error;
    }
  }

  /**
   * Deletes a product image record and its stored file.
   *
   * @param productId - Owning product ID.
   * @param imageId - Image ID to delete.
   * @throws `NotFoundException` if the image does not exist or belongs to another product.
   */
  async removeProductImage(productId: string, imageId: string): Promise<void> {
    const row = await this.repository.findById(imageId);
    if (!row || row.productId !== productId) throw new NotFoundException('La foto no existe');
    await this.repository.delete(imageId);
    await this.removeFile(row.path);
    this.webCache.revalidate(CACHE_TAGS.products);
  }

  /**
   * Updates the display order of a product's images and revalidates product cache.
   *
   * @param productId - Target product ID.
   * @param ids - Ordered list of image IDs.
   * @returns Reordered image DTOs for the product.
   */
  async reorderProductImages(productId: string, ids: string[]): Promise<ImageDto[]> {
    await this.repository.reorder(productId, ids);
    this.webCache.revalidate(CACHE_TAGS.products);
    return (await this.listByProducts([productId])).get(productId) ?? [];
  }

  /**
   * Removes all stored image files for a product before the product record is deleted.
   *
   * @param productId - Product ID whose image files should be deleted.
   */
  async removeAllForProduct(productId: string): Promise<void> {
    for (const row of await this.repository.listByProducts([productId])) {
      await this.removeFile(row.path);
    }
  }

  private toDto(row: ProductImage): ImageDto {
    return { id: row.id, url: this.storage.publicUrl(row.path), sortOrder: row.sortOrder };
  }
}
