import type {
  GalleryStatus,
  ImageDto,
  ModelAdminDto,
  ModelSourceKind,
  ProductAdminDto,
  StoreSettings,
} from '@cva/shared';
import type { Api } from '@/shared/api/browser-client';

export const ADMIN_PATHS = {
  products: (query?: string) => `/admin/products?pageSize=100${query ? `&q=${encodeURIComponent(query)}` : ''}`,
  categories: '/categories',
  gallery: (status: GalleryStatus) => `/admin/gallery?status=${status}&pageSize=60`,
  galleryCounts: '/admin/gallery/counts',
  settings: '/settings/public',
  users: '/admin/users',
  modelCapabilities: '/admin/model-capabilities',
} as const;

/** Fetches full product details for editing in the admin panel. */
export function getAdminProduct(api: Api, id: string): Promise<ProductAdminDto> {
  return api.get<ProductAdminDto>(`/admin/products/${id}`);
}

/** Creates a new product from the admin editor. */
export function createAdminProduct(api: Api, data: Record<string, unknown>): Promise<ProductAdminDto> {
  return api.post<ProductAdminDto>('/admin/products', data);
}

/** Partially updates an existing product (details or status). */
export function updateAdminProduct(api: Api, id: string, data: Record<string, unknown>): Promise<ProductAdminDto> {
  return api.patch<ProductAdminDto>(`/admin/products/${id}`, data);
}

/** Deletes a product from the catalog. */
export function deleteAdminProduct(api: Api, id: string): Promise<void> {
  return api.del(`/admin/products/${id}`);
}

/** Uploads a product image and returns its storage key. */
export function uploadProductImage(
  api: Api,
  productId: string,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload(`/admin/products/${productId}/images/upload-url`, file, undefined, onProgress);
}

/** Registers an uploaded image on a product. */
export function addProductImage(api: Api, productId: string, key: string): Promise<ImageDto> {
  return api.post<ImageDto>(`/admin/products/${productId}/images`, { key });
}

/** Reorders a product's images according to the given array of IDs. */
export function reorderProductImages(api: Api, productId: string, ids: string[]): Promise<ImageDto[]> {
  return api.put<ImageDto[]>(`/admin/products/${productId}/images/order`, { ids });
}

/** Deletes an image from a product. */
export function deleteProductImage(api: Api, productId: string, imageId: string): Promise<void> {
  return api.del(`/admin/products/${productId}/images/${imageId}`);
}

/** Fetches the 3D model status for a product. */
export function getProductModel(api: Api, productId: string): Promise<ModelAdminDto> {
  return api.get<ModelAdminDto>(`/admin/products/${productId}/model`);
}

/** Uploads a file (.glb or image) associated with a product's 3D model. */
export function uploadProductModelFile(
  api: Api,
  productId: string,
  file: Blob,
  kind: 'model' | 'image',
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload(`/admin/products/${productId}/model/upload-url`, file, { kind }, onProgress);
}

/** Attaches a manually uploaded 3D model to the product. */
export function attachProductModel(
  api: Api,
  productId: string,
  payload: { source: ModelSourceKind; key: string },
): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model`, payload);
}

/** Requests AI 3D model generation from uploaded photos. */
export function generateProductModelWithAi(
  api: Api,
  productId: string,
  imageKeys: string[],
): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model`, { source: 'ai', imageKeys });
}

/** Saves the generated poster image for a product's 3D model. */
export function saveProductModelPoster(api: Api, productId: string, key: string): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model/poster`, { key });
}

/** Deletes the 3D model associated with a product. */
export function deleteProductModel(api: Api, productId: string): Promise<void> {
  return api.del(`/admin/products/${productId}/model`);
}

/** Creates a new product category. */
export function createAdminCategory(api: Api, name: string): Promise<unknown> {
  return api.post('/admin/categories', { name });
}

/** Updates a category's name or sort order. */
export function updateAdminCategory(
  api: Api,
  id: string,
  data: { name?: string; sortOrder?: number },
): Promise<unknown> {
  return api.patch(`/admin/categories/${id}`, data);
}

/** Deletes a category. */
export function deleteAdminCategory(api: Api, id: string): Promise<void> {
  return api.del(`/admin/categories/${id}`);
}

/** Updates the moderation status of a gallery post. */
export function moderateGalleryPost(api: Api, id: string, status: GalleryStatus): Promise<unknown> {
  return api.patch(`/admin/gallery/${id}`, { status });
}

/** Permanently deletes a gallery post. */
export function deleteGalleryPost(api: Api, id: string): Promise<void> {
  return api.del(`/admin/gallery/${id}`);
}

/** Saves general store settings. */
export function saveAdminSettings(api: Api, data: StoreSettings): Promise<StoreSettings> {
  return api.patch<StoreSettings>('/admin/settings', data);
}

/** Triggers a manual backup of store data. */
export function createAdminBackup(api: Api): Promise<{ file: string | null }> {
  return api.post<{ file: string | null }>('/admin/backup');
}
