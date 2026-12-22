import { describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import {
  createGalleryPost,
  GALLERY_CLIENT_PATHS,
  uploadGalleryPhoto,
} from './gallery.client';

function createMockApi(): Api {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
  };
}

describe('gallery.client', () => {
  it('exposes the expected static gallery client paths', () => {
    expect(GALLERY_CLIENT_PATHS).toEqual({
      products: '/products?pageSize=60',
      mine: '/gallery/mine',
    });
  });

  it('uploads a gallery photo via /gallery/upload-url with empty extra and progress callback', async () => {
    const api = createMockApi();
    vi.mocked(api.upload).mockResolvedValue('gallery/key-1.jpg');
    const file = new Blob(['img'], { type: 'image/jpeg' });
    const onProgress = vi.fn();

    const key = await uploadGalleryPhoto(api, file, onProgress);

    expect(api.upload).toHaveBeenCalledWith('/gallery/upload-url', file, {}, onProgress);
    expect(key).toBe('gallery/key-1.jpg');
  });

  it('uploads a gallery photo without onProgress when omitted', async () => {
    const api = createMockApi();
    vi.mocked(api.upload).mockResolvedValue('gallery/key-2.jpg');
    const file = new Blob(['img'], { type: 'image/png' });

    const key = await uploadGalleryPhoto(api, file);

    expect(api.upload).toHaveBeenCalledWith('/gallery/upload-url', file, {}, undefined);
    expect(key).toBe('gallery/key-2.jpg');
  });

  it('creates a gallery post at /gallery with the payload', async () => {
    const api = createMockApi();
    const created = { id: 'post-1' };
    vi.mocked(api.post).mockResolvedValue(created);
    const payload = {
      key: 'gallery/key-1.jpg',
      productId: 'prod-1',
      caption: 'Quedó genial en el living',
      consent: true as const,
    };

    const result = await createGalleryPost(api, payload);

    expect(api.post).toHaveBeenCalledWith('/gallery', payload);
    expect(result).toEqual(created);
  });
});
