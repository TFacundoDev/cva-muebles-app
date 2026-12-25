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

export function getCategories(): Promise<CategoryDto[]> {
  return readExisting('/categories', [CACHE_TAGS.categories]);
}

export interface ProductFilters {
  category?: string;
  wood?: string;
  q?: string;
  featured?: boolean;
  with3d?: boolean;
  page?: number;
  pageSize?: number;
}

export function getProducts(filters: ProductFilters = {}): Promise<Paginated<ProductSummaryDto>> {
  return readExisting(`/products${toQuery({ ...filters })}`, [CACHE_TAGS.products]);
}

export function getFacets(): Promise<ProductFacetsDto> {
  return readExisting('/products/facets', [CACHE_TAGS.products]);
}

/** Returns null if the product does not exist. */
export function getProduct(slug: string): Promise<ProductDetailDto | null> {
  return read(`/products/${encodeURIComponent(slug)}`, [CACHE_TAGS.products]);
}
