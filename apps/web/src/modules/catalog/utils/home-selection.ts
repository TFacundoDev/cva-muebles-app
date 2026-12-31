import type { ProductSummaryDto } from '@cva/shared';

/** Maximum number of slides in the home hero carousel. */
export const HERO_LIMIT = 5;

/** Maximum number of cards in the home highlights grid. */
export const HIGHLIGHTS_LIMIT = 4;

/**
 * Picks the products the home page shows. Featured products are used when there are any,
 * otherwise the newest ones; the carousel puts products with a 3D model first.
 *
 * @param products - Published products in the order returned by the API.
 * @returns Carousel slides, highlight cards, and whether they come from featured products.
 */
export function selectHomeProducts(products: ProductSummaryDto[]) {
  const featured = products.filter((product) => product.featured);
  const showsFeatured = featured.length > 0;
  const pool = showsFeatured ? featured : products;
  const hero = [...pool].sort((a, b) => Number(b.has3d) - Number(a.has3d)).slice(0, HERO_LIMIT);
  return { hero, highlights: pool.slice(0, HIGHLIGHTS_LIMIT), showsFeatured };
}
