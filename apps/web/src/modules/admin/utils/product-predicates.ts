import type { ProductAdminSummaryDto } from '@cva/shared';

/**
 * Whether a product has no cover photo.
 *
 * @param product - Catalog product.
 */
export function lacksPhoto(product: ProductAdminSummaryDto): boolean {
  return !product.coverUrl;
}

/**
 * Whether a product has no 3D model at all. Failed and in-progress models do not count:
 * the former are reported separately, the latter need no action.
 *
 * @param product - Catalog product.
 */
export function lacksModel(product: ProductAdminSummaryDto): boolean {
  return !product.has3d && product.modelStatus === null;
}

/**
 * Whether the latest 3D model of a product failed.
 *
 * @param product - Catalog product.
 */
export function hasModelError(product: ProductAdminSummaryDto): boolean {
  return product.modelStatus === 'error';
}

/**
 * Whether a product can be seen in 3D.
 *
 * @param product - Catalog product.
 */
export function hasModel(product: ProductAdminSummaryDto): boolean {
  return product.has3d;
}
