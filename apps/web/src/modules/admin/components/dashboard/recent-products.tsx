import type { ProductAdminSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';
import { timeAgo } from '../../utils/time-ago';
import { StatusBadge } from '../status-badge';

/**
 * Most recently updated products, linking to their editor.
 *
 * @returns Product rows with thumbnail, name, relative update time and unpublished status.
 */
export function RecentProducts({ products }: { products: ProductAdminSummaryDto[] }) {
  return (
    <section className="card flex min-w-0 flex-col gap-3 p-4 md:p-5">
      <h2 className="text-[22px]">Últimos cambios</h2>
      {products.length === 0 ? (
        <p className="text-[15px] text-muted">Todavía no hay productos</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {products.map((product) => (
            <li key={product.id}>
              <Link
                href={`/admin/productos/${product.id}`}
                className="flex items-center gap-3 rounded-lg px-1 py-2 transition-colors hover:bg-tint"
              >
                <span className="flex h-12 w-12 flex-none items-center justify-center rounded-[10px] bg-tint">
                  {product.coverUrl ? (
                    <Image
                      src={product.coverUrl}
                      alt=""
                      width={48}
                      height={48}
                      unoptimized
                      className="h-[85%] w-[85%] object-contain"
                    />
                  ) : (
                    <Icon name="photo" size={20} className="text-muted" />
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[15px] font-semibold">{product.name}</span>
                  <span className="text-[13px] text-muted">{timeAgo(product.updatedAt)}</span>
                </span>
                {product.status !== 'published' && <StatusBadge status={product.status} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
