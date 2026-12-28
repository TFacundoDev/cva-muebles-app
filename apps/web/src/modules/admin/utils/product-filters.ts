import type { ProductAdminSummaryDto, ProductStatus } from '@cva/shared';
import { hasModel, hasModelError, lacksModel, lacksPhoto } from './product-predicates';

/** Status filter values, as they appear in the URL. */
export const STATUS_FILTERS = ['todos', 'publicado', 'borrador', 'oculto'] as const;
/** Model and photo filter values, as they appear in the URL. */
export const GAP_FILTERS = ['todo', 'sin-foto', 'sin-modelo', 'con-error', 'con-modelo'] as const;
/** Sort order values, as they appear in the URL. */
export const SORT_ORDERS = ['cambios', 'nombre', 'categoria'] as const;

export type StatusFilter = (typeof STATUS_FILTERS)[number];
export type GapFilter = (typeof GAP_FILTERS)[number];
export type SortOrder = (typeof SORT_ORDERS)[number];

/** Criteria applied to the admin product list. */
export interface ProductFilters {
  q: string;
  estado: StatusFilter;
  /** Category slug, or an empty string for every category. */
  categoria: string;
  falta: GapFilter;
  orden: SortOrder;
}

export const DEFAULT_FILTERS: ProductFilters = {
  q: '',
  estado: 'todos',
  categoria: '',
  falta: 'todo',
  orden: 'cambios',
};

const STATUS_BY_FILTER: Record<Exclude<StatusFilter, 'todos'>, ProductStatus> = {
  publicado: 'published',
  borrador: 'draft',
  oculto: 'hidden',
};

const GAP_PREDICATES: Record<Exclude<GapFilter, 'todo'>, (product: ProductAdminSummaryDto) => boolean> = {
  'sin-foto': lacksPhoto,
  'sin-modelo': lacksModel,
  'con-error': hasModelError,
  'con-modelo': hasModel,
};

function oneOf<T extends string>(allowed: readonly T[], value: string | null, fallback: T): T {
  return allowed.find((option) => option === value) ?? fallback;
}

/**
 * Reads the filters from a query string. Missing and unknown values fall back to their defaults.
 *
 * @param params - URL query parameters.
 * @returns Complete set of filters.
 */
export function parseProductFilters(params: Pick<URLSearchParams, 'get'>): ProductFilters {
  return {
    q: params.get('q') ?? '',
    estado: oneOf(STATUS_FILTERS, params.get('estado'), DEFAULT_FILTERS.estado),
    categoria: params.get('categoria') ?? '',
    falta: oneOf(GAP_FILTERS, params.get('falta'), DEFAULT_FILTERS.falta),
    orden: oneOf(SORT_ORDERS, params.get('orden'), DEFAULT_FILTERS.orden),
  };
}

/**
 * Builds the address of the product list with the given filters, omitting default values.
 *
 * @param filters - Filters that differ from the defaults.
 * @returns Admin products path, with a query string when needed.
 */
export function productsHref(filters: Partial<ProductFilters> = {}): string {
  const params = new URLSearchParams();
  for (const key of ['q', 'estado', 'categoria', 'falta', 'orden'] as const) {
    const value = filters[key];
    if (value && value !== DEFAULT_FILTERS[key]) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/admin/productos?${query}` : '/admin/productos';
}

/** Lowercases and strips accents so that "sillon" finds "Sillón". */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/**
 * Picks the products matching every filter.
 *
 * @param products - Catalog products.
 * @param filters - Active filters. The sort order is ignored.
 * @returns Matching products, in their original order.
 */
export function filterProducts(
  products: ProductAdminSummaryDto[],
  { q, estado, categoria, falta }: ProductFilters,
): ProductAdminSummaryDto[] {
  const needle = normalizeText(q);
  return products.filter(
    (product) =>
      (!needle || normalizeText(product.name).includes(needle) || normalizeText(product.category.name).includes(needle)) &&
      (estado === 'todos' || product.status === STATUS_BY_FILTER[estado]) &&
      (!categoria || product.category.slug === categoria) &&
      (falta === 'todo' || GAP_PREDICATES[falta](product)),
  );
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true });
}

const COMPARATORS: Record<SortOrder, (a: ProductAdminSummaryDto, b: ProductAdminSummaryDto) => number> = {
  cambios: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  nombre: (a, b) => compareText(a.name, b.name),
  categoria: (a, b) => compareText(a.category.name, b.category.name) || compareText(a.name, b.name),
};

/**
 * Sorts products without mutating the input.
 *
 * @param products - Catalog products.
 * @param order - Requested sort order.
 * @returns New sorted array.
 */
export function sortProducts(products: ProductAdminSummaryDto[], order: SortOrder): ProductAdminSummaryDto[] {
  return [...products].sort(COMPARATORS[order]);
}

/**
 * Counts how many products each status chip would show given the other filters.
 *
 * @param products - Catalog products.
 * @param filters - Active filters. The status filter is ignored.
 * @returns Totals per status filter value.
 */
export function countByStatusFilter(
  products: ProductAdminSummaryDto[],
  filters: ProductFilters,
): Record<StatusFilter, number> {
  const matching = filterProducts(products, { ...filters, estado: 'todos' });
  const counts: Record<StatusFilter, number> = { todos: matching.length, publicado: 0, borrador: 0, oculto: 0 };
  for (const filter of ['publicado', 'borrador', 'oculto'] as const) {
    counts[filter] = matching.filter((product) => product.status === STATUS_BY_FILTER[filter]).length;
  }
  return counts;
}

/**
 * Lists the categories present in the catalog.
 *
 * @param products - Catalog products.
 * @returns Unique categories sorted by name.
 */
export function getProductCategories(products: ProductAdminSummaryDto[]): ProductAdminSummaryDto['category'][] {
  const bySlug = new Map(products.map((product) => [product.category.slug, product.category]));
  return [...bySlug.values()].sort((a, b) => compareText(a.name, b.name));
}

/**
 * Whether any filter narrows the list. The sort order is not a filter.
 *
 * @param filters - Active filters.
 */
export function hasActiveFilters({ q, estado, categoria, falta }: ProductFilters): boolean {
  return Boolean(q.trim()) || estado !== 'todos' || Boolean(categoria) || falta !== 'todo';
}
