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

/** Obtiene el detalle completo de un producto para edición en el panel. */
export function getAdminProduct(api: Api, id: string): Promise<ProductAdminDto> {
  return api.get<ProductAdminDto>(`/admin/products/${id}`);
}

/** Crea un nuevo producto desde el editor admin. */
export function createAdminProduct(api: Api, data: Record<string, unknown>): Promise<ProductAdminDto> {
  return api.post<ProductAdminDto>('/admin/products', data);
}

/** Actualiza parcialmente un producto existente (datos o estado). */
export function updateAdminProduct(api: Api, id: string, data: Record<string, unknown>): Promise<ProductAdminDto> {
  return api.patch<ProductAdminDto>(`/admin/products/${id}`, data);
}

/** Elimina un producto del catálogo. */
export function deleteAdminProduct(api: Api, id: string): Promise<void> {
  return api.del(`/admin/products/${id}`);
}

/** Sube una imagen de producto y devuelve su key en almacenamiento. */
export function uploadProductImage(
  api: Api,
  productId: string,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload(`/admin/products/${productId}/images/upload-url`, file, undefined, onProgress);
}

/** Registra una imagen subida en un producto. */
export function addProductImage(api: Api, productId: string, key: string): Promise<ImageDto> {
  return api.post<ImageDto>(`/admin/products/${productId}/images`, { key });
}

/** Reordena las imágenes de un producto según el arreglo de IDs. */
export function reorderProductImages(api: Api, productId: string, ids: string[]): Promise<ImageDto[]> {
  return api.put<ImageDto[]>(`/admin/products/${productId}/images/order`, { ids });
}

/** Elimina una imagen de un producto. */
export function deleteProductImage(api: Api, productId: string, imageId: string): Promise<void> {
  return api.del(`/admin/products/${productId}/images/${imageId}`);
}

/** Consulta el estado del modelo 3D de un producto. */
export function getProductModel(api: Api, productId: string): Promise<ModelAdminDto> {
  return api.get<ModelAdminDto>(`/admin/products/${productId}/model`);
}

/** Sube un archivo (.glb o imagen) asociado al modelo 3D de un producto. */
export function uploadProductModelFile(
  api: Api,
  productId: string,
  file: Blob,
  kind: 'model' | 'image',
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return api.upload(`/admin/products/${productId}/model/upload-url`, file, { kind }, onProgress);
}

/** Adjunta un modelo 3D subido manualmente al producto. */
export function attachProductModel(
  api: Api,
  productId: string,
  payload: { source: ModelSourceKind; key: string },
): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model`, payload);
}

/** Solicita la generación del modelo 3D por IA a partir de fotos subidas. */
export function generateProductModelWithAi(
  api: Api,
  productId: string,
  imageKeys: string[],
): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model`, { source: 'ai', imageKeys });
}

/** Guarda la imagen poster generada para el modelo 3D del producto. */
export function saveProductModelPoster(api: Api, productId: string, key: string): Promise<ModelAdminDto> {
  return api.post<ModelAdminDto>(`/admin/products/${productId}/model/poster`, { key });
}

/** Elimina el modelo 3D asociado a un producto. */
export function deleteProductModel(api: Api, productId: string): Promise<void> {
  return api.del(`/admin/products/${productId}/model`);
}

/** Crea una nueva categoría de productos. */
export function createAdminCategory(api: Api, name: string): Promise<unknown> {
  return api.post('/admin/categories', { name });
}

/** Actualiza el nombre o el orden de una categoría. */
export function updateAdminCategory(
  api: Api,
  id: string,
  data: { name?: string; sortOrder?: number },
): Promise<unknown> {
  return api.patch(`/admin/categories/${id}`, data);
}

/** Elimina una categoría. */
export function deleteAdminCategory(api: Api, id: string): Promise<void> {
  return api.del(`/admin/categories/${id}`);
}

/** Cambia el estado de moderación de una publicación en la galería. */
export function moderateGalleryPost(api: Api, id: string, status: GalleryStatus): Promise<unknown> {
  return api.patch(`/admin/gallery/${id}`, { status });
}

/** Elimina permanentemente una publicación de la galería. */
export function deleteGalleryPost(api: Api, id: string): Promise<void> {
  return api.del(`/admin/gallery/${id}`);
}

/** Guarda los ajustes generales de la tienda. */
export function saveAdminSettings(api: Api, data: StoreSettings): Promise<StoreSettings> {
  return api.patch<StoreSettings>('/admin/settings', data);
}

/** Genera un respaldo manual de los datos de la tienda. */
export function createAdminBackup(api: Api): Promise<{ file: string | null }> {
  return api.post<{ file: string | null }>('/admin/backup');
}
