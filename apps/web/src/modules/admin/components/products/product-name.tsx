import type { ProductAdminSummaryDto } from '@cva/shared';
import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';

/**
 * Product name linking to the editor, with its category below and a star for featured products.
 *
 * @returns Two-line identification block.
 */
export function ProductName({ product }: { product: ProductAdminSummaryDto }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <Link
          href={`/admin/productos/${product.id}`}
          className="min-w-0 font-semibold leading-snug [overflow-wrap:anywhere] hover:underline"
        >
          {product.name}
        </Link>
        {product.featured && (
          <span title="Destacado" className="flex flex-none rounded-full bg-honey-soft p-1 text-honey-ink">
            <Icon name="star" size={13} />
            <span className="sr-only">Destacado</span>
          </span>
        )}
      </div>
      <div className="text-[13px] text-muted">{product.category.name}</div>
    </div>
  );
}
