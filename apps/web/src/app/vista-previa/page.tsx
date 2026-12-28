import { DEFAULT_SETTINGS } from '@cva/shared';
import type { Metadata } from 'next';
import { getCategories, getFacets, getProducts } from '@/modules/catalog/services/catalog.server';
import { getGallery } from '@/modules/gallery/services/gallery.server';
import { PreviewStage } from '@/modules/preview/preview-stage';
import { getSettings } from '@/modules/store/services/store.server';
import { orWhenDown } from '@/shared/api/server-client';

export const metadata: Metadata = { title: 'Vista previa', robots: { index: false, follow: false } };

/**
 * Preview document framed by the product editor. It only reads public storefront data;
 * the unsaved product arrives from the parent window.
 */
export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ producto?: string }> }) {
  const { producto } = await searchParams;
  const [settings, categories, catalog, facets, gallery] = await Promise.all([
    orWhenDown(getSettings(), DEFAULT_SETTINGS),
    orWhenDown(getCategories(), []),
    orWhenDown(getProducts({ pageSize: 60 }), { items: [], total: 0, page: 1, pageSize: 60 }),
    orWhenDown(getFacets(), { woods: [] }),
    producto ? orWhenDown(getGallery({ productId: producto, pageSize: 6 }), null) : null,
  ]);

  return (
    <PreviewStage
      settings={settings}
      categories={categories}
      products={catalog.items}
      catalogTotal={catalog.total}
      woods={facets.woods}
      galleryPosts={gallery?.items ?? []}
    />
  );
}
