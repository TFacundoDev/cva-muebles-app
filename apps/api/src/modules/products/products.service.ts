import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AdminProductQuery,
  CACHE_TAGS,
  type GalleryProductRef,
  type Paginated,
  type ProductAdminDto,
  type ProductAdminSummaryDto,
  type ProductDetailDto,
  type ProductFacetsDto,
  type ProductInput,
  type ProductQuery,
  type ProductSummaryDto,
  type ProductUpdate,
  slugify,
} from '@cva/shared';
import type { Product } from '../../generated/prisma/client.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { CategoriesService } from '../categories/categories.service.js';
import { MediaService } from '../media/media.service.js';
import type { TargetDimensions } from '../models3d/model-processor.js';
import { Models3dService } from '../models3d/models3d.service.js';
import { ProductsRepository, type ProductWhere } from './products.repository.js';

/**
 * Catalog business logic service assembling products with categories, photos, and 3D models.
 *
 * @remarks
 * Coordinates across module boundaries exclusively through {@link CategoriesService},
 * {@link MediaService}, and {@link Models3dService}.
 */
@Injectable()
export class ProductsService {
  constructor(
    private readonly repository: ProductsRepository,
    private readonly categories: CategoriesService,
    private readonly media: MediaService,
    private readonly models: Models3dService,
    private readonly webCache: WebCacheService,
  ) {}

  // ---------- Public: published products only ----------

  /**
   * Lists paginated published products matching the public catalog query.
   *
   * @param query - Public catalog filters and pagination options.
   * @returns Paginated product summaries.
   */
  async list(query: ProductQuery): Promise<Paginated<ProductSummaryDto>> {
    const empty = { items: [], total: 0, page: query.page, pageSize: query.pageSize };
    const where: ProductWhere = { status: 'published' };

    if (query.category) {
      const category = await this.categories.findBySlug(query.category);
      if (!category) return empty;
      where.categoryId = category.id;
    }
    if (query.wood) where.woods = { has: query.wood };
    if (query.q) where.name = { contains: query.q, mode: 'insensitive' };
    if (query.featured) where.featured = true;
    if (query.with3d) where.id = { in: await this.models.productIdsWithModel() };

    const { rows, total } = await this.repository.findPage(where, query.page, query.pageSize);
    return { items: await this.toSummaries(rows), total, page: query.page, pageSize: query.pageSize };
  }

  /**
   * Fetches full details of a published product by slug.
   *
   * @param slug - Product URL slug.
   * @returns Published product detail DTO.
   * @throws `NotFoundException` if the product does not exist or is not published.
   */
  async detailBySlug(slug: string): Promise<ProductDetailDto> {
    const row = await this.repository.findBySlug(slug);
    if (row?.status !== 'published') throw new NotFoundException('El mueble no existe');
    return this.toDetail(row);
  }

  /**
   * Returns available filter facets derived from published products.
   *
   * @returns Product facets DTO.
   */
  async facets(): Promise<ProductFacetsDto> {
    return { woods: await this.repository.publishedWoods() };
  }

  // ---------- For other modules ----------

  /**
   * Resolves lightweight product references for published products linked to gallery posts.
   *
   * @param ids - Product IDs to resolve.
   * @returns Map from product ID to gallery product reference.
   */
  async refs(ids: string[]): Promise<Map<string, GalleryProductRef>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.repository.findMany({ id: { in: unique }, status: 'published' });
    const categories = await this.categories.findByIds(rows.map((row) => row.categoryId));
    return new Map(
      rows.map((row) => [
        row.id,
        {
          id: row.id,
          name: row.name,
          slug: row.slug,
          categorySlug: categories.get(row.categoryId)?.slug ?? '',
        },
      ]),
    );
  }

  /**
   * Lists IDs of published products belonging to a category slug.
   *
   * @param slug - Category slug.
   * @returns Matching published product IDs.
   */
  async publishedIdsByCategorySlug(slug: string): Promise<string[]> {
    const category = await this.categories.findBySlug(slug);
    if (!category) return [];
    const rows = await this.repository.findMany({ categoryId: category.id, status: 'published' });
    return rows.map((row) => row.id);
  }

  /**
   * Checks whether a product exists and has `published` status.
   *
   * @param id - Product ID.
   * @returns `true` if the product exists and is published.
   */
  async isPublished(id: string): Promise<boolean> {
    const row = await this.repository.findById(id);
    return row?.status === 'published';
  }

  /**
   * Loads summary DTOs for published products matching the provided IDs.
   *
   * @param ids - Product IDs to look up.
   * @returns Summary DTOs for matching published products.
   */
  async findPublishedSummariesByIds(ids: string[]): Promise<ProductSummaryDto[]> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return [];
    const rows = await this.repository.findMany({ id: { in: unique }, status: 'published' });
    return this.toSummaries(rows);
  }

  /**
   * Returns a product's configured physical dimensions for 3D model scaling.
   *
   * @param id - Product ID.
   * @returns Width, depth, and height in centimeters.
   * @throws `NotFoundException` when the product does not exist.
   */
  async dimensions(id: string): Promise<TargetDimensions> {
    const row = await this.getRowOrFail(id);
    return { widthCm: row.widthCm, depthCm: row.depthCm, heightCm: row.heightCm };
  }

  // ---------- Owner panel ----------

  /**
   * Lists paginated products across all statuses for the admin panel.
   *
   * @param query - Admin product filter and pagination parameters.
   * @returns Paginated admin product summaries including 3D model status.
   */
  async adminList(query: AdminProductQuery): Promise<Paginated<ProductAdminSummaryDto>> {
    const where: ProductWhere = {};
    if (query.status) where.status = query.status;
    if (query.q) where.name = { contains: query.q, mode: 'insensitive' };
    const { rows, total } = await this.repository.findPage(where, query.page, query.pageSize);
    const summaries = await this.toSummaries(rows);
    const statuses = await this.models.statusByProducts(rows.map((row) => row.id));
    return {
      items: summaries.map((summary, index) => ({
        ...summary,
        modelStatus: statuses.get(summary.id) ?? null,
        updatedAt: rows[index].updatedAt.toISOString(),
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Fetches full admin product details including 3D model administration state.
   *
   * @param id - Product ID.
   * @returns Product admin detail DTO.
   * @throws `NotFoundException` when the product does not exist.
   */
  async adminGet(id: string): Promise<ProductAdminDto> {
    const row = await this.getRowOrFail(id);
    return {
      ...(await this.toDetail(row)),
      modelAdmin: await this.models.getAdmin(id),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /**
   * Creates a product with a unique slug and revalidates product cache.
   *
   * @param input - Validated product creation payload.
   * @returns Created product admin detail DTO.
   * @throws `NotFoundException` if the referenced category does not exist.
   * @throws `ConflictException` if a valid slug cannot be generated from the name.
   */
  async create(input: ProductInput): Promise<ProductAdminDto> {
    await this.categories.getOrFail(input.categoryId);
    const slug = await this.freeSlug(input.slug ?? slugify(input.name));
    const row = await this.repository.create({ ...input, slug });
    this.webCache.revalidate(CACHE_TAGS.products);
    return this.adminGet(row.id);
  }

  /**
   * Updates a product and revalidates product and gallery caches.
   *
   * @param id - Product ID.
   * @param input - Partial product update payload.
   * @returns Updated product admin detail DTO.
   * @throws `NotFoundException` if the product or target category does not exist.
   * @throws `ConflictException` if the updated slug is already taken by another product.
   */
  async update(id: string, input: ProductUpdate): Promise<ProductAdminDto> {
    const current = await this.getRowOrFail(id);
    if (input.categoryId) await this.categories.getOrFail(input.categoryId);
    if (input.slug && input.slug !== current.slug) {
      const other = await this.repository.findBySlug(input.slug);
      if (other) throw new ConflictException('Esa dirección ya la usa otro producto');
    }
    await this.repository.update(id, input);
    this.webCache.revalidate(CACHE_TAGS.products, CACHE_TAGS.gallery);
    return this.adminGet(id);
  }

  /**
   * Deletes a product along with its stored photos and 3D model files.
   *
   * @param id - Product ID.
   * @throws `NotFoundException` when the product does not exist.
   */
  async delete(id: string): Promise<void> {
    await this.getRowOrFail(id);
    // Delete files first; photo and model rows cascade on delete.
    await this.media.removeAllForProduct(id);
    await this.models.removeForProduct(id);
    await this.repository.delete(id);
    this.webCache.revalidate(CACHE_TAGS.products, CACHE_TAGS.gallery);
  }

  // ---------- Internal ----------

  private async getRowOrFail(id: string): Promise<Product> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('El producto no existe');
    return row;
  }

  /** Appends -2, -3, etc. if the slug already exists. */
  private async freeSlug(base: string): Promise<string> {
    if (!base) throw new ConflictException('El nombre no sirve para armar la dirección del producto');
    let slug = base;
    for (let n = 2; await this.repository.findBySlug(slug); n++) slug = `${base}-${n}`;
    return slug;
  }

  private async toSummaries(rows: Product[]): Promise<ProductSummaryDto[]> {
    const ids = rows.map((row) => row.id);
    const [categories, images, models] = await Promise.all([
      this.categories.findByIds(rows.map((row) => row.categoryId)),
      this.media.listByProducts(ids),
      this.models.publicByProducts(ids),
    ]);
    return rows.map((row) => {
      const category = categories.get(row.categoryId);
      const model = models.get(row.id);
      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        category: {
          id: row.categoryId,
          name: category?.name ?? '',
          slug: category?.slug ?? '',
        },
        price: row.price == null ? null : Number(row.price),
        // Cover: first photo; if none, fall back to the 3D model poster.
        coverUrl: images.get(row.id)?.[0]?.url ?? model?.posterUrl ?? null,
        has3d: !!model,
        woods: row.woods,
        featured: row.featured,
        status: row.status,
      };
    });
  }

  private async toDetail(row: Product): Promise<ProductDetailDto> {
    const [summary] = await this.toSummaries([row]);
    const [images, models] = await Promise.all([
      this.media.listByProducts([row.id]),
      this.models.publicByProducts([row.id]),
    ]);
    return {
      ...summary,
      description: row.description,
      widthCm: row.widthCm,
      depthCm: row.depthCm,
      heightCm: row.heightCm,
      materials: row.materials,
      images: images.get(row.id) ?? [],
      model: models.get(row.id) ?? null,
    };
  }
}
