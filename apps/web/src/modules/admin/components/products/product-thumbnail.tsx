import type { ProductAdminSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';

/**
 * Square cover photo linking to the editor. Hidden from assistive technology
 * because the product name next to it is the same link.
 *
 * @returns 64px thumbnail, or a placeholder icon when there is no photo.
 */
export function ProductThumbnail({ product }: { product: ProductAdminSummaryDto }) {
  return (
    <Link
      href={`/admin/productos/${product.id}`}
      tabIndex={-1}
      aria-hidden="true"
      className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-xl bg-tint ring-1 ring-oak/20"
    >
      {product.coverUrl ? (
        <Image
          src={product.coverUrl}
          alt=""
          width={64}
          height={64}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon name="photo" size={22} className="text-oak" />
      )}
    </Link>
  );
}
