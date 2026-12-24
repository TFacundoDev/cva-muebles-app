import { CACHE_TAGS } from '@cva/shared';
import { connection } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SERVER_API_URL } from '@/shared/config/env';
import {
  API_TIMEOUT_MS,
  ApiDownError,
  orWhenDown,
  REVALIDATE_SECONDS,
  read,
  readExisting,
  toQuery,
} from './server-client';

// Como en una visita común: connection() no frena nada.
vi.mock('next/server', () => ({ connection: vi.fn().mockResolvedValue(undefined) }));

function mockResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('server-client', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(connection).mockReset().mockResolvedValue(undefined);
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
        signal: expect.any(AbortSignal),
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

  describe('timeout', () => {
    // AbortSignal.timeout usa relojes internos que vitest no puede adelantar: se reemplaza
    // por una señal que se corta a mano.
    function stubTimeout() {
      const controller = new AbortController();
      const spy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
      return { spy, expire: () => controller.abort(new DOMException('timeout', 'TimeoutError')) };
    }

    const hang = (signal: AbortSignal) =>
      new Promise<never>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      });

    it('aborts a hanging fetch and treats it as the API being down', async () => {
      const { spy, expire } = stubTimeout();
      const fetchMock = vi.fn((_url: string, init: RequestInit) => hang(init.signal as AbortSignal));
      vi.stubGlobal('fetch', fetchMock);

      const result = expect(readExisting('/products', [CACHE_TAGS.products])).rejects.toThrow(ApiDownError);
      expire();
      await result;

      expect(spy).toHaveBeenCalledWith(API_TIMEOUT_MS);
      expect(fetchMock.mock.calls[0]?.[1].signal?.aborted).toBe(true);
      expect(connection).toHaveBeenCalled();
    });

    it('also covers a response whose body never finishes', async () => {
      const { expire } = stubTimeout();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: RequestInit) => ({
          status: 200,
          ok: true,
          json: () => hang(init.signal as AbortSignal),
        })),
      );

      const result = expect(orWhenDown(readExisting('/products', [CACHE_TAGS.products]), [])).resolves.toEqual([]);
      await Promise.resolve();
      expire();
      await result;
    });
  });

  describe('readExisting', () => {
    it('returns data on 200, including a genuinely empty list', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(200, [])));

      expect(await readExisting('/categories', [CACHE_TAGS.categories])).toEqual([]);
      expect(connection).not.toHaveBeenCalled();
    });

    it.each([
      ['network failure', () => Promise.reject(new TypeError('fetch failed'))],
      ['500', () => Promise.resolve(mockResponse(500, {}))],
      ['404', () => Promise.resolve(mockResponse(404, {}))],
    ])('never turns a failure into an empty list (%s)', async (_name, respond) => {
      vi.stubGlobal('fetch', vi.fn(respond));

      await expect(readExisting('/products', [CACHE_TAGS.products])).rejects.toThrow(ApiDownError);
    });

    it('stops static generation before failing, so Next keeps the last good page', async () => {
      const staticBailout = new Error('DYNAMIC_SERVER_USAGE');
      vi.mocked(connection).mockRejectedValue(staticBailout);
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

      await expect(readExisting('/products', [CACHE_TAGS.products])).rejects.toBe(staticBailout);
    });
  });

  describe('orWhenDown', () => {
    it('returns the data when the read works', async () => {
      expect(await orWhenDown(Promise.resolve(['a']), [])).toEqual(['a']);
    });

    it('returns the fallback when the API is down', async () => {
      expect(await orWhenDown(Promise.reject(new ApiDownError('caída')), ['x'])).toEqual(['x']);
    });

    it('lets Next internal errors through, so a degraded page is never cached', async () => {
      const staticBailout = new Error('DYNAMIC_SERVER_USAGE');

      await expect(orWhenDown(Promise.reject(staticBailout), ['x'])).rejects.toBe(staticBailout);
    });
  });
});
