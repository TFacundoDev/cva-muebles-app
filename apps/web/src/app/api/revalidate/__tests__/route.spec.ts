import { CACHE_TAGS } from '@cva/shared';
import { revalidateTag } from 'next/cache';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../route';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

const call = (tags: unknown, secret = 'secreto') =>
  POST(
    new NextRequest('http://localhost/api/revalidate', {
      method: 'POST',
      headers: { 'x-revalidate-secret': secret },
      body: JSON.stringify({ tags }),
    }),
  );

describe('POST /api/revalidate', () => {
  beforeEach(() => {
    vi.stubEnv('REVALIDATE_SECRET', 'secreto');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('marks tags as stale instead of expiring them, for one day at most, so the last good copy survives an API outage', async () => {
    const response = await call([CACHE_TAGS.products, 'desconocida']);

    expect(await response.json()).toEqual({ revalidated: [CACHE_TAGS.products] });
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([[CACHE_TAGS.products, { expire: 86_400 }]]);
  });

  it('rejects a wrong secret', async () => {
    expect((await call([CACHE_TAGS.products], 'otro')).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
