import type { FavoritesListDto } from '@cva/shared';
import type { Api } from '@/shared/api/browser-client';

export function getFavorites(api: Api): Promise<FavoritesListDto> {
  return api.get<FavoritesListDto>('/me/favorites');
}

export function addFavorite(api: Api, productId: string): Promise<{ ok: true; productId: string }> {
  return api.put<{ ok: true; productId: string }>(`/me/favorites/${encodeURIComponent(productId)}`, {});
}

export function removeFavorite(api: Api, productId: string): Promise<{ ok: true; productId: string }> {
  return api.del(`/me/favorites/${encodeURIComponent(productId)}`).then(() => ({ ok: true as const, productId }));
}
