import type { Api } from '@/shared/api/browser-client';

export const GALLERY_CLIENT_PATHS = {
  products: '/products?pageSize=60',
  mine: '/gallery/mine',
} as const;

export interface CreateGalleryPostPayload {
  key: string;
  productId: string;
  caption: string;
  consent: true;
}

/** Uploads a customer photo and returns its storage key. */
export function uploadGalleryPhoto(
  api: Api,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload('/gallery/upload-url', file, {}, onProgress);
}

/** Submits the post to the customer gallery. */
export function createGalleryPost(api: Api, payload: CreateGalleryPostPayload): Promise<unknown> {
  return api.post('/gallery', payload);
}
