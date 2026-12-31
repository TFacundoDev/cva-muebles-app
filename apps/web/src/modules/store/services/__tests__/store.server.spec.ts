import { CACHE_TAGS, DEFAULT_SETTINGS } from '@cva/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiDownError, REVALIDATE_SECONDS } from '@/shared/api/server-client';
import { SERVER_API_URL } from '@/shared/config/env';
import { getSettings } from '../store.server';

vi.mock('next/server', () => ({ connection: vi.fn().mockResolvedValue(undefined) }));

describe('store.server', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('calls /settings/public with settings cache tag and returns settings on 200', async () => {
    const customSettings = {
      ...DEFAULT_SETTINGS,
      storeName: 'CVA Muebles Test',
      whatsappNumber: '5491112345678',
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(customSettings), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await getSettings();

    expect(fetchMock).toHaveBeenCalledWith(`${SERVER_API_URL}/settings/public`, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.settings] },
      signal: expect.any(AbortSignal),
    });
    expect(result).toEqual(customSettings);
  });

  it('fails instead of returning made-up settings when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('API down')));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(getSettings()).rejects.toThrow(ApiDownError);
  });
});
