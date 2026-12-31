import type { ProductAdminSummaryDto } from '@cva/shared';
import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';

/** Handlers and state shared by every product row. */
export interface ProductRowActions {
  busyIds: ReadonlySet<string>;
  onToggle(product: ProductAdminSummaryDto): void;
  onRemove(product: ProductAdminSummaryDto): void;
}

const BUTTON =
  'inline-flex flex-none cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[14px] font-semibold transition-colors hover:bg-tint disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50';

/**
 * Edit, view in store, hide or publish, and delete. The `card` layout uses 44px targets
 * and shows more text; the `row` layout is compact and icon based.
 *
 * @returns Action toolbar of one product, disabled while that product is changing.
 */
export function ProductActions({
  product,
  layout,
  busyIds,
  onToggle,
  onRemove,
}: ProductRowActions & { product: ProductAdminSummaryDto; layout: 'row' | 'card' }) {
  const busy = busyIds.has(product.id);
  const card = layout === 'card';
  const square = card ? 'h-11 w-11' : 'h-9 w-9';
  const published = product.status === 'published';
  const toggleLabel = published ? 'Ocultar' : 'Publicar';

  return (
    <div className={`flex items-center ${card ? 'gap-1.5' : 'justify-end gap-0.5'}`}>
      <Link
        href={`/admin/productos/${product.id}`}
        aria-disabled={busy || undefined}
        className={`${BUTTON} bg-clay-soft text-acc-dark hover:!bg-acc hover:text-white ${card ? 'h-11 flex-1 px-3' : 'mr-1 h-9 px-3'}`}
      >
        Editar
      </Link>
      {published && (
        <a
          href={`/muebles/${product.category.slug}/${product.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ver en la tienda"
          title="Ver en la tienda"
          aria-disabled={busy || undefined}
          className={`${BUTTON} text-pine ${square}`}
        >
          <Icon name="store" size={18} />
        </a>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => onToggle(product)}
        aria-label={card ? undefined : toggleLabel}
        title={card ? undefined : toggleLabel}
        className={`${BUTTON} text-river ${card ? 'h-11 px-3' : square}`}
      >
        <Icon name={published ? 'eye-off' : 'eye'} size={18} />
        {card && toggleLabel}
      </button>
      <span className="ml-1 flex flex-none border-l border-line pl-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => onRemove(product)}
          aria-label="Borrar"
          title="Borrar"
          className={`${BUTTON} text-[#9b2c1f] hover:bg-[#f8dad5] ${square}`}
        >
          <Icon name="trash" size={18} />
        </button>
      </span>
    </div>
  );
}
