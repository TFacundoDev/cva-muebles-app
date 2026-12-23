import {
  CACHE_TAGS,
  type CategoryDto,
  type Paginated,
  type ProductDetailDto,
  type ProductFacetsDto,
  type ProductSummaryDto,
} from '@cva/shared';
import { read, readExisting, toQuery } from '@/shared/api/server-client';

// Si la API está caída y no hay nada guardado, todas estas lecturas lanzan el error.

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

/** Devuelve null si el mueble no existe. */
export function getProduct(slug: string): Promise<ProductDetailDto | null> {
  return read(`/products/${encodeURIComponent(slug)}`, [CACHE_TAGS.products]);
}
