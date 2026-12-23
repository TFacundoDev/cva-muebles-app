'use client';

import type { ProductSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { productHref } from './product-card';

const AUTOPLAY_MS = 6000;

/**
 * Portada del inicio: propuesta de valor fija a la izquierda y carrusel circular
 * con los muebles destacados a la derecha. Mantiene el bundle liviano sin cargar
 * `@google/model-viewer` en la portada.
 */
export function HeroCarousel({ products, tagline }: { products: ProductSummaryDto[]; tagline: string }) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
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

  const subtitleParts = [current.category.name, ...current.woods].filter(Boolean);

  const arrowClass =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink shadow-sm transition-colors hover:border-ink hover:bg-tint';

  return (
    <div className="wrap py-8 md:py-12">
      {/* biome-ignore lint/a11y/useSemanticElements: patrón WAI-ARIA de carrusel */}
      <div
        className="flex flex-col gap-8 md:grid md:grid-cols-12 md:items-center md:gap-10"
        role="group"
        aria-roledescription="carrusel"
        aria-label="Muebles destacados"
        onMouseEnter={() => setAuto(false)}
        onFocus={() => setAuto(false)}
      >
        <div className="flex flex-col gap-4 md:col-span-6">
          <span className="eyebrow">{tagline || 'Carpintería artesanal'}</span>

          <h1 className="font-serif text-[34px] font-bold leading-[1.08] text-ink sm:text-[40px] md:text-[46px]">
            Muebles de madera que podés ver en tu casa antes de elegir
          </h1>

          <p className="max-w-[500px] text-[16px] leading-relaxed text-muted md:text-[17px]">
            Giralos en 3D, mirá cómo quedan en tu living con realidad aumentada y consultanos por WhatsApp.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link href="/muebles" className="btn btn-primary">
              Ver el catálogo
            </Link>
            <Link href={productHref(current)} className="btn btn-outline">
              {current.has3d ? (
                <>
                  <Icon name="cube" size={16} /> Probar el 3D
                </>
              ) : (
                'Ver este mueble'
              )}
            </Link>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 md:col-span-6">
          <div className="flex w-full items-center justify-center gap-2 sm:gap-4">
            {many && (
              <button
                type="button"
                onClick={() => go(index - 1)}
                aria-label="Mueble anterior"
                className={arrowClass}
              >
                <Icon name="left" size={18} />
              </button>
            )}

            <div className="relative aspect-square w-full max-w-[290px] overflow-hidden rounded-full border border-line bg-white shadow-sm sm:max-w-[330px] md:max-w-[350px]">
              <Link
                href={productHref(current)}
                aria-label={`Ver ${current.name}`}
                className="group flex h-full w-full items-center justify-center"
              >
                {current.coverUrl ? (
                  <Image
                    key={current.id}
                    src={current.coverUrl}
                    alt={current.name}
                    fill
                    priority={index === 0}
                    sizes="(max-width: 640px) 290px, 350px"
                    className="hero-fade object-contain p-5 transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <Icon name="photo" size={56} className="text-line" />
                )}
              </Link>
            </div>

            {many && (
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label="Mueble siguiente"
                className={arrowClass}
              >
                <Icon name="right" size={18} />
              </button>
            )}
          </div>

          <div className="flex flex-col items-center gap-1 text-center" aria-live="polite">
            <p className="font-serif text-[19px] font-bold leading-snug text-ink">{current.name}</p>
            {subtitleParts.length > 0 && <p className="text-[14px] text-muted">{subtitleParts.join(' · ')}</p>}

            {many && (
              <div className="mt-1 flex items-center justify-center gap-1">
                {products.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Mostrar ${item.name}`}
                    aria-current={i === index ? 'true' : undefined}
                    className="flex h-7 w-7 items-center justify-center"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all ${i === index ? 'w-6 bg-acc' : 'w-2 bg-line'}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
