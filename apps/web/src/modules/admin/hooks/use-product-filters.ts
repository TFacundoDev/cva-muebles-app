'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_FILTERS, type ProductFilters, parseProductFilters, productsHref } from '../utils/product-filters';

const SEARCH_DELAY_MS = 200;

/**
 * Product list filters mirrored in the URL query, so that back, reload and links work.
 * Local state answers immediately; the URL follows, debounced while typing.
 * Requires a `<Suspense>` boundary because it reads the search params.
 *
 * @returns Current filters, an update function and a reset that keeps the sort order.
 */
export function useProductFilters() {
  const searchParams = useSearchParams();
  const urlHref = productsHref(parseProductFilters(searchParams));
  const [filters, setFilters] = useState(() => parseProductFilters(searchParams));
  // Addresses written by this hook that the router has not reported back yet.
  const written = useRef<string[]>([]);
  const lastHref = useRef(urlHref);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (urlHref === lastHref.current) return;
    lastHref.current = urlHref;
    const own = written.current.indexOf(urlHref);
    if (own >= 0) {
      written.current = written.current.slice(own + 1);
      return;
    }
    // Navigation from outside (back, a link): the URL wins.
    clearTimeout(timer.current);
    written.current = [];
    setFilters(parseProductFilters(new URLSearchParams(urlHref.split('?')[1])));
  }, [urlHref]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const write = (next: ProductFilters) => {
    const href = productsHref(next);
    if (href === (written.current.at(-1) ?? lastHref.current)) return;
    written.current.push(href);
    // Not router.replace: the list filters here, so there is nothing to ask the server for on each change.
    window.history.replaceState(null, '', href);
  };

  const update = (changes: Partial<ProductFilters>) => {
    const next = { ...filters, ...changes };
    setFilters(next);
    clearTimeout(timer.current);
    const typing = Object.keys(changes).join() === 'q' && changes.q !== '';
    if (typing) timer.current = setTimeout(() => write(next), SEARCH_DELAY_MS);
    else write(next);
  };

  const clear = () => update({ ...DEFAULT_FILTERS, orden: filters.orden });

  return { filters, update, clear };
}
