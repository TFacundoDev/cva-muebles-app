import { formatPrice, type ProductAdminSummaryDto } from '@cva/shared';
import { timeAgo } from '../../utils/time-ago';
import { ModelBadge } from '../model-badge';
import { STATUS_EDGE, StatusBadge } from '../status-badge';
import { ProductActions, type ProductRowActions } from './product-actions';
import { ProductName } from './product-name';
import { ProductThumbnail } from './product-thumbnail';

/**
 * Products as table rows from the `md` breakpoint up. Price and last change only fit from `xl`.
 *
 * @returns Card holding the products table, hidden on phones.
 */
export function ProductTable({ products, ...actions }: ProductRowActions & { products: ProductAdminSummaryDto[] }) {
  return (
    <div className="card hidden overflow-hidden md:block">
      <table className="w-full border-collapse text-[15px] tabular-nums">
        <thead>
          <tr className="bg-tint text-left text-[13px] text-oak">
            <th className="border-l-[6px] border-l-tint px-3 py-3 font-semibold">Producto</th>
            <th className="px-3 py-3 font-semibold">Estado</th>
            <th className="px-3 py-3 font-semibold">Modelo 3D</th>
            <th className="hidden px-3 py-3 text-right font-semibold xl:table-cell">Precio</th>
            <th className="hidden px-3 py-3 font-semibold xl:table-cell">Último cambio</th>
            <th className="px-3 py-3">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className="border-t border-line transition-colors hover:bg-bg">
              <td className={`border-l-[6px] px-3 py-2.5 ${STATUS_EDGE[product.status]}`}>
                <div className="flex items-center gap-3">
                  <ProductThumbnail product={product} />
                  <ProductName product={product} />
                </div>
              </td>
              <td className="px-3 py-2.5">
                <StatusBadge status={product.status} />
              </td>
              <td className="px-3 py-2.5">
                <ModelBadge status={product.modelStatus} />
              </td>
              <td className="hidden whitespace-nowrap px-3 py-2.5 text-right xl:table-cell">
                {product.price === null ? (
                  <span className="text-muted">Consultar</span>
                ) : (
                  <span className="font-semibold">{formatPrice(product.price)}</span>
                )}
              </td>
              <td className="hidden whitespace-nowrap px-3 py-2.5 text-[14px] text-muted xl:table-cell">
                {timeAgo(product.updatedAt)}
              </td>
              <td className="w-px px-3 py-2.5">
                <ProductActions product={product} layout="row" {...actions} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
