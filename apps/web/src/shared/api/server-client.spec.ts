import { CACHE_TAGS } from '@cva/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SERVER_API_URL } from '@/shared/config/env';
import { ApiDownError, emptyPage, REVALIDATE_SECONDS, read, readOr, toQuery } from './server-client';

function mockResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('server-client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('toQuery', () => {
    it('returns empty string when params object is empty or all values are omitted', () => {
      expect(toQuery({})).toBe('');
      expect(toQuery({ a: undefined, b: '', c: false })).toBe('');
    });

    it('includes strings, numbers, and true while omitting undefined, empty string, and false', () => {
      const query = toQuery({
        q: 'roble',
        page: 2,
        featured: true,
        with3d: false,
        wood: '',
        category: undefined,
      });

      expect(query).toBe('?q=roble&page=2&featured=true');
    });
  });

  describe('read', () => {
    it('calls fetch with SERVER_API_URL + path and next revalidate/tags and returns JSON on 200', async () => {
      const payload = { ok: true, items: [1, 2] };
      const fetchMock = vi.fn().mockResolvedValue(mockResponse(200, payload));
      vi.stubGlobal('fetch', fetchMock);

      const result = await read<typeof payload>('/products?page=1', [CACHE_TAGS.products]);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(`${SERVER_API_URL}/products?page=1`, {
        next: { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.products] },
      });
      expect(REVALIDATE_SECONDS).toBe(300);
      expect(result).toEqual(payload);
    });

    it('returns null on 404', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(404, { message: 'Not found' })));

      const result = await read('/products/inexistente', [CACHE_TAGS.products]);

      expect(result).toBeNull();
    });

    it('throws ApiDownError on 500', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(500, { message: 'Server error' })));

      await expect(read('/products', [CACHE_TAGS.products])).rejects.toThrow(ApiDownError);
    });

    it('throws ApiDownError when fetch rejects (network error)', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

      await expect(read('/products', [CACHE_TAGS.products])).rejects.toThrow(ApiDownError);
    });
  });

  describe('readOr', () => {
    it('returns data on 200', async () => {
      const data = [{ id: '1', name: 'Sillas' }];
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(200, data)));

      const result = await readOr('/categories', [CACHE_TAGS.categories], []);

      expect(result).toEqual(data);
    });

    it('returns fallback on 404 without throwing', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(404, { message: 'Not found' })));
      const fallback = [{ id: 'fallback' }];

      const result = await readOr('/categories', [CACHE_TAGS.categories], fallback);

      expect(result).toEqual(fallback);
    });

    it('returns fallback and logs error on network failure without throwing', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const fallback = emptyPage();

      const result = await readOr('/products', [CACHE_TAGS.products], fallback);

      expect(result).toEqual(fallback);
      expect(errorSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('emptyPage', () => {
    it('returns standard empty paginated structure', () => {
      expect(emptyPage()).toEqual({ items: [], total: 0, page: 1, pageSize: 24 });
    });
  });
});
