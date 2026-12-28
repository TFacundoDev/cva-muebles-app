import type { GalleryStatus, ModelSourceKind, ModelStatus, ProductStatus, Role } from './constants.js';
import type { StoreSettings } from './schemas.js';

// API response shapes. Imported by the web app so both sides
// use the exact same field names.

/** Generic paginated API response envelope. */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Full category representation returned by the API. */
export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

/** Lightweight category reference embedded inside product DTOs. */
export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

/** Product image metadata returned by the API. */
export interface ImageDto {
  id: string;
  url: string;
  sortOrder: number;
}

/** Public view of a ready 3D model. */
export interface ModelPublicDto {
  glbUrl: string;
  posterUrl: string | null;
  sizeBytes: number | null;
}

/** Admin panel view of a 3D model, including processing status and diagnostics. */
export interface ModelAdminDto {
  source: ModelSourceKind;
  status: ModelStatus;
  glbUrl: string | null;
  posterUrl: string | null;
  sizeBytes: number | null;
  error: string | null;
  warning: string | null;
  updatedAt: string;
}

/** Summary product representation used in catalog grids and listings. */
export interface ProductSummaryDto {
  id: string;
  name: string;
  slug: string;
  category: CategoryRef;
  price: number | null;
  coverUrl: string | null;
  has3d: boolean;
  woods: string[];
  featured: boolean;
  status: ProductStatus;
}

/** Full product representation including dimensions, gallery images, and 3D model. */
export interface ProductDetailDto extends ProductSummaryDto {
  description: string;
  widthCm: number | null;
  depthCm: number | null;
  heightCm: number | null;
  materials: string;
  images: ImageDto[];
  model: ModelPublicDto | null;
}

/** Admin product detail representation including 3D model processing metadata and timestamps. */
export interface ProductAdminDto extends ProductDetailDto {
  modelAdmin: ModelAdminDto | null;
  createdAt: string;
  updatedAt: string;
}

/** Admin product list row representation including 3D model status and update timestamp. */
export interface ProductAdminSummaryDto extends ProductSummaryDto {
  modelStatus: ModelStatus | null;
  updatedAt: string;
}

/** Available catalog filter facets returned by the API. */
export interface ProductFacetsDto {
  woods: string[];
}

/** Minimal product reference linked to a customer gallery post. */
export interface GalleryProductRef {
  id: string;
  name: string;
  slug: string;
  categorySlug: string;
}

/** Public customer gallery post representation. */
export interface GalleryPostDto {
  id: string;
  imageUrl: string;
  caption: string;
  authorName: string;
  authorAvatarUrl: string | null;
  product: GalleryProductRef | null;
  createdAt: string;
}

/** Admin view of a gallery post including moderation status and author email. */
export interface GalleryAdminDto extends GalleryPostDto {
  status: GalleryStatus;
  authorEmail: string;
  moderatedAt: string | null;
}

/** Authenticated customer view of their own gallery post. */
export interface GalleryMineDto extends GalleryPostDto {
  status: GalleryStatus;
}

/** Aggregate count of gallery posts grouped by moderation status. */
export type GalleryCountsDto = Record<GalleryStatus, number>;

/** Presigned upload instructions returned when requesting a storage upload slot. */
export interface UploadTicketDto {
  key: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
}

/** Authenticated user profile representation. */
export interface MeDto {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: Role;
}

/** User favorites payload containing saved product IDs and their summaries. */
export interface FavoritesListDto {
  productIds: string[];
  items: ProductSummaryDto[];
}

/** Admin view of a registered user including registration time and gallery post count. */
export interface UserAdminDto extends MeDto {
  createdAt: string;
  galleryPosts: number;
  /** Added by the owner and still waiting for that person's first sign-in. */
  pending: boolean;
}

/** Admin view of one user with everything they keep in the store. */
export interface UserDetailDto extends UserAdminDto {
  photos: GalleryMineDto[];
  favorites: ProductSummaryDto[];
}

/** Store settings as served by the API, with the uploaded logo. */
export interface StoreSettingsDto extends StoreSettings {
  /** Public logo URL. Missing or `null` while the store uses the default mark. */
  logoUrl?: string | null;
}

/** Standard error response body returned by the API. */
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  details?: string[];
}
