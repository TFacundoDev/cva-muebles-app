import type { ProductAdminSummaryDto } from '@cva/shared';

/** Furniture of one category, as summarised in the categories screen. */
export interface CategoryFurniture {
  count: number;
  /** Up to three cover photos. */
  covers: string[];
}

const MAX_COVERS = 3;

/**
 * Groups the loaded products by category.
 *
 * @param products - Catalog products.
 * @returns Totals and covers per category id. Categories without furniture are absent.
 */
export function groupByCategory(products: ProductAdminSummaryDto[]): Map<string, CategoryFurniture> {
  const groups = new Map<string, CategoryFurniture>();
  for (const product of products) {
    const group = groups.get(product.category.id) ?? { count: 0, covers: [] };
    group.count += 1;
    if (product.coverUrl && group.covers.length < MAX_COVERS) group.covers.push(product.coverUrl);
    groups.set(product.category.id, group);
  }
  return groups;
}
