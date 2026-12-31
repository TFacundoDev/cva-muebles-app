import { CACHE_TAGS } from '@cva/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiDownError, REVALIDATE_SECONDS } from '@/shared/api/server-client';
import { SERVER_API_URL } from '@/shared/config/env';
import { getGallery } from '../gallery.server';

vi.mock('next/server', () => ({ connection: vi.fn().mockResolvedValue(undefined) }));

describe('gallery.server', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('builds query params on /gallery?... with gallery and products cache tags', async () => {
    const page = { items: [{ id: 'g-1' }], total: 1, page: 2, pageSize: 10 };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(page), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await getGallery({
      productId: 'prod-1',
      category: 'mesas',
      page: 2,
      pageSize: 10,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${SERVER_API_URL}/gallery?productId=prod-1&category=mesas&page=2&pageSize=10`,
      {
        next: {
          revalidate: REVALIDATE_SECONDS,
          tags: [CACHE_TAGS.gallery, CACHE_TAGS.products],
        },
        signal: expect.any(AbortSignal),
      },
    );
    expect(result).toEqual(page);
  });

  it('calls /gallery without query string when filters are empty and fails when the API fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('API down'));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(getGallery()).rejects.toThrow(ApiDownError);

    expect(fetchMock).toHaveBeenCalledWith(`${SERVER_API_URL}/gallery`, {
      next: {
        revalidate: REVALIDATE_SECONDS,
        tags: [CACHE_TAGS.gallery, CACHE_TAGS.products],
      },
      signal: expect.any(AbortSignal),
    });
  });
});
