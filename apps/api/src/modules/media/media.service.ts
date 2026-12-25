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

/** Lifetime of a signed URL to view a private photo. */
export const READ_URL_TTL_SECONDS = 15 * 60;

/** Temporary folder where each user uploads files before registering them. */
export function uploadPrefix(user: MeDto): string {
  return `uploads/${user.id.replace(/[^a-zA-Z0-9_-]/g, '')}/`;
}

/** Prevents a user from registering a file uploaded by someone else. */
export function assertOwnUpload(user: MeDto, key: string): void {
  if (!key.startsWith(uploadPrefix(user)) || key.includes('..')) {
    throw new ForbiddenException('Ese archivo no es tuyo');
  }
}

@Injectable()
export class MediaRepository {
  constructor(private readonly prisma: PrismaService) {}

  listByProducts(productIds: string[]): Promise<ProductImage[]> {
    return this.prisma.productImage.findMany({
      where: { productId: { in: productIds } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  findById(id: string): Promise<ProductImage | null> {
    return this.prisma.productImage.findUnique({ where: { id } });
  }

  count(productId: string): Promise<number> {
    return this.prisma.productImage.count({ where: { productId } });
  }

  create(data: { productId: string; path: string; sortOrder: number }): Promise<ProductImage> {
    return this.prisma.productImage.create({ data });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.productImage.delete({ where: { id } });
  }

  async reorder(productId: string, ids: string[]): Promise<void> {
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.productImage.updateMany({ where: { id, productId }, data: { sortOrder: index } }),
      ),
    );
  }
}

/**
 * Photos: issues signed upload URLs, converts uploads to WebP, and
 * manages each product's photos.
 */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly repository: MediaRepository,
    private readonly storage: FileStorage,
    private readonly webCache: WebCacheService,
  ) {}

  /** Public URL if the file is public; otherwise an expiring signed URL. Only for authorized viewers. */
  async readUrl(key: string): Promise<string> {
    return isPrivateKey(key) ? this.storage.signedReadUrl(key, READ_URL_TTL_SECONDS) : this.storage.publicUrl(key);
  }

  /** Copies an already-processed (WebP) photo between private and public storage. */
  copyImage(from: string, to: string): Promise<void> {
    return this.storage.copy(from, to, 'image/webp');
  }

  /** Upload step 1: the browser requests permission and uploads directly to storage. */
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
   * Upload step 2: validates the uploaded file, converts it to WebP (much smaller),
   * and moves it to its final folder. Returns the final storage key.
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

  async removeFile(key: string | null | undefined): Promise<void> {
    if (!key) return;
    // Do not abort the operation: logged for manual cleanup.
    await this.storage.remove(key).catch((error: Error) => {
      this.logger.warn(`No se pudo borrar el archivo ${key}: ${error.message}`);
    });
  }

  /** Like removeFile, but throws on failure: a photo still in public storage cannot be considered hidden. */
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

  async removeProductImage(productId: string, imageId: string): Promise<void> {
    const row = await this.repository.findById(imageId);
    if (!row || row.productId !== productId) throw new NotFoundException('La foto no existe');
    await this.repository.delete(imageId);
    await this.removeFile(row.path);
    this.webCache.revalidate(CACHE_TAGS.products);
  }

  async reorderProductImages(productId: string, ids: string[]): Promise<ImageDto[]> {
    await this.repository.reorder(productId, ids);
    this.webCache.revalidate(CACHE_TAGS.products);
    return (await this.listByProducts([productId])).get(productId) ?? [];
  }

  /** When deleting a product: deletes its stored files (DB rows cascade). */
  async removeAllForProduct(productId: string): Promise<void> {
    for (const row of await this.repository.listByProducts([productId])) {
      await this.removeFile(row.path);
    }
  }

  private toDto(row: ProductImage): ImageDto {
    return { id: row.id, url: this.storage.publicUrl(row.path), sortOrder: row.sortOrder };
  }
}
