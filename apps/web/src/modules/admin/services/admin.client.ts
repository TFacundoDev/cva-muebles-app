import type {
  GalleryStatus,
  ImageDto,
  ModelAdminDto,
  ModelSourceKind,
  Paginated,
  ProductAdminDto,
  ProductAdminSummaryDto,
  StoreSettings,
  StoreSettingsDto,
  UserCreate,
  UserDetailDto,
  UserUpdate,
} from '@cva/shared';
import type { Api } from '@/shared/api/browser-client';

/** Endpoint builders and paths consumed by admin panel hooks. */
export const ADMIN_PATHS = {
  products: (query?: string) => `/admin/products?pageSize=100${query ? `&q=${encodeURIComponent(query)}` : ''}`,
  categories: '/categories',
  gallery: (status: GalleryStatus) => `/admin/gallery?status=${status}&pageSize=60`,
  galleryCounts: '/admin/gallery/counts',
  settings: '/settings/public',
  users: '/admin/users',
  user: (id: string) => `/admin/users/${encodeURIComponent(id)}`,
  modelCapabilities: '/admin/model-capabilities',
} as const;

/**
 * Loads the whole catalog, page by page: the panel searches, counts, and groups it in the browser.
 *
 * @param api - Authenticated browser API client.
 * @param path - First page, from `ADMIN_PATHS.products()`.
 * @returns A single page holding every product.
 */
export async function loadAllProducts(api: Api, path: string): Promise<Paginated<ProductAdminSummaryDto>> {
  const first = await api.get<Paginated<ProductAdminSummaryDto>>(path);
  const pages = Math.ceil(first.total / first.pageSize);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
      api.get<Paginated<ProductAdminSummaryDto>>(`${path}&page=${index + 2}`),
    ),
  );
  // A product created meanwhile shifts the pages, so one may come twice.
  const products = new Map([first, ...rest].flatMap((page) => page.items).map((product) => [product.id, product]));
  return { ...first, items: [...products.values()] };
}

/**
 * Fetches full product details for editing in the admin panel.
 *
 * @param api - Authenticated browser API client.
 * @param id - Product identifier.
 * @returns Admin product detail DTO.
 */
export function getAdminProduct(api: Api, id: string): Promise<ProductAdminDto> {
  return api.get<ProductAdminDto>(`/admin/products/${id}`);
}

/**
 * Creates a new product from the admin editor.
 *
 * @param api - Authenticated browser API client.
 * @param data - Product input payload.
 * @returns Newly created admin product DTO.
 */
export function createAdminProduct(api: Api, data: Record<string, unknown>): Promise<ProductAdminDto> {
  return api.post<ProductAdminDto>('/admin/products', data);
}

/**
 * Partially updates an existing product's details or publication status.
 *
 * @param api - Authenticated browser API client.
 * @param id - Product identifier.
 * @param data - Partial product fields to update.
 * @returns Updated admin product DTO.
 */
export function updateAdminProduct(api: Api, id: string, data: Record<string, unknown>): Promise<ProductAdminDto> {
  return api.patch<ProductAdminDto>(`/admin/products/${id}`, data);
}

/**
 * Deletes a product from the catalog.
 *
 * @param api - Authenticated browser API client.
 * @param id - Product identifier.
 */
export function deleteAdminProduct(api: Api, id: string): Promise<void> {
  return api.del(`/admin/products/${id}`);
}

/**
 * Uploads a product image directly to object storage and returns its storage key.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param file - Image binary to upload.
 * @param onProgress - Optional progress callback receiving a fraction in `[0, 1]`.
 * @returns Uploaded storage object key.
 */
export function uploadProductImage(
  api: Api,
  productId: string,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload(`/admin/products/${productId}/images/upload-url`, file, undefined, onProgress);
}

/**
 * Registers an uploaded image key on a product.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param key - Storage key returned by {@link uploadProductImage}.
 * @returns Created image DTO.
 */
export function addProductImage(api: Api, productId: string, key: string): Promise<ImageDto> {
  return api.post<ImageDto>(`/admin/products/${productId}/images`, { key });
}

/**
 * Reorders a product's images to match the given array of image IDs.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param ids - Ordered list of image identifiers.
 * @returns Reordered product image DTOs.
 */
export function reorderProductImages(api: Api, productId: string, ids: string[]): Promise<ImageDto[]> {
  return api.put<ImageDto[]>(`/admin/products/${productId}/images/order`, { ids });
}

/**
 * Deletes an image from a product.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param imageId - Image identifier.
 */
export function deleteProductImage(api: Api, productId: string, imageId: string): Promise<void> {
  return api.del(`/admin/products/${productId}/images/${imageId}`);
}

/**
 * Fetches the 3D model processing status and metadata for a product.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @returns Admin 3D model DTO.
 */
export function getProductModel(api: Api, productId: string): Promise<ModelAdminDto> {
  return api.get<ModelAdminDto>(`/admin/products/${productId}/model`);
}

/**
 * Uploads a `.glb` model or reference/poster image associated with a product's 3D model.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param file - File blob to upload.
 * @param kind - Upload slot kind (`'model'` or `'image'`).
 * @param onProgress - Optional progress callback receiving a fraction in `[0, 1]`.
 * @returns Uploaded storage object key.
 */
export function uploadProductModelFile(
  api: Api,
  productId: string,
  file: Blob,
  kind: 'model' | 'image',
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload(`/admin/products/${productId}/model/upload-url`, file, { kind }, onProgress);
}

/**
 * Attaches an uploaded 3D model file to a product.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param payload - Model source kind and uploaded storage key.
 * @returns Updated admin 3D model DTO.
 */
export function attachProductModel(
  api: Api,
  productId: string,
  payload: { source: ModelSourceKind; key: string },
): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model`, payload);
}

/**
 * Requests AI 3D model generation from uploaded product photos.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param imageKeys - Storage keys of uploaded reference photos.
 * @returns Queued admin 3D model DTO.
 */
export function generateProductModelWithAi(api: Api, productId: string, imageKeys: string[]): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model`, { source: 'ai', imageKeys });
}

/**
 * Saves the captured poster image for a product's 3D model.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 * @param key - Storage key of the uploaded poster image.
 * @returns Updated admin 3D model DTO.
 */
export function saveProductModelPoster(api: Api, productId: string, key: string): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model/poster`, { key });
}

/**
 * Deletes the 3D model associated with a product.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Product identifier.
 */
export function deleteProductModel(api: Api, productId: string): Promise<void> {
  return api.del(`/admin/products/${productId}/model`);
}

/**
 * Creates a new product category.
 *
 * @param api - Authenticated browser API client.
 * @param name - Display name of the new category.
 * @returns Server response payload.
 */
export function createAdminCategory(api: Api, name: string): Promise<unknown> {
  return api.post('/admin/categories', { name });
}

/**
 * Updates a category's name or sort order.
 *
 * @param api - Authenticated browser API client.
 * @param id - Category identifier.
 * @param data - Fields to update (`name` and/or `sortOrder`).
 * @returns Server response payload.
 */
export function updateAdminCategory(
  api: Api,
  id: string,
  data: { name?: string; sortOrder?: number },
): Promise<unknown> {
  return api.patch(`/admin/categories/${id}`, data);
}

/**
 * Deletes a category.
 *
 * @param api - Authenticated browser API client.
 * @param id - Category identifier.
 */
export function deleteAdminCategory(api: Api, id: string): Promise<void> {
  return api.del(`/admin/categories/${id}`);
}

/**
 * Updates the moderation status of a customer gallery post.
 *
 * @param api - Authenticated browser API client.
 * @param id - Gallery post identifier.
 * @param status - Target moderation status.
 * @returns Server response payload.
 */
export function moderateGalleryPost(api: Api, id: string, status: GalleryStatus): Promise<unknown> {
  return api.patch(`/admin/gallery/${id}`, { status });
}

/**
 * Permanently deletes a gallery post.
 *
 * @param api - Authenticated browser API client.
 * @param id - Gallery post identifier.
 */
export function deleteGalleryPost(api: Api, id: string): Promise<void> {
  return api.del(`/admin/gallery/${id}`);
}

/**
 * Saves general store settings.
 *
 * @param api - Authenticated browser API client.
 * @param data - Validated store settings payload.
 * @returns Saved store settings.
 */
export function saveAdminSettings(api: Api, data: StoreSettings): Promise<StoreSettingsDto> {
  return api.patch<StoreSettingsDto>('/admin/settings', data);
}

/**
 * Uploads an image and sets it as the store logo.
 *
 * @param api - Authenticated browser API client.
 * @param file - Image to upload.
 * @returns Store settings with the new logo.
 */
export async function uploadStoreLogo(api: Api, file: Blob): Promise<StoreSettingsDto> {
  const key = await api.upload('/admin/settings/logo/upload-url', file);
  return api.post<StoreSettingsDto>('/admin/settings/logo', { key });
}

/**
 * Removes the store logo, going back to the default mark.
 *
 * @param api - Authenticated browser API client.
 * @returns Store settings without a logo.
 */
export function deleteStoreLogo(api: Api): Promise<StoreSettingsDto> {
  return api.del<StoreSettingsDto>('/admin/settings/logo');
}

/**
 * Adds a user before their first sign-in.
 *
 * @param api - Authenticated browser API client.
 * @param data - Validated name and email.
 * @returns Created user.
 */
export function createAdminUser(api: Api, data: UserCreate): Promise<UserDetailDto> {
  return api.post<UserDetailDto>(ADMIN_PATHS.users, data);
}

/**
 * Edits a user. Changing the email also changes the user's ID.
 *
 * @param api - Authenticated browser API client.
 * @param id - User identifier.
 * @param data - Fields to update.
 * @returns Updated user.
 */
export function updateAdminUser(api: Api, id: string, data: UserUpdate): Promise<UserDetailDto> {
  return api.patch<UserDetailDto>(ADMIN_PATHS.user(id), data);
}

/**
 * Deletes a customer with their photos and favorites.
 *
 * @param api - Authenticated browser API client.
 * @param id - User identifier.
 */
export function deleteAdminUser(api: Api, id: string): Promise<void> {
  return api.del(ADMIN_PATHS.user(id));
}

/**
 * Triggers a manual backup of store data.
 *
 * @param api - Authenticated browser API client.
 * @returns Backup result containing the archive filename, or `null` if backups are unconfigured.
 */
export function createAdminBackup(api: Api): Promise<{ file: string | null }> {
  return api.post<{ file: string | null }>('/admin/backup');
}
