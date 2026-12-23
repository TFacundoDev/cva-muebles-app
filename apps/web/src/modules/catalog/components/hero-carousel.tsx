'use client';

import type { ProductSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { productHref } from './product-card';

const AUTOPLAY_MS = 6000;

type StageMode = 'photo' | '3d' | 'ar';

/**
 * Portada del inicio: propuesta de valor fija a la izquierda y carrusel con escenario
 * rectangular para los muebles destacados a la derecha. Mantiene el bundle liviano sin cargar
 * `@google/model-viewer` en la portada.
 */
export function HeroCarousel({ products }: { products: ProductSummaryDto[]; tagline?: string }) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [mode, setMode] = useState<StageMode>('photo');
  const current = products[index];
  const many = products.length > 1;
  const activeMode: StageMode = current.has3d ? mode : 'photo';

  useEffect(() => {
    if (!auto || !many) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setMode('photo');
      setIndex((prev) => (prev + 1) % products.length);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [auto, many, products.length]);

  const go = (next: number) => {
    setAuto(false);
    setMode('photo');
    setIndex((next + products.length) % products.length);
  };

  const arrowClass =
    'absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-ink/75 text-white shadow-sm backdrop-blur transition-colors hover:bg-ink';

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
        <div className="flex flex-col items-center gap-4 text-center md:col-span-5 md:items-start md:text-left">
          <span className="eyebrow">CARPINTERÍA ARTESANAL</span>

          <h1 className="font-serif text-[34px] font-bold leading-[1.08] text-ink sm:text-[40px] md:text-[46px]">
            Muebles de madera pensados para tu hogar
          </h1>

          <p className="max-w-[500px] text-[16px] leading-relaxed text-muted md:text-[17px]">
            Diseños artesanales en madera maciza, estándar o a medida.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 md:justify-start">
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

        <div className="flex flex-col items-center md:col-span-7">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#eae1d5] shadow-md md:aspect-[14/10]">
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
                  className="hero-fade object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <Icon name="photo" size={56} className="text-line" />
              )}
            </Link>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink/55 via-ink/15 to-transparent"
            />

            {activeMode === 'photo' && (
              <Link
                href={productHref(current)}
                className="absolute right-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-line/80 bg-white/92 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink shadow-sm backdrop-blur transition hover:border-ink hover:bg-ink hover:text-white"
              >
                Ver ficha <span aria-hidden="true">→</span>
              </Link>
            )}

            {activeMode !== 'photo' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-ink/82 p-6 pb-16 text-center text-[#faf8f5] backdrop-blur-md">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-[#faf8f5]">
                  <Icon name={activeMode === '3d' ? 'cube' : 'home'} size={24} />
                </div>
                <div className="flex max-w-[360px] flex-col gap-1">
                  <p className="font-serif text-[20px] font-bold leading-snug text-white">
                    {activeMode === '3d' ? 'Vista interactiva 3D' : 'Probalo en tu casa con AR'}
                  </p>
                  <p className="text-[14px] leading-relaxed text-[#ded6cc]">
                    {activeMode === '3d'
                      ? `Abrí ${current.name} para girarlo en 360° y ver cada terminación de la madera.`
                      : `Usá la cámara de tu celular para ubicar ${current.name} a escala real en tu ambiente.`}
                  </p>
                </div>
                <Link
                  href={productHref(current)}
                  className="btn bg-white !px-5 !py-2 !text-[13.5px] text-ink hover:bg-tint"
                >
                  {activeMode === '3d' ? 'Abrir visor 3D' : 'Abrir experiencia AR'}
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

            {(many || current.has3d) && (
              <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2">
                {many && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-ink/55 p-1 backdrop-blur-md">
                    {products.map((item, i) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => go(i)}
                        aria-label={`Mostrar ${item.name}`}
                        aria-current={i === index ? 'true' : undefined}
                        className={`relative flex h-8 w-11 items-center justify-center overflow-hidden rounded-lg border-2 transition sm:h-9 sm:w-12 ${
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
                )}

                {current.has3d && (
                  <div
                    role="tablist"
                    aria-label="Modo de visualización"
                    className="ml-auto flex items-center gap-0.5 whitespace-nowrap rounded-full border border-white/15 bg-ink/82 p-0.5 text-[11px] font-medium text-[#faf8f5] shadow-md backdrop-blur-md"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === 'photo'}
                      onClick={() => {
                        setAuto(false);
                        setMode('photo');
                      }}
                      className={`rounded-full px-2.5 py-1 transition-colors ${
                        activeMode === 'photo' ? 'bg-white text-ink shadow-sm' : 'text-[#faf8f5] hover:bg-white/10'
                      }`}
                    >
                      Fotos
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === '3d'}
                      onClick={() => {
                        setAuto(false);
                        setMode('3d');
                      }}
                      className={`rounded-full px-2.5 py-1 transition-colors ${
                        activeMode === '3d' ? 'bg-white text-ink shadow-sm' : 'text-[#faf8f5] hover:bg-white/10'
                      }`}
                    >
                      ◈ 3D
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === 'ar'}
                      onClick={() => {
                        setAuto(false);
                        setMode('ar');
                      }}
                      className={`rounded-full px-2.5 py-1 transition-colors ${
                        activeMode === 'ar' ? 'bg-white text-ink shadow-sm' : 'text-[#faf8f5] hover:bg-white/10'
                      }`}
                    >
                      En tu casa AR
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
