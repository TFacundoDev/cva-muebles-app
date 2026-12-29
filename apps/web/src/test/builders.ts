import type { ProductAdminSummaryDto } from '@cva/shared';

/** A published product with a cover and a ready 3D model, named after its id. */
export function makeAdminProduct(
  id: string,
  overrides: Partial<ProductAdminSummaryDto> = {},
): ProductAdminSummaryDto {
  return {
    id,
    name: `Mueble ${id}`,
    slug: id,
    category: { id: 'c1', name: 'Living', slug: 'living' },
    price: null,
    coverUrl: 'https://example.com/cover.webp',
    has3d: true,
    woods: [],
    featured: false,
    status: 'published',
    modelStatus: 'ready',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
