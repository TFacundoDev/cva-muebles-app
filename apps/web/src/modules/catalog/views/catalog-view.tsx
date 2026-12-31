import type { CategoryDto } from '@cva/shared';
import { parsePage, parseText } from '@/shared/lib/search-params';
import { CatalogLayout, type CatalogSearch, PAGE_SIZE } from '../components/catalog-layout';
import { getCategories, getFacets, getProducts } from '../services/catalog.server';

export type { CatalogSearch };

/**
 * Filterable catalog server view shared by `/muebles` and `/muebles/[categoria]`.
 * Filters are persisted in URL query parameters so results remain shareable without JavaScript.
 *
 * @param props - Component properties.
 * @returns Rendered catalog section with sidebar filters, search bar, product grid, and pagination.
 */
export async function CatalogView({
  category,
  search: raw,
}: {
  /** Active category when viewing a category route, or `null` for the full catalog. */
  category: CategoryDto | null;
  /** URL search parameters controlling filters and pagination, as received. */
  search: CatalogSearch;
}) {
  const page = parsePage(raw.pagina);
  // Limits of `productQuerySchema`: the API rejects longer values.
  const search: CatalogSearch = {
    ...raw,
    q: parseText(raw.q, 80),
    madera: parseText(raw.madera, 40),
    pagina: String(page),
  };
  const with3d = search.con3d === '1';
  const [categories, facets, result] = await Promise.all([
    getCategories(),
    getFacets(),
    getProducts({
      category: category?.slug,
      wood: search.madera,
      q: search.q,
      with3d,
      page,
      pageSize: PAGE_SIZE,
    }),
  ]);

  return (
    <CatalogLayout category={category} search={search} categories={categories} woods={facets.woods} result={result} />
  );
}
