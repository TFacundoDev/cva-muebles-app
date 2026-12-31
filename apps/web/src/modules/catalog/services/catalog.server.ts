import {
  CACHE_TAGS,
  type CategoryDto,
  type Paginated,
  type ProductDetailDto,
  type ProductFacetsDto,
  type ProductSummaryDto,
} from '@cva/shared';
import { read, readExisting, toQuery } from '@/shared/api/server-client';

// If the API is down and there is no cached copy, all these reads throw the error.

/**
 * Fetches all public catalog categories ordered for store display.
 *
 * @returns List of category DTOs.
 */
export function getCategories(): Promise<CategoryDto[]> {
  return readExisting('/categories', [CACHE_TAGS.categories]);
}

/** Filter and pagination options for querying public catalog products. */
export interface ProductFilters {
  category?: string;
  wood?: string;
  q?: string;
  featured?: boolean;
  with3d?: boolean;
  page?: number;
  pageSize?: number;
}

/**
 * Fetches a paginated list of published products matching the given filters.
 *
 * @param filters - Optional category, wood, search query, feature, 3D, and pagination filters.
 * @returns Paginated product summaries.
 */
export function getProducts(filters: ProductFilters = {}): Promise<Paginated<ProductSummaryDto>> {
  return readExisting(`/products${toQuery({ ...filters })}`, [CACHE_TAGS.products]);
}

/**
 * Fetches available catalog filter facets (categories and wood types).
 *
 * @returns Facet counts and values for catalog filtering.
 */
export function getFacets(): Promise<ProductFacetsDto> {
  return readExisting('/products/facets', [CACHE_TAGS.products]);
}

/**
 * Fetches full details for a single published product by slug.
 *
 * @param slug - URL slug of the product.
 * @returns Product detail DTO, or `null` if the product does not exist.
 */
export function getProduct(slug: string): Promise<ProductDetailDto | null> {
  return read(`/products/${encodeURIComponent(slug)}`, [CACHE_TAGS.products]);
}
