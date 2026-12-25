import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getProduct, getProducts } from '@/modules/catalog/services/catalog.server';
import { ProductDetailView } from '@/modules/catalog/views/product-detail-view';
import { getGallery } from '@/modules/gallery/services/gallery.server';
import { getSettings } from '@/modules/store/services/store.server';

interface Props {
  params: Promise<{ categoria: string; slug: string }>;
}

// No prebuilt list: each product page is generated on first visit and cached.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Mueble no encontrado' };
  const description =
    product.description || `${product.name}, en ${product.category.name.toLowerCase()}. Miralo en 3D.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/muebles/${product.category.slug}/${product.slug}` },
    // Preview image shown when sharing the link on WhatsApp.
    openGraph: {
      title: product.name,
      description,
      images: product.coverUrl ? [{ url: product.coverUrl, alt: product.name }] : [],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { categoria, slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  // Keep old links working if the product changed category.
  if (product.category.slug !== categoria) {
    permanentRedirect(`/muebles/${product.category.slug}/${product.slug}`);
  }

  const [settings, gallery, related] = await Promise.all([
    getSettings(),
    getGallery({ productId: product.id, pageSize: 6 }),
    getProducts({ category: product.category.slug, pageSize: 5 }),
  ]);

  return (
    <ProductDetailView
      product={product}
      settings={settings}
      galleryPosts={gallery.items}
      relatedProducts={related.items}
    />
  );
}
