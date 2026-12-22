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

/** Sube la foto de un cliente y devuelve la key en almacenamiento. */
export function uploadGalleryPhoto(
  api: Api,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload('/gallery/upload-url', file, {}, onProgress);
}

/** Registra la publicación en la galería del cliente. */
export function createGalleryPost(api: Api, payload: CreateGalleryPostPayload): Promise<unknown> {
  return api.post('/gallery', payload);
}
