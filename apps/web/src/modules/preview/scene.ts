import type { ProductDetailDto, ProductSummaryDto } from '@cva/shared';
import { PAGE_SIZE } from '@/modules/catalog/components/catalog-layout';
import { selectHomeProducts } from '@/modules/catalog/utils/home-selection';
import type { PreviewScene, SceneReason } from './protocol';

/**
 * Places the draft where the API would return it if it were published:
 * featured first, then newest first.
 *
 * @param products - Published products in API order.
 * @param draft - Product being edited; its published copy, if listed, is replaced.
 * @param newerIds - Products created after the draft. Empty for a product not saved yet.
 * @returns New list including the draft.
 */
export function insertDraft(
  products: ProductSummaryDto[],
  draft: ProductSummaryDto,
  newerIds: string[],
): ProductSummaryDto[] {
  const others = products.filter((product) => product.id !== draft.id);
  const newer = new Set(newerIds);
  const found = others.findIndex((other) =>
    other.featured === draft.featured ? !newer.has(other.id) : draft.featured,
  );
  const index = found < 0 ? others.length : found;
  return [...others.slice(0, index), draft, ...others.slice(index)];
}

/**
 * Explains why a product is missing from a scene.
 *
 * @param scene - Scene being previewed.
 * @param products - Published products including the draft.
 * @param draft - Product being edited.
 * @returns The reason, or `null` when the product is visible.
 */
export function sceneReason(
  scene: PreviewScene,
  products: ProductSummaryDto[],
  draft: ProductSummaryDto,
): SceneReason | null {
  if (scene === 'ficha') return null;
  const isDraft = (product: ProductSummaryDto) => product.id === draft.id;
  if (scene === 'catalogo') return products.findIndex(isDraft) < PAGE_SIZE ? null : 'next-page';

  const { hero, highlights, showsFeatured } = selectHomeProducts(products);
  if ((scene === 'portada' ? hero : highlights).some(isDraft)) return null;
  if (!showsFeatured) return 'crowded-new';
  return draft.featured ? 'crowded-featured' : 'not-featured';
}

/** Keeps only the fields a storefront card receives from the API. */
export function toSummary(draft: ProductDetailDto): ProductSummaryDto {
  const { id, name, slug, category, price, coverUrl, has3d, woods, featured, status } = draft;
  return { id, name, slug, category, price, coverUrl, has3d, woods, featured, status };
}
