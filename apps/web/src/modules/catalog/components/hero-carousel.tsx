'use client';

import { formatPrice, type ProductSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { productHref } from './product-card';

const AUTOPLAY_MS = 6000;

type MediaMode = 'photo' | '3d' | 'ar';

/**
 * Portada compacta del inicio: texto a la izquierda y carrusel protagonista a la derecha
 * en desktop; apilado compacto con foto arriba en celular. Mantiene el bundle liviano
 * sin cargar `@google/model-viewer` en la portada.
 */
export function HeroCarousel({ products, tagline }: { products: ProductSummaryDto[]; tagline: string }) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [mode, setMode] = useState<MediaMode>('photo');
  const current = products[index];
  const many = products.length > 1;
  const activeMode: MediaMode = current.has3d ? mode : 'photo';

  useEffect(() => {
    if (!auto || !many) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % products.length);
      setMode('photo');
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [auto, many, products.length]);

  const go = (next: number) => {
    setAuto(false);
    setMode('photo');
    setIndex((next + products.length) % products.length);
  };

  const selectMode = (nextMode: MediaMode) => {
    setAuto(false);
    setMode(nextMode);
  };

  const subtitleParts = [
    current.woods.length > 0 ? current.woods.join(' · ') : null,
    current.price != null ? formatPrice(current.price) : null,
  ].filter(Boolean);

  const arrowClass =
    'absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-ink/75 text-white backdrop-blur transition-colors hover:bg-ink';

  return (
    <div className="wrap py-6 md:py-8">
      {/* biome-ignore lint/a11y/useSemanticElements: patrón WAI-ARIA de carrusel */}
      <div
        className="flex flex-col gap-5 md:grid md:grid-cols-12 md:items-center md:gap-7"
        role="group"
        aria-roledescription="carrusel"
        aria-label="Muebles destacados"
        onMouseEnter={() => setAuto(false)}
        onFocus={() => setAuto(false)}
      >
        <div className="order-2 flex flex-col gap-3.5 md:order-1 md:col-span-5">
          <span className="self-start rounded-full border border-[#dccec0] bg-[#f8f0e8] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-acc">
            {tagline || 'Carpintería artesanal'}
          </span>

          <h1
            className="font-serif text-[26px] font-bold leading-[1.12] text-ink sm:text-[30px] md:text-[34px]"
            aria-live="polite"
          >
            {current.name}
          </h1>

          {subtitleParts.length > 0 && (
            <p className="text-[14px] font-medium text-muted md:text-[15px]">{subtitleParts.join(' · ')}</p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <Link href="/muebles" className="btn btn-primary">
              Ver el catálogo
            </Link>
            <Link href={productHref(current)} className="btn btn-outline">
              <Icon name="cube" size={16} /> {current.has3d ? 'Probar el 3D' : 'Ver este mueble'}
            </Link>
          </div>

          <div className="mt-1 flex items-center justify-between gap-3 border-t border-line/80 pt-3">
            <span className="text-[12px] font-medium uppercase tracking-[0.12em] text-muted">
              {current.category.name}
              {many && (
                <span className="ml-2 text-muted/70">
                  {String(index + 1).padStart(2, '0')} / {String(products.length).padStart(2, '0')}
                </span>
              )}
            </span>

            {many && (
              <div className="flex items-center gap-1">
                {products.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Mostrar ${item.name}`}
                    aria-current={i === index ? 'true' : undefined}
                    className="flex h-8 w-5 items-center justify-center"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all ${i === index ? 'w-5 bg-acc' : 'w-2 bg-line'}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="order-1 md:order-2 md:col-span-7">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-tint shadow-md md:aspect-[16/10]">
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
                  sizes="(max-width: 768px) 100vw, 58vw"
                  className="hero-fade object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              ) : (
                <Icon name="photo" size={56} className="text-line" />
              )}
            </Link>

            {activeMode === 'photo' && current.woods[0] && (
              <div className="pointer-events-none absolute left-4 top-4 hidden items-center gap-2 rounded-full border border-white/25 bg-ink/75 px-3 py-1.5 text-[11px] font-medium text-[#faf8f5] backdrop-blur md:flex">
                <span className="animate-hotspot h-2 w-2 rounded-full bg-[#d07a56]" />
                <span>{current.woods[0]}</span>
              </div>
            )}

            {activeMode === 'photo' && (
              <div className="pointer-events-none absolute right-4 bottom-12 hidden items-center gap-2 rounded-full border border-white/25 bg-ink/75 px-3 py-1.5 text-[11px] font-medium text-[#faf8f5] backdrop-blur md:flex">
                <span className="animate-hotspot h-2 w-2 rounded-full bg-[#d07a56]" />
                <span>{current.category.name}</span>
              </div>
            )}

            {activeMode !== 'photo' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-ink/72 p-6 text-center text-[#faf8f5] backdrop-blur-sm">
                <Icon name={activeMode === '3d' ? 'cube' : 'home'} size={34} className="text-[#d07a56]" />
                <div className="max-w-sm space-y-1">
                  <p className="font-serif text-[20px] font-semibold">
                    {activeMode === '3d' ? 'Vista 360° interactiva' : 'Realidad aumentada a escala real'}
                  </p>
                  <p className="text-[13px] leading-relaxed text-[#f5efe6]/85">
                    {activeMode === '3d'
                      ? 'Girá este mueble en 3D y revisá cada veta y proporción antes de consultar.'
                      : 'Ubicá este mueble en tu ambiente con la cámara de tu celular para ver cómo queda.'}
                  </p>
                </div>
                <Link href={productHref(current)} className="btn btn-primary mt-1">
                  {activeMode === '3d' ? 'Abrir visor 3D' : 'Probar en tu casa'}
                </Link>
              </div>
            )}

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

            {current.has3d && (
              <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-ink/88 p-0.5 text-[11px] font-semibold text-[#faf8f5] backdrop-blur">
                {(
                  [
                    { id: 'photo', label: 'Fotos' },
                    { id: '3d', label: '◈ 3D' },
                    { id: 'ar', label: 'En tu casa AR' },
                  ] as const
                ).map((tab) => {
                  const selected = activeMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => selectMode(tab.id)}
                      aria-pressed={selected}
                      className={`whitespace-nowrap rounded-full px-3 py-1 transition-colors ${
                        selected ? 'bg-acc text-white' : 'text-[#faf8f5]/85 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
