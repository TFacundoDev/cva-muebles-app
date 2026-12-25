import {
  buildWhatsAppLink,
  type CategoryDto,
  type GalleryPostDto,
  type ProductSummaryDto,
  type StoreSettings,
} from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { HeroCarousel } from '@/modules/catalog/components/hero-carousel';
import { ProductGrid } from '@/modules/catalog/components/product-card';
import { GalleryTile } from '@/shared/ui/gallery-tile';
import { Icon, type IconName, SectionTitle } from '@/shared/ui/ui';

const BENEFITS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'cube',
    title: 'Muebles en 3D',
    text: 'En muchos modelos podés girarlos y mirar cada detalle.',
  },
  {
    icon: 'home',
    title: 'Probalo en tu casa',
    text: 'Muchos se ven en tu ambiente, a tamaño real, con la cámara del celu.',
  },
  {
    icon: 'leaf',
    title: 'Madera maciza',
    text: 'Trabajada a mano en nuestro taller.',
  },
];

/**
 * Storefront landing view composed of the hero carousel, benefits bar, category cards,
 * featured products, customer gallery preview, workshop story, and showroom contact section.
 *
 * @param props - Component properties.
 * @returns Complete storefront home page sections.
 */
export function HomeView({
  settings,
  categories,
  products,
  galleryPosts,
  catalogTotal,
}: {
  settings: StoreSettings;
  categories: CategoryDto[];
  products: ProductSummaryDto[];
  galleryPosts: GalleryPostDto[];
  /** Total catalog product count used to verify whether per-category counts are complete. */
  catalogTotal?: number;
}) {
  const featured = products.filter((product) => product.featured);
  // Prioritize products with a 3D model in the carousel.
  const hero = [...(featured.length > 0 ? featured : products)]
    .sort((a, b) => Number(b.has3d) - Number(a.has3d))
    .slice(0, 5);
  const highlights = (featured.length > 0 ? featured : products).slice(0, 4);
  // Each category is illustrated with a photo from one of its products.
  const categoryCover = (slug: string) =>
    products.find((product) => product.category.slug === slug && product.coverUrl)?.coverUrl;
  // Only show per-category counts when the list above fetched the full catalog.
  const complete = (catalogTotal ?? products.length) <= products.length;
  const categoryCount = (slug: string) => products.filter((product) => product.category.slug === slug).length;
  const whatsappLink = buildWhatsAppLink(settings.whatsappNumber, 'Hola, quería hacer una consulta.');
  const fullAddress = [settings.address, settings.city].filter(Boolean).join(', ');

  return (
    <>
      <section className="bg-gradient-to-b from-bg to-tint">
        {hero.length > 0 ? (
          <HeroCarousel products={hero} tagline={settings.tagline} />
        ) : (
          <div className="wrap flex flex-col gap-4 py-10 md:py-14">
            <span className="eyebrow">MADERA MACIZA · HECHO A MANO</span>
            <h1 className="max-w-[700px] text-[32px] leading-[1.08] md:text-[48px]">
              Muebles de madera pensados para tu hogar
            </h1>
            <div className="pt-1">
              <Link href="/muebles" className="btn btn-primary">
                Ver el catálogo
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="border-y border-line bg-white">
        <ul className="wrap grid gap-5 py-7 md:grid-cols-3 md:gap-8">
          {BENEFITS.map((benefit) => (
            <li key={benefit.title} className="flex items-start gap-3.5">
              <Icon name={benefit.icon} size={26} className="shrink-0 text-acc" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <b className="text-[16px] font-semibold leading-snug text-ink">{benefit.title}</b>
                <span className="text-[15px] leading-snug text-muted">{benefit.text}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {categories.length > 0 && (
        <section className="wrap flex flex-col gap-5 pt-12 md:gap-6 md:pt-16">
          <SectionTitle
            eyebrow="Categorías"
            title="Elegí por ambiente"
            subtitle="Empezá por el lugar de la casa que querés armar."
            size="sm"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-6">
            {categories.slice(0, 3).map((category) => {
              const cover = categoryCover(category.slug);
              const count = categoryCount(category.slug);
              return (
                <Link
                  key={category.id}
                  href={`/muebles/${category.slug}`}
                  className="group relative aspect-[4/3] min-h-[200px] overflow-hidden rounded-xl border border-line bg-tint md:min-h-[230px]"
                >
                  {cover ? (
                    <Image
                      src={cover}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Icon name="cube" size={38} className="text-muted" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-gradient-to-t from-ink/80 via-ink/15 to-transparent px-4 pb-3.5 pt-12 text-[#faf8f5]">
                    <span className="font-serif text-[20px] font-bold leading-tight md:text-[23px]">
                      {category.name}
                    </span>
                    {complete && (
                      <span className="text-[13.5px] text-[#e7e0d7]">
                        {count === 1 ? '1 mueble' : `${count} muebles`}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {highlights.length > 0 && (
        <section className="wrap flex flex-col gap-5 pt-12 md:gap-6 md:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle
              eyebrow="Selección del taller"
              title={featured.length > 0 ? 'Destacados' : 'Lo nuevo en el taller'}
              subtitle={featured.length > 0 ? 'Una selección para empezar a mirar.' : 'Recién salidos del taller.'}
              size="sm"
            />
            <Link href="/muebles" className="btn btn-outline !px-4 !py-2 !text-[13px]">
              Ver todo
            </Link>
          </div>
          <ProductGrid products={highlights} />
        </section>
      )}

      {galleryPosts.length > 0 && (
        <section className="wrap flex flex-col gap-5 pt-12 md:gap-6 md:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle
              eyebrow="Comunidad"
              title="Así quedaron en sus casas"
              subtitle="Fotos reales que mandan nuestros clientes."
              size="sm"
            />
            <Link href="/galeria" className="btn btn-outline !px-4 !py-2 !text-[13px]">
              Ver toda la galería
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {galleryPosts.map((post) => (
              <GalleryTile key={post.id} post={post} label={post.authorName} />
            ))}
          </div>
        </section>
      )}

      {settings.aboutText && (
        <section className="wrap pt-12 md:pt-16">
          <div className="grid gap-6 rounded-2xl bg-ink p-6 text-[#faf8f5] shadow-md md:grid-cols-12 md:items-center md:p-8">
            <div className="flex flex-col gap-3 md:col-span-7">
              <span className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#e08c69]">
                Sobre nosotros
              </span>
              <h2 className="font-serif text-[26px] leading-tight text-white md:text-[32px]">
                {settings.aboutTitle || 'El taller'}
              </h2>
              <div className="flex flex-col gap-2.5 text-[15px] leading-relaxed text-[#d8cfc5]">
                {settings.aboutText.split(/\n{2,}/).map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:col-span-5 md:grid-cols-1">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                <b className="font-serif text-[20px] font-semibold text-white">100%</b>
                <p className="text-[14px] text-[#d8cfc5]">Madera maciza</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                <b className="font-serif text-[20px] font-semibold text-white">3D + AR</b>
                <p className="text-[14px] text-[#d8cfc5]">En muchos muebles</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Last section: sits flush against the footer by offsetting its top margin. */}
      <section id="contacto" className="-mb-16 mt-12 scroll-mt-4 border-t border-line bg-tint md:-mb-20 md:mt-16">
        <div className="wrap grid gap-10 py-14 md:py-20 lg:grid-cols-12 lg:items-center lg:gap-14">
          <div className="flex flex-col gap-6 lg:col-span-6">
            <SectionTitle
              eyebrow="Showroom"
              title="Visitá el local"
              subtitle="Venite a ver y tocar la madera."
              size="md"
            />
            <ul className="flex flex-col gap-4 text-[16px]">
              <li className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white">
                  <Icon name="pin" size={18} className="text-acc" />
                </span>
                <span>{fullAddress || 'Corrientes, Argentina'}</span>
              </li>
              {settings.hours && (
                <li className="flex items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white">
                    <Icon name="clock" size={18} className="text-acc" />
                  </span>
                  <span>{settings.hours}</span>
                </li>
              )}
              {whatsappLink && (
                <li className="flex items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white">
                    <Icon name="phone" size={18} className="text-acc" />
                  </span>
                  <span>WhatsApp +{settings.whatsappNumber}</span>
                </li>
              )}
            </ul>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
              {settings.mapLink && (
                <a
                  href={settings.mapLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary !px-6 !py-3 !text-[15px]"
                >
                  <Icon name="pin" size={18} /> Cómo llegar
                </a>
              )}
              {whatsappLink && (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-wa !px-6 !py-3 !text-[15px]"
                >
                  <Icon name="phone" size={18} /> Escribinos por WhatsApp
                </a>
              )}
            </div>
          </div>
          <div className="flex min-h-[320px] flex-col items-center justify-center overflow-hidden rounded-xl border border-line bg-white shadow-sm md:min-h-[380px] lg:col-span-6">
            {settings.mapEmbedUrl ? (
              <iframe
                src={settings.mapEmbedUrl}
                title="Mapa con la ubicación del local"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full min-h-[320px] w-full border-0 md:min-h-[380px]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 p-8 text-center text-muted">
                <Icon name="pin" size={44} className="text-acc" />
                <b className="font-semibold text-ink">{settings.city || 'Corrientes'}</b>
                {settings.address && <span className="text-[15px]">{settings.address}</span>}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
