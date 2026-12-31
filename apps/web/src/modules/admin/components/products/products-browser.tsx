import type { ProductAdminSummaryDto } from '@cva/shared';
import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';
import { useProductFilters } from '../../hooks/use-product-filters';
import {
  countByStatusFilter,
  filterProducts,
  getProductCategories,
  hasActiveFilters,
  sortProducts,
} from '../../utils/product-filters';
import type { ProductRowActions } from './product-actions';
import { ProductCards } from './product-cards';
import { ProductTable } from './product-table';
import { ProductToolbar } from './product-toolbar';

/**
 * Filterable list of the loaded products. Reads the URL, so it needs a `<Suspense>` boundary.
 *
 * @returns Toolbar, announced result count and matching products, or the matching empty state.
 */
export function ProductsBrowser({ products, ...actions }: ProductRowActions & { products: ProductAdminSummaryDto[] }) {
  const { filters, update, clear } = useProductFilters();

  if (products.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 px-5 py-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-clay-soft text-acc-dark">
          <Icon name="box" size={28} />
        </span>
        <p className="text-muted">Todavía no hay productos.</p>
        <Link href="/admin/productos/nuevo" className="btn btn-outline min-h-11">
          Cargar el primer producto
        </Link>
      </div>
    );
  }

  const categories = getProductCategories(products);
  // A category that no product belongs to is an unknown value and is ignored.
  const applied = categories.some((category) => category.slug === filters.categoria)
    ? filters
    : { ...filters, categoria: '' };
  const results = sortProducts(filterProducts(products, applied), applied.orden);

  return (
    <>
      <ProductToolbar
        filters={applied}
        counts={countByStatusFilter(products, applied)}
        categories={categories}
        onChange={update}
      />

      {/* The status blocks already show the total; this announces filter results to screen readers. */}
      <p role="status" className="sr-only">
        {results.length === 1 ? '1 producto' : `${results.length} productos`}
      </p>
      {hasActiveFilters(applied) && results.length > 0 && (
        <button
          type="button"
          onClick={clear}
          className="-my-2 min-h-11 cursor-pointer self-end text-[14px] font-semibold text-acc underline"
        >
          Limpiar filtros
        </button>
      )}

      {results.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 px-5 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-clay-soft text-acc-dark">
            <Icon name="search" size={28} />
          </span>
          <p className="text-muted">No hay productos con esos filtros.</p>
          <button type="button" onClick={clear} className="btn btn-outline min-h-11">
            Limpiar filtros
          </button>
        </div>
      ) : (
        <>
          <ProductTable products={results} {...actions} />
          <ProductCards products={results} {...actions} />
        </>
      )}
    </>
  );
}
