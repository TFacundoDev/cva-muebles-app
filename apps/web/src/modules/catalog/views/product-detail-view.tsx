import {
  buildWhatsAppLink,
  formatPrice,
  type GalleryPostDto,
  type ProductDetailDto,
  type ProductSummaryDto,
  type StoreSettings,
} from '@cva/shared';
import Link from 'next/link';
import { SITE_URL } from '@/shared/config/env';
import { FavoriteButton } from '@/shared/favorites/favorite-button';
import { GalleryTile } from '@/shared/ui/gallery-tile';
import { Icon, SectionTitle } from '@/shared/ui/ui';
import { ProductGrid } from '../components/product-card';
import { ProductMeasures } from '../components/product-measures';
import { ArButton, ProductStage, ViewerProvider } from '../components/product-viewer';
import { StickyColumn } from '../components/sticky-column';
import { WhatsAppCta } from '../components/whatsapp-cta';

/**
 * Product detail view featuring breadcrumbs, 3D/photo stage, specifications, AR/WhatsApp actions,
 * customer gallery submissions, and related products.
 *
 * @param props - Component properties.
 * @returns Complete product detail page layout.
 */
export function ProductDetailView({
  product,
  settings,
  galleryPosts,
  relatedProducts,
}: {
  product: ProductDetailDto;
  /** Store settings providing WhatsApp contact number and message template. */
  settings: StoreSettings;
  /** Approved customer gallery photos featuring this product. */
  galleryPosts: GalleryPostDto[];
  /** Candidate products from the same category (excluding the current item). */
  relatedProducts: ProductSummaryDto[];
}) {
  const others = relatedProducts.filter((item) => item.id !== product.id).slice(0, 4);
  const url = `${SITE_URL}/muebles/${product.category.slug}/${product.slug}`;
  const whatsappLink = buildWhatsAppLink(settings.whatsappNumber, settings.whatsappMessage, {
    producto: product.name,
    link: url,
  });

  const price = formatPrice(product.price);
  const specs: [string, string][] = [];
  if (product.woods.length) specs.push(['Madera', product.woods.join(', ')]);
  if (product.materials) specs.push(['Materiales', product.materials]);

  return (
    <>
      <section className="wrap flex flex-col gap-5 pt-6 md:gap-8 md:pt-10">
        <nav aria-label="Ruta" className="text-[13px] text-muted md:text-[14px]">
          <Link href="/" className="hover:underline">
            Inicio
          </Link>
          {' / '}
          <Link href="/muebles" className="hover:underline">
            Catálogo
          </Link>
          {' / '}
          <Link href={`/muebles/${product.category.slug}`} className="hover:underline">
            {product.category.name}
          </Link>
          {' / '}
          <span aria-current="page">{product.name}</span>
        </nav>

        <ViewerProvider model={product.model}>
          {/* Phones stack photos, info, details; from lg the info column sits beside the other two. */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,4fr)_minmax(0,3fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
            <div className="min-w-0">
              <ProductStage name={product.name} images={product.images} />
            </div>
            <StickyColumn className="flex flex-col gap-4 md:gap-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
              <div className="flex flex-col items-start gap-1">
                <Link
                  href={`/muebles/${product.category.slug}`}
                  className="flex min-h-11 items-center text-[15px] text-acc underline-offset-4 hover:underline md:min-h-0"
                >
                  {product.category.name}
                </Link>
                <h1 className="break-words text-[32px] md:text-[44px]">{product.name}</h1>
                <p className="text-[28px] font-semibold text-walnut md:text-[32px]">{price}</p>
              </div>
              {product.description && (
                <p className="whitespace-pre-line text-[16px] leading-[1.6] text-muted md:text-[17px]">
                  {product.description}
                </p>
              )}
              <div className="mt-1 flex flex-col gap-3">
                {whatsappLink ? (
                  <WhatsAppCta href={whatsappLink} price={price} />
                ) : (
                  <Link href="/#contacto" className="btn btn-outline min-h-12">
                    <Icon name="pin" size={18} /> Consultar en el local
                  </Link>
                )}
                <ArButton />
                <FavoriteButton
                  productId={product.id}
                  productName={product.name}
                  variant="inline"
                  className="min-h-11 w-full"
                />
              </div>
            </StickyColumn>
            <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
              <ProductMeasures widthCm={product.widthCm} depthCm={product.depthCm} heightCm={product.heightCm} />
              {specs.length > 0 && (
                <dl className="flex flex-col">
                  {specs.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 border-b border-line py-3.5 text-[15px]">
                      <dt className="text-muted">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </ViewerProvider>
      </section>

      <section className="wrap flex flex-col gap-6 pt-12 md:pt-16">
        {galleryPosts.length > 0 ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionTitle title="Así quedó en casas de clientes" size="sm" />
              <Link href="/galeria/subir" className="btn btn-outline min-h-11">
                <Icon name="up" size={18} /> Subir mi foto
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
              {galleryPosts.map((post) => (
                <GalleryTile key={post.id} post={{ ...post, product: null }} label={post.authorName} />
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-4">
            <h2 className="text-[19px] md:text-[22px]">Mostranos cómo quedó en tu casa</h2>
            <Link href="/galeria/subir" className="btn btn-outline min-h-11">
              <Icon name="up" size={18} /> Subir mi foto
            </Link>
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section className="wrap flex flex-col gap-6 pt-12 md:pt-16">
          <SectionTitle title="También te puede gustar" size="sm" />
          <ProductGrid products={others} />
        </section>
      )}
    </>
  );
}
