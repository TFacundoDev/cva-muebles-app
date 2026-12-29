'use client';

import type { ProductSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { productHref } from './product-card';
import { ProductLink } from './product-link';
import { ProductPhoto } from './product-photo';

const AUTOPLAY_MS = 6000;

/**
 * Home hero section pairing a fixed value proposition with a featured furniture carousel.
 * Avoids loading `@google/model-viewer` on the home page to keep the initial bundle lightweight.
 *
 * @param props - Component properties.
 * @returns Rendered storefront hero section.
 */
export function HeroCarousel({
  products,
  initialIndex = 0,
  autoplay = true,
}: {
  /** Featured products displayed in the carousel slides. */
  products: ProductSummaryDto[];
  /** Optional store tagline accepted by the hero contract. */
  tagline?: string;
  /** Slide shown first. */
  initialIndex?: number;
  /** Whether slides advance on their own. */
  autoplay?: boolean;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [auto, setAuto] = useState(autoplay);
  const current = products[index];
  const many = products.length > 1;

  useEffect(() => {
    if (!auto || !many) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % products.length);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [auto, many, products.length]);

  const go = (next: number) => {
    setAuto(false);
    setIndex((next + products.length) % products.length);
  };

  const arrowClass =
    'absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-ink/75 text-white shadow-sm backdrop-blur transition-colors hover:bg-ink';

  return (
    <div className="wrap py-5 md:py-8">
      {/* biome-ignore lint/a11y/useSemanticElements: WAI-ARIA carousel pattern */}
      <div
        className="flex flex-col gap-5 md:grid md:grid-cols-12 md:items-center md:gap-8"
        role="group"
        aria-roledescription="carrusel"
        aria-label="Muebles destacados"
        onMouseEnter={() => setAuto(false)}
        onFocus={() => setAuto(false)}
      >
        <div className="flex flex-col items-center gap-4 text-center md:col-span-5 md:items-start md:text-left">
          <span className="eyebrow">CARPINTERÍA ARTESANAL</span>

          <h1 className="font-serif text-[28px] font-bold leading-[1.08] text-ink sm:text-[38px] md:text-[46px]">
            Muebles de madera pensados para tu hogar
          </h1>

          <p className="max-w-[500px] text-[16px] leading-relaxed text-muted md:text-[17px]">
            Hechos a mano, principalmente en eucalipto, estándar o a medida.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 md:justify-start">
            <Link href="/muebles" className="btn btn-primary">
              Ver el catálogo
            </Link>
            <ProductLink href={productHref(current)} className="btn btn-outline">
              {current.has3d ? (
                <>
                  <Icon name="cube" size={16} /> Probar el 3D
                </>
              ) : (
                'Ver este mueble'
              )}
            </ProductLink>
          </div>
        </div>

        <div className="flex flex-col items-center md:col-span-7">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#eae1d5] shadow-md md:aspect-[14/10]">
            <ProductLink
              href={productHref(current)}
              aria-label={`Ver ${current.name}`}
              className="group flex h-full w-full items-center justify-center"
            >
              {current.coverUrl ? (
                <ProductPhoto
                  key={current.id}
                  src={current.coverUrl}
                  alt={current.name}
                  priority={index === 0}
                  sizes="(max-width: 768px) 100vw, 58vw"
                  className="hero-fade transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <Icon name="photo" size={56} className="text-line" />
              )}
            </ProductLink>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink/55 via-ink/15 to-transparent"
            />

            <ProductLink
              href={productHref(current)}
              className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-line/80 bg-white/92 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink shadow-sm backdrop-blur transition hover:border-ink hover:bg-ink hover:text-white sm:right-3.5 sm:top-3.5"
            >
              Ver ficha <span aria-hidden="true">→</span>
            </ProductLink>

            {many && (
              <>
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  aria-label="Mueble anterior"
                  className={`${arrowClass} left-3`}
                >
                  <Icon name="left" size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  aria-label="Mueble siguiente"
                  className={`${arrowClass} right-3`}
                >
                  <Icon name="right" size={18} />
                </button>
              </>
            )}

            {many && (
              <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-center gap-2 sm:justify-start">
                <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-ink/55 p-1 backdrop-blur-md">
                  {products.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => go(i)}
                      aria-label={`Mostrar ${item.name}`}
                      aria-current={i === index ? 'true' : undefined}
                      className={`relative flex h-8 w-10 items-center justify-center overflow-hidden rounded-lg border-2 transition sm:h-9 sm:w-12 ${
                        i === index
                          ? 'scale-[1.03] border-white opacity-100 ring-1 ring-acc'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      {item.coverUrl ? (
                        <Image src={item.coverUrl} alt="" fill sizes="56px" className="object-cover" />
                      ) : (
                        <Icon name="photo" size={14} className="text-white/80" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
