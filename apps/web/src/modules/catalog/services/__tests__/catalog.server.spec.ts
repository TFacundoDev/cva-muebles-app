import { CACHE_TAGS } from '@cva/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiDownError, REVALIDATE_SECONDS } from '@/shared/api/server-client';
import { SERVER_API_URL } from '@/shared/config/env';
import { getCategories, getFacets, getProduct, getProducts } from '../catalog.server';

vi.mock('next/server', () => ({ connection: vi.fn().mockResolvedValue(undefined) }));

function mockJson(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('catalog.server', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('getCategories', () => {
    it('calls /categories with categories tag and returns parsed list', async () => {
      const categories = [{ id: 'cat-1', name: 'Mesas', slug: 'mesas' }];
      const fetchMock = vi.fn().mockResolvedValue(mockJson(200, categories));
      vi.stubGlobal('fetch', fetchMock);

      const result = await getCategories();

      expect(fetchMock).toHaveBeenCalledWith(`${SERVER_API_URL}/categories`, {
        next: { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.categories] },
        signal: expect.any(AbortSignal),
      });
      expect(result).toEqual(categories);
    });

    it('fails instead of returning [] when the API fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockJson(500, { message: 'Error' })));
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(getCategories()).rejects.toThrow(ApiDownError);
    });
  });

  describe('getProducts', () => {
    it('builds query params on /products?... with products tag', async () => {
      const page = { items: [{ id: 'p-1', slug: 'mesa-roble' }], total: 1, page: 2, pageSize: 12 };
      const fetchMock = vi.fn().mockResolvedValue(mockJson(200, page));
      vi.stubGlobal('fetch', fetchMock);

      const result = await getProducts({
        category: 'mesas',
        wood: 'roble',
        q: 'comedor',
        featured: true,
        with3d: false,
        page: 2,
        pageSize: 12,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `${SERVER_API_URL}/products?category=mesas&wood=roble&q=comedor&featured=true&page=2&pageSize=12`,
        {
          next: { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.products] },
          signal: expect.any(AbortSignal),
        },
      );
      expect(result).toEqual(page);
    });

    it('fails instead of returning an empty catalog when the API fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(getProducts()).rejects.toThrow(ApiDownError);
    });
  });

  describe('getFacets', () => {
    it('calls /products/facets with products tag', async () => {
      const facets = { woods: ['Roble', 'Paraíso'] };
      const fetchMock = vi.fn().mockResolvedValue(mockJson(200, facets));
      vi.stubGlobal('fetch', fetchMock);

      const result = await getFacets();

      expect(fetchMock).toHaveBeenCalledWith(`${SERVER_API_URL}/products/facets`, {
        next: { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.products] },
        signal: expect.any(AbortSignal),
      });
      expect(result).toEqual(facets);
    });

    it('fails when the API fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockJson(503, { message: 'Unavailable' })));
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(getFacets()).rejects.toThrow(ApiDownError);
    });
  });

  describe('getProduct', () => {
    it('encodes slug with encodeURIComponent and uses products tag', async () => {
      const product = { id: 'p-1', slug: 'mesa roble/xl' };
      const fetchMock = vi.fn().mockResolvedValue(mockJson(200, product));
      vi.stubGlobal('fetch', fetchMock);

      const result = await getProduct('mesa roble/xl');

      expect(fetchMock).toHaveBeenCalledWith(`${SERVER_API_URL}/products/mesa%20roble%2Fxl`, {
        next: { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.products] },
        signal: expect.any(AbortSignal),
      });
      expect(result).toEqual(product);
    });

    it('returns null on 404', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockJson(404, { message: 'Not found' })));

      const result = await getProduct('inexistente');

      expect(result).toBeNull();
    });

    it('throws ApiDownError on 500', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockJson(500, { message: 'Server error' })));
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(getProduct('mesa-roble')).rejects.toThrow(ApiDownError);
    });
  });
});
