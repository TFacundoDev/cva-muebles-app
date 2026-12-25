import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  CACHE_TAGS,
  type CategoryDto,
  type CategoryInput,
  type CategoryUpdate,
  slugify,
} from '@cva/shared';
import type { Category } from '../../generated/prisma/client.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { CategoriesRepository } from './categories.repository.js';

/** Business logic service for managing catalog categories and cache invalidation. */
@Injectable()
export class CategoriesService {
  constructor(
    private readonly repository: CategoriesRepository,
    private readonly webCache: WebCacheService,
  ) {}

  /**
   * Lists all categories as DTOs.
   *
   * @returns Ordered category DTOs.
   */
  async list(): Promise<CategoryDto[]> {
    return (await this.repository.list()).map(toDto);
  }

  /**
   * Looks up a category by slug.
   *
   * @param slug - Category slug.
   * @returns Category DTO, or `null` if not found.
   */
  async findBySlug(slug: string): Promise<CategoryDto | null> {
    const row = await this.repository.findBySlug(slug);
    return row ? toDto(row) : null;
  }

  /**
   * Batch-loads categories by IDs into a lookup map.
   *
   * @param ids - Category IDs (duplicates are ignored).
   * @returns Map keyed by category ID.
   */
  async findByIds(ids: string[]): Promise<Map<string, CategoryDto>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.repository.findByIds(unique);
    return new Map(rows.map((row) => [row.id, toDto(row)]));
  }

  /**
   * Fetches a category by ID or throws if it does not exist.
   *
   * @param id - Category ID.
   * @returns Category DTO.
   * @throws `NotFoundException` when the category does not exist.
   */
  async getOrFail(id: string): Promise<CategoryDto> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('La categoría no existe');
    return toDto(row);
  }

  /**
   * Creates a category, deriving its slug if omitted, and revalidates web cache.
   *
   * @param input - Category creation input.
   * @returns Created category DTO.
   * @throws `ConflictException` when the generated slug is empty or already exists.
   */
  async create(input: CategoryInput): Promise<CategoryDto> {
    const slug = input.slug ?? slugify(input.name);
    if (!slug) throw new ConflictException('El nombre no sirve para armar la dirección de la categoría');
    if (await this.repository.findBySlug(slug)) {
      throw new ConflictException('Ya hay una categoría con ese nombre');
    }
    const sortOrder = input.sortOrder ?? (await this.repository.list()).length;
    const row = await this.repository.create({ name: input.name, slug, sortOrder });
    this.webCache.revalidate(CACHE_TAGS.categories);
    return toDto(row);
  }

  /**
   * Updates a category and revalidates category and product caches.
   *
   * @param id - Category ID.
   * @param input - Fields to update.
   * @returns Updated category DTO.
   * @throws `NotFoundException` when the category does not exist.
   * @throws `ConflictException` when the updated slug is used by another category.
   */
  async update(id: string, input: CategoryUpdate): Promise<CategoryDto> {
    await this.getOrFail(id);
    if (input.slug) {
      const other = await this.repository.findBySlug(input.slug);
      if (other && other.id !== id) throw new ConflictException('Esa dirección ya la usa otra categoría');
    }
    const row = await this.repository.update(id, input);
    // Category name and slug are also embedded in each product payload.
    this.webCache.revalidate(CACHE_TAGS.categories, CACHE_TAGS.products);
    return toDto(row);
  }

  /**
   * Deletes an unused category and revalidates web cache.
   *
   * @param id - Category ID.
   * @throws `NotFoundException` when the category does not exist.
   * @throws `ConflictException` when products still reference this category.
   */
  async delete(id: string): Promise<void> {
    await this.getOrFail(id);
    try {
      await this.repository.delete(id);
    } catch (error) {
      // The database forbids deleting a category that still has products.
      if ((error as { code?: string }).code === 'P2003') {
        throw new ConflictException('La categoría tiene productos. Movelos o borralos primero');
      }
      throw error;
    }
    this.webCache.revalidate(CACHE_TAGS.categories);
  }
}

function toDto(row: Category): CategoryDto {
  return { id: row.id, name: row.name, slug: row.slug, sortOrder: row.sortOrder };
}
