import {
  CACHE_TAGS,
  type CategoryDto,
  type Paginated,
  type ProductDetailDto,
  type ProductFacetsDto,
  type ProductSummaryDto,
} from '@cva/shared';
import { emptyPage, read, readOr, toQuery } from '@/shared/api/server-client';

export function getCategories(): Promise<CategoryDto[]> {
  return readOr('/categories', [CACHE_TAGS.categories], []);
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
  return readOr(`/products${toQuery({ ...filters })}`, [CACHE_TAGS.products], emptyPage());
}

export function getFacets(): Promise<ProductFacetsDto> {
  return readOr('/products/facets', [CACHE_TAGS.products], { woods: [] });
}

/** Devuelve null si el mueble no existe. Si la API está caída, lanza el error. */
export function getProduct(slug: string): Promise<ProductDetailDto | null> {
  return read(`/products/${encodeURIComponent(slug)}`, [CACHE_TAGS.products]);
}
