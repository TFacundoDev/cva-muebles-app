'use client';

import type { ProductAdminSummaryDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/shared/ui/ui';

/**
 * Showcase of published furniture as a swipeable row of cards. Arrow buttons
 * replace the hidden scrollbar on larger screens and only appear when the row overflows.
 *
 * @returns Titled row of product cards, or an empty state.
 */
export function Showroom({ products, hasProducts }: { products: ProductAdminSummaryDto[]; hasProducts: boolean }) {
  const rowRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const start = row.scrollLeft <= 1;
    const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
    setEdges((current) => (current.start === start && current.end === end ? current : { start, end }));
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the overflow depends on how many cards are rendered.
  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges, products.length]);

  const scrollPage = (direction: 1 | -1) => {
    const row = rowRef.current;
    row?.scrollBy({ left: direction * row.clientWidth * 0.8 });
  };

  const arrowClass = 'btn h-11 w-11 !border-line bg-white !p-0 enabled:hover:!border-ink';

  return (
    <section aria-labelledby="vidriera" className="flex min-w-0 flex-col gap-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id="vidriera" className="text-[22px]">
          Vidriera
        </h2>
        {!(edges.start && edges.end) && (
          <div className="hidden gap-2 md:flex">
            <button
              type="button"
              aria-label="Ver muebles anteriores"
              disabled={edges.start}
              onClick={() => scrollPage(-1)}
              className={arrowClass}
            >
              <Icon name="left" size={18} />
            </button>
            <button
              type="button"
              aria-label="Ver más muebles"
              disabled={edges.end}
              onClick={() => scrollPage(1)}
              className={arrowClass}
            >
              <Icon name="right" size={18} />
            </button>
          </div>
        )}
      </div>

      {products.length === 0 ? (
        <p className="card px-5 py-8 text-center text-[15px] text-muted">
          {hasProducts ? 'No hay muebles publicados. ' : 'La vidriera está vacía. '}
          <Link
            href={hasProducts ? '/admin/productos' : '/admin/productos/nuevo'}
            className="font-semibold text-acc underline"
          >
            {hasProducts ? 'Ver productos' : 'Cargar el primer producto'}
          </Link>
        </p>
      ) : (
        // On phones the row bleeds to the screen edge, hinting that it can be swiped.
        <ul
          ref={rowRef}
          onScroll={updateEdges}
          className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] motion-safe:scroll-smooth md:mx-0 md:scroll-px-0 md:gap-4 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {products.map((product) => (
            <li key={product.id} className="w-[152px] flex-none snap-start md:w-[204px]">
              <Link
                href={`/admin/productos/${product.id}`}
                className="card group flex h-full flex-col overflow-hidden transition-colors hover:border-ink focus-visible:-outline-offset-2"
              >
                <span className="relative flex aspect-square items-center justify-center overflow-hidden border-b border-line bg-tint">
                  {product.coverUrl ? (
                    <Image
                      src={product.coverUrl}
                      alt=""
                      width={204}
                      height={204}
                      unoptimized
                      className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.04]"
                    />
                  ) : (
                    <Icon name="photo" size={36} className="text-muted" />
                  )}
                  {product.has3d && (
                    <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-ink px-2 py-1 text-[12px] font-semibold leading-none text-white">
                      <Icon name="cube" size={13} /> 3D
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 flex-col px-3 py-2.5">
                  <span className="truncate text-[15px] font-semibold">{product.name}</span>
                  <span className="truncate text-[13px] text-muted">{product.category.name}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
