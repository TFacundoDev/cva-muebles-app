import type { Metadata } from 'next';
import { getCategories } from '@/modules/catalog/services/catalog.server';
import { getGallery } from '@/modules/gallery/services/gallery.server';
import { GalleryView } from '@/modules/gallery/views/gallery-view';
import { parsePage, parseText } from '@/shared/lib/search-params';

export const metadata: Metadata = {
  title: 'Galería de clientes',
  description: 'Fotos que mandan nuestros clientes: así quedaron los muebles en sus casas.',
};

const PAGE_SIZE = 24;

export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; pagina?: string }>;
}) {
  const { categoria: rawCategory, pagina } = await searchParams;
  const categoria = parseText(rawCategory, 80);
  const page = parsePage(pagina);
  const [categories, gallery] = await Promise.all([
    getCategories(),
    getGallery({ category: categoria, page, pageSize: PAGE_SIZE }),
  ]);

  return (
    <GalleryView
      categories={categories}
      gallery={gallery}
      activeCategory={categoria}
      page={page}
    />
  );
}
