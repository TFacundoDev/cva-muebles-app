import { CACHE_TAGS, type GalleryPostDto, type Paginated } from '@cva/shared';
import { readExisting, toQuery } from '@/shared/api/server-client';

export function getGallery(
  filters: { productId?: string; category?: string; page?: number; pageSize?: number } = {},
): Promise<Paginated<GalleryPostDto>> {
  return readExisting(`/gallery${toQuery(filters)}`, [CACHE_TAGS.gallery, CACHE_TAGS.products]);
}
