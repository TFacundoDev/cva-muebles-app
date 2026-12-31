import type { ProductAdminSummaryDto } from '@cva/shared';
import { ModelBadge } from '../model-badge';
import { STATUS_EDGE, StatusBadge } from '../status-badge';
import { ProductActions, type ProductRowActions } from './product-actions';
import { ProductName } from './product-name';
import { ProductThumbnail } from './product-thumbnail';

/**
 * Products as one card each, for phones.
 *
 * @returns Card list, hidden from the `md` breakpoint up.
 */
export function ProductCards({ products, ...actions }: ProductRowActions & { products: ProductAdminSummaryDto[] }) {
  return (
    <ul aria-label="Productos" className="flex flex-col gap-3 md:hidden">
      {products.map((product) => (
        <li
          key={product.id}
          className={`card flex min-w-0 flex-col gap-3 border-l-[6px] p-3 ${STATUS_EDGE[product.status]}`}
        >
          <div className="flex gap-3">
            <ProductThumbnail product={product} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <ProductName product={product} />
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={product.status} />
                <ModelBadge status={product.modelStatus} />
              </div>
            </div>
          </div>
          <div className="border-t border-line pt-3">
            <ProductActions product={product} layout="card" {...actions} />
          </div>
        </li>
      ))}
    </ul>
  );
}
