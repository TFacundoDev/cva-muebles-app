import type { Api } from '@/shared/api/browser-client';

/** API paths used by customer gallery client hooks. */
export const GALLERY_CLIENT_PATHS = {
  products: '/products?pageSize=60',
  mine: '/gallery/mine',
} as const;

/** Payload for submitting a newly uploaded customer photo to the gallery. */
export interface CreateGalleryPostPayload {
  key: string;
  productId: string;
  caption: string;
  consent: true;
}

/**
 * Uploads a customer gallery photo directly to storage and returns its storage key.
 *
 * @param api - Authenticated browser API client.
 * @param file - Image file blob to upload.
 * @param onProgress - Optional progress callback receiving a fraction in `[0, 1]`.
 * @returns Uploaded storage object key.
 */
export function uploadGalleryPhoto(
  api: Api,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload('/gallery/upload-url', file, {}, onProgress);
}

/**
 * Submits a customer photo post to the gallery for moderation.
 *
 * @param api - Authenticated browser API client.
 * @param payload - Storage key, linked product ID, caption, and publication consent.
 * @returns Server response payload.
 */
export function createGalleryPost(api: Api, payload: CreateGalleryPostPayload): Promise<unknown> {
  return api.post('/gallery', payload);
}
