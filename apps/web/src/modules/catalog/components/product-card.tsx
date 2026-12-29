import { formatPrice, type ProductSummaryDto } from '@cva/shared';
import { FavoriteButton } from '@/shared/favorites/favorite-button';
import { Icon } from '@/shared/ui/ui';
import { ProductLink } from './product-link';
import { ProductPhoto } from './product-photo';

/**
 * Builds the canonical catalog detail path for a product.
 *
 * @param product - Object containing the product slug and its category slug.
 * @returns Relative URL path under `/muebles`.
 */
export function productHref(product: { slug: string; category: { slug: string } }): string {
  return `/muebles/${product.category.slug}/${product.slug}`;
}

/**
 * Catalog product card displaying the cover photo, favorite toggle, 3D/AR badge, category, name, and price.
 *
 * @param props - Component properties.
 * @returns Linked product card element.
 */
export function ProductCard({
  product,
}: {
  /** Product summary data to display. */
  product: ProductSummaryDto;
}) {
  return (
    <ProductLink
      href={productHref(product)}
      className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition hover:border-ink hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-tint">
        {product.coverUrl ? (
          <ProductPhoto
            src={product.coverUrl}
            alt={product.name}
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Icon name="photo" size={40} className="text-line" />
          </div>
        )}
        <FavoriteButton
          productId={product.id}
          productName={product.name}
          variant="overlay"
          className="absolute right-2 top-2 z-10"
        />
        {product.has3d && (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full border border-white/15 bg-ink/85 px-2 py-0.5 text-[10px] font-medium text-[#faf8f5] backdrop-blur sm:px-2.5 sm:text-[11px]">
            <span aria-hidden="true">◈</span> 3D<span className="hidden sm:inline"> · AR</span>
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 p-2.5 sm:p-3.5">
        <span className="truncate text-[12.5px] text-muted">{product.category.name}</span>
        <span className="truncate font-serif text-[17px] font-bold leading-snug text-ink">{product.name}</span>
        <span className="text-[15px] font-bold tabular-nums text-acc">{formatPrice(product.price) ?? 'Consultar'}</span>
      </div>
    </ProductLink>
  );
}

/**
 * Responsive grid of catalog product cards.
 *
 * @param props - Component properties.
 * @returns Grid container of {@link ProductCard} elements.
 */
export function ProductGrid({
  products,
  wide = false,
}: {
  products: ProductSummaryDto[];
  /** Limits desktop columns to three instead of four when rendered alongside a filter sidebar. */
  wide?: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-2 gap-3 md:gap-4 ${
        wide ? 'md:grid-cols-3 xl:grid-cols-3' : 'md:grid-cols-3 lg:grid-cols-4'
      }`}
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
