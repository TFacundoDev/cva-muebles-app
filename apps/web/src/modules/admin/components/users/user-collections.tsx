import { GALLERY_STATUS_LABELS, type GalleryMineDto, type GalleryStatus, type ProductSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/ui/ui';
import { longDate } from '../../utils/user-list';
import { WoodGrain } from '../shell/wood-grain';

const TONES = { brick: 'bg-acc', pine: 'bg-pine' } as const;

const STATUS_STYLES: Record<GalleryStatus, string> = {
  pending: 'bg-honey-soft text-honey-ink',
  approved: 'bg-pine-soft text-pine',
  rejected: 'bg-[#f8dad5] text-[#9b2c1f]',
  hidden: 'bg-river-soft text-river',
};

function Collection({
  title,
  icon,
  tone,
  count,
  empty,
  children,
}: {
  title: string;
  icon: IconName;
  tone: keyof typeof TONES;
  count: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="card min-w-0 self-start overflow-hidden">
      <div className={`relative flex items-center gap-3 overflow-hidden px-4 py-3 text-white md:px-5 ${TONES[tone]}`}>
        <WoodGrain horizontal className="opacity-[0.14]" />
        <Icon name={icon} size={22} className="relative" />
        <h2 className="relative flex-1 text-[20px]">{title}</h2>
        <span className="relative font-serif text-[28px] leading-none font-semibold tabular-nums">{count}</span>
      </div>
      {count > 0 ? children : <p className="px-5 py-8 text-center text-muted">{empty}</p>}
    </section>
  );
}

/**
 * Photos a user shared, each with its moderation status.
 *
 * @returns Titled card with a photo grid.
 */
export function UserPhotos({ photos, total }: { photos: GalleryMineDto[]; total: number }) {
  return (
    <Collection title="Fotos" icon="camera" tone="brick" count={total} empty="No subió fotos.">
      <ul aria-label="Fotos" className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
        {photos.map((photo) => (
          <li key={photo.id} className="flex min-w-0 flex-col gap-1.5">
            <span className="relative block aspect-square overflow-hidden rounded-xl bg-tint">
              <Image
                src={photo.imageUrl}
                alt={photo.caption || 'Foto sin texto'}
                fill
                unoptimized
                className="object-cover"
              />
              <span
                className={`absolute bottom-2 left-2 rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATUS_STYLES[photo.status]}`}
              >
                {GALLERY_STATUS_LABELS[photo.status]}
              </span>
            </span>
            <span className="truncate text-[14px] font-semibold">{photo.product?.name ?? 'Mueble no publicado'}</span>
            <span className="text-[13px] text-muted">{longDate(photo.createdAt)}</span>
          </li>
        ))}
      </ul>
    </Collection>
  );
}

/**
 * Furniture a user saved, linking to the editor of each piece.
 *
 * @returns Titled card with a product list.
 */
export function UserFavorites({ products }: { products: ProductSummaryDto[] }) {
  return (
    <Collection title="Favoritos" icon="heart" tone="pine" count={products.length} empty="No guardó muebles.">
      <ul aria-label="Favoritos">
        {products.map((product) => (
          <li key={product.id} className="border-t border-line first:border-t-0">
            <Link
              href={`/admin/productos/${product.id}`}
              className="flex items-center gap-3 px-4 py-2.5 -outline-offset-2 transition-colors hover:bg-bg md:px-5"
            >
              <span className="relative flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-xl bg-tint text-oak">
                {product.coverUrl ? (
                  <Image src={product.coverUrl} alt="" fill sizes="56px" className="object-cover" />
                ) : (
                  <Icon name="photo" />
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{product.name}</span>
                <span className="text-[14px] text-muted">{product.category.name}</span>
              </span>
              <Icon name="right" size={18} className="text-oak" />
            </Link>
          </li>
        ))}
      </ul>
    </Collection>
  );
}
