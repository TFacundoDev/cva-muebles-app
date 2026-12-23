import { CACHE_TAGS, DEFAULT_SETTINGS } from '@cva/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REVALIDATE_SECONDS } from '@/shared/api/server-client';
import { SERVER_API_URL } from '@/shared/config/env';
import { getSettings } from './store.server';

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
    });
    expect(result).toEqual(customSettings);
  });

  it('returns DEFAULT_SETTINGS when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('API down')));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await getSettings();

    expect(result).toEqual(DEFAULT_SETTINGS);
  });
});
