import { getCategories, getProducts } from '@/modules/catalog/services/catalog.server';
import { getGallery } from '@/modules/gallery/services/gallery.server';
import { getSettings } from '@/modules/store/services/store.server';
import { HomeView } from '@/modules/store/views/home-view';

export default async function HomePage() {
  const [settings, categories, catalog, gallery] = await Promise.all([
    getSettings(),
    getCategories(),
    getProducts({ pageSize: 60 }),
    getGallery({ pageSize: 4 }),
  ]);

  return (
    <HomeView
      settings={settings}
      categories={categories}
      products={catalog.items}
      galleryPosts={gallery.items}
      catalogTotal={catalog.total}
    />
  );
}
