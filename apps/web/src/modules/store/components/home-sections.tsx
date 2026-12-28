import type { ProductSummaryDto } from '@cva/shared';
import Link from 'next/link';
import { HeroCarousel } from '@/modules/catalog/components/hero-carousel';
import { ProductGrid } from '@/modules/catalog/components/product-card';
import { SectionTitle } from '@/shared/ui/ui';

/**
 * Top section of the home page: the product carousel, or a plain value proposition
 * while the catalog is empty.
 *
 * @returns Hero section.
 */
export function HomeHero({
  products,
  tagline,
  initialIndex,
  autoplay,
}: {
  /** Carousel slides, already selected and sorted. */
  products: ProductSummaryDto[];
  tagline: string;
  /** Slide shown first. */
  initialIndex?: number;
  /** Whether slides advance on their own. */
  autoplay?: boolean;
}) {
  return (
    <section className="bg-gradient-to-b from-bg to-tint">
      {products.length > 0 ? (
        <HeroCarousel products={products} tagline={tagline} initialIndex={initialIndex} autoplay={autoplay} />
      ) : (
        <div className="wrap flex flex-col gap-4 py-10 md:py-14">
          <span className="eyebrow">MADERA MACIZA · HECHO A MANO</span>
          <h1 className="max-w-[700px] text-[32px] leading-[1.08] md:text-[48px]">
            Muebles de madera pensados para tu hogar
          </h1>
          <div className="pt-1">
            <Link href="/muebles" className="btn btn-primary">
              Ver el catálogo
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Home grid with the featured products, or the newest ones when none is featured.
 *
 * @returns Highlights section, or `null` without products.
 */
export function HomeHighlights({
  products,
  showsFeatured,
}: {
  products: ProductSummaryDto[];
  /** Whether the products were marked as featured by the owner. */
  showsFeatured: boolean;
}) {
  if (products.length === 0) return null;
  return (
    <section className="wrap flex flex-col gap-5 pt-12 md:gap-6 md:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          eyebrow="Selección del taller"
          title={showsFeatured ? 'Destacados' : 'Lo nuevo en el taller'}
          subtitle={showsFeatured ? 'Una selección para empezar a mirar.' : 'Recién salidos del taller.'}
          size="sm"
        />
        <Link href="/muebles" className="btn btn-outline !px-4 !py-2 !text-[13px]">
          Ver todo
        </Link>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}
