import type { FavoritesListDto } from '@cva/shared';
import type { Api } from '@/shared/api/browser-client';

/**
 * Fetches the authenticated user's favorite product IDs and summaries.
 *
 * @param api - Authenticated browser API client.
 * @returns User's favorites list.
 */
export function getFavorites(api: Api): Promise<FavoritesListDto> {
  return api.get<FavoritesListDto>('/me/favorites');
}

/**
 * Adds a product to the authenticated user's favorites.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Identifier of the product to favorite.
 * @returns Confirmation payload containing the product ID.
 */
export function addFavorite(api: Api, productId: string): Promise<{ ok: true; productId: string }> {
  return api.put<{ ok: true; productId: string }>(`/me/favorites/${encodeURIComponent(productId)}`, {});
}

/**
 * Removes a product from the authenticated user's favorites.
 *
 * @param api - Authenticated browser API client.
 * @param productId - Identifier of the product to remove.
 * @returns Confirmation payload containing the product ID.
 */
export function removeFavorite(api: Api, productId: string): Promise<{ ok: true; productId: string }> {
  return api.del(`/me/favorites/${encodeURIComponent(productId)}`).then(() => ({ ok: true as const, productId }));
}
