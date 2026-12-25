// Shared constants used by both the web app and the API.

/** Allowed visibility states for a catalog product. */
export const PRODUCT_STATUSES = ['draft', 'published', 'hidden'] as const;
/** Visibility status of a product in the catalog. */
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Processing states for a product's 3D model pipeline. */
export const MODEL_STATUSES = ['pending', 'processing', 'ready', 'error'] as const;
/** Processing status of a 3D model. */
export type ModelStatus = (typeof MODEL_STATUSES)[number];

/** Supported origins for a product's 3D model. */
export const MODEL_SOURCES = ['upload', 'scan', 'ai', 'custom'] as const;
/** Origin kind of a 3D model. */
export type ModelSourceKind = (typeof MODEL_SOURCES)[number];

/** Moderation states for customer-submitted gallery posts. */
export const GALLERY_STATUSES = ['pending', 'approved', 'rejected', 'hidden'] as const;
/** Moderation status of a gallery post. */
export type GalleryStatus = (typeof GALLERY_STATUSES)[number];

/** User authorization roles across the storefront and admin panel. */
export const ROLES = ['customer', 'owner'] as const;
/** User role in the application. */
export type Role = (typeof ROLES)[number];

/** Accepted MIME types for image uploads. */
export const IMAGE_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Accepted MIME types for `.glb` 3D model uploads. */
export const MODEL_CONTENT_TYPES = ['model/gltf-binary', 'application/octet-stream'] as const;

/** Maximum allowed file size per uploaded photo (10 MB). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per photo
/** Maximum allowed file size for an uploaded 3D model (100 MB). */
export const MAX_MODEL_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB for the original file
/** Target optimized `.glb` size threshold before emitting a size warning (2 MB). */
export const TARGET_MODEL_BYTES = 2 * 1024 * 1024; // target size for optimized .glb (exceeding only warns)

/** Maximum number of pending gallery submissions allowed per customer. */
export const MAX_PENDING_GALLERY_POSTS = 5; // pending photos per customer
/** Maximum number of reference photos accepted for AI 3D model generation. */
export const MAX_AI_IMAGES = 4;

/** Localized Spanish UI labels for product statuses. */
export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Borrador',
  published: 'Publicado',
  hidden: 'Oculto',
};

/** Localized Spanish UI labels for 3D model processing statuses. */
export const MODEL_STATUS_LABELS: Record<ModelStatus, string> = {
  pending: 'En cola',
  processing: 'Procesando',
  ready: 'Listo',
  error: 'Error',
};

/** Localized Spanish UI labels for 3D model origins. */
export const MODEL_SOURCE_LABELS: Record<ModelSourceKind, string> = {
  upload: 'Archivo .glb',
  scan: 'Escaneo con el celular',
  ai: 'IA desde fotos',
  custom: 'Modelado a medida',
};

/** Localized Spanish UI labels for gallery moderation statuses. */
export const GALLERY_STATUS_LABELS: Record<GalleryStatus, string> = {
  pending: 'Pendiente',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  hidden: 'Oculta',
};

/** Cache tags that the API asks the web app to revalidate. */
export const CACHE_TAGS = {
  products: 'products',
  categories: 'categories',
  gallery: 'gallery',
  settings: 'settings',
} as const;
/** Valid Next.js cache tag identifier used for on-demand revalidation. */
export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];
