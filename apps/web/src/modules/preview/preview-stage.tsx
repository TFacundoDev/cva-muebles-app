'use client';

import type { CategoryDto, GalleryPostDto, ProductSummaryDto, StoreSettings } from '@cva/shared';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CatalogLayout, PAGE_SIZE } from '@/modules/catalog/components/catalog-layout';
import { productHref } from '@/modules/catalog/components/product-card';
import { WithoutProductPrefetch } from '@/modules/catalog/components/product-link';
import { selectHomeProducts } from '@/modules/catalog/utils/home-selection';
import { ProductDetailView } from '@/modules/catalog/views/product-detail-view';
import { HomeHero, HomeHighlights } from '@/modules/store/components/home-sections';
import { type FromFrame, parseToFrame, readMessage, type ToFrame } from './protocol';
import { insertDraft, sceneReason, toSummary } from './scene';

/** Public storefront data the preview renders around the draft. */
export interface PreviewData {
  settings: StoreSettings;
  categories: CategoryDto[];
  products: ProductSummaryDto[];
  catalogTotal: number;
  woods: string[];
  /** Approved customer photos of the edited product. */
  galleryPosts: GalleryPostDto[];
}

type State = Extract<ToFrame, { type: 'cva-preview:state' }>;

/**
 * Document shown inside the editor's preview iframe. It renders the real storefront
 * components with the draft received from the parent window.
 *
 * @returns The requested scene, or a neutral empty state when nothing was received.
 */
export function PreviewStage({ settings, categories, products, catalogTotal, woods, galleryPosts }: PreviewData) {
  const [state, setState] = useState<State | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Opened directly: there is no editor to talk to.
    if (window.parent === window) return;
    const post = (message: FromFrame) => window.parent.postMessage(message, window.location.origin);
    const ready = () =>
      post({ type: 'cva-preview:ready', catalog: products.map(({ id, featured }) => ({ id, featured })) });
    const onMessage = (event: MessageEvent) => {
      const message = readMessage(event, window.parent, parseToFrame);
      if (message?.type === 'cva-preview:hello') ready();
      if (message?.type === 'cva-preview:state') setState(message);
    };
    window.addEventListener('message', onMessage);
    ready();
    return () => window.removeEventListener('message', onMessage);
  }, [products]);

  const draft = state ? toSummary(state.draft) : null;
  const list = state && draft ? insertDraft(products, draft, state.newerIds) : products;
  const scene = state?.scene;
  const reason = scene && draft ? sceneReason(scene, list, draft) : null;

  useEffect(() => {
    if (!scene) return;
    window.parent.postMessage({ type: 'cva-preview:status', scene, reason }, window.location.origin);
  }, [scene, reason]);

  const href = draft ? productHref(draft) : null;

  // Marks the edited product so the owner can find it among the others.
  useLayoutEffect(() => {
    const grid = scene === 'destacados' || scene === 'catalogo';
    for (const link of root.current?.querySelectorAll('a') ?? []) {
      link.toggleAttribute('data-preview-current', grid && link.getAttribute('href') === href);
    }
  });

  // Each scene starts at the top, or at the edited card when it is further down.
  useEffect(() => {
    if (!scene) return;
    const card = root.current?.querySelector('[data-preview-current]');
    const bottom = card?.getBoundingClientRect().bottom ?? 0;
    window.scrollTo({ top: bottom > window.innerHeight ? bottom - window.innerHeight + 24 : 0, behavior: 'instant' });
  }, [scene]);

  if (!state || !draft) {
    return <p className="flex min-h-screen items-center justify-center p-6 text-[15px] text-muted">Vista previa</p>;
  }

  const { hero, highlights, showsFeatured } = selectHomeProducts(list);
  const slide = Math.max(
    0,
    hero.findIndex((product) => product.id === draft.id),
  );
  const listed = products.some((product) => product.id === draft.id);

  return (
    <WithoutProductPrefetch>
      <div
        ref={root}
        inert
        data-preview-root
        className="min-h-screen pb-12 [&_[data-preview-current]]:outline-2 [&_[data-preview-current]]:outline-offset-2 [&_[data-preview-current]]:outline-acc"
      >
        {state.scene === 'portada' && (
          <HomeHero
            key={`${slide}-${hero.length}`}
            products={hero}
            tagline={settings.tagline}
            initialIndex={slide}
            autoplay={false}
          />
        )}
        {state.scene === 'destacados' && <HomeHighlights products={highlights} showsFeatured={showsFeatured} />}
        {state.scene === 'catalogo' && (
          <CatalogLayout
            category={null}
            search={{}}
            categories={categories}
            woods={[...new Set([...woods, ...draft.woods])].sort((a, b) => a.localeCompare(b, 'es'))}
            result={{ items: list.slice(0, PAGE_SIZE), total: catalogTotal + (listed ? 0 : 1) }}
          />
        )}
        {state.scene === 'ficha' && (
          <ProductDetailView
            key={draft.id}
            product={state.draft}
            settings={settings}
            galleryPosts={galleryPosts}
            relatedProducts={list.filter((product) => product.category.slug === draft.category.slug).slice(0, 5)}
          />
        )}
      </div>
    </WithoutProductPrefetch>
  );
}
