import { DEFAULT_SETTINGS, type ProductDetailDto } from '@cva/shared';
import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreviewStage } from '../preview-stage';
import { PREVIEW_SCENES } from '../protocol';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/vista-previa',
}));

vi.mock('next/link', () => ({
  default: ({ prefetch, children, ...props }: { href: string; prefetch?: boolean; children: ReactNode }) => (
    <a {...props} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

const draft: ProductDetailDto = {
  id: 'nuevo',
  slug: 'mesa-nueva',
  name: 'Mesa nueva',
  description: '',
  materials: '',
  status: 'published',
  price: null,
  widthCm: null,
  depthCm: null,
  heightCm: null,
  has3d: false,
  featured: false,
  coverUrl: null,
  woods: [],
  category: { id: 'c1', name: 'Mesas', slug: 'mesas' },
  images: [],
  model: null,
};

const stage = (
  <PreviewStage
    settings={DEFAULT_SETTINGS}
    categories={[]}
    products={[]}
    catalogTotal={0}
    woods={[]}
    galleryPosts={[]}
  />
);

const originalParent = window.parent;

describe('PreviewStage', () => {
  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: originalParent, configurable: true });
  });

  it('shows a neutral empty state when opened directly', () => {
    render(stage);
    expect(screen.getByText('Vista previa')).toBeInTheDocument();
  });

  it('announces itself and renders each scene with the received draft', () => {
    const parent = document.body.appendChild(document.createElement('iframe')).contentWindow as Window;
    const post = vi.spyOn(parent, 'postMessage').mockImplementation(() => {});
    Object.defineProperty(window, 'parent', { value: parent, configurable: true });
    window.scrollTo = vi.fn();

    render(stage);
    expect(post).toHaveBeenCalledWith({ type: 'cva-preview:ready', catalog: [] }, window.location.origin);

    for (const scene of PREVIEW_SCENES) {
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            data: { type: 'cva-preview:state', scene: scene.id, draft, newerIds: [] },
            origin: window.location.origin,
            source: parent,
          }),
        );
      });
      const shown = [...screen.queryAllByText('Mesa nueva'), ...screen.queryAllByLabelText('Ver Mesa nueva')];
      expect(shown.length).toBeGreaterThan(0);
      // The draft has no store page yet: loading it ahead would leave a 404 in the cache.
      for (const link of document.querySelectorAll('a[href="/muebles/mesas/mesa-nueva"]')) {
        expect(link).toHaveAttribute('data-prefetch', 'false');
      }
      expect(post).toHaveBeenLastCalledWith(
        { type: 'cva-preview:status', scene: scene.id, reason: null },
        window.location.origin,
      );
    }
  });
});
