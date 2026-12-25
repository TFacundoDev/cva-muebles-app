import { CACHE_TAGS, type GalleryPostDto, type Paginated } from '@cva/shared';
import { readExisting, toQuery } from '@/shared/api/server-client';

/**
 * Fetches approved customer gallery posts for public store rendering.
 *
 * @param filters - Optional product ID, category slug, and pagination parameters.
 * @returns Paginated gallery post DTOs.
 */
export function getGallery(
  filters: { productId?: string; category?: string; page?: number; pageSize?: number } = {},
): Promise<Paginated<GalleryPostDto>> {
  return readExisting(`/gallery${toQuery(filters)}`, [CACHE_TAGS.gallery, CACHE_TAGS.products]);
}
