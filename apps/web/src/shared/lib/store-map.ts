import type { StoreSettings } from '@cva/shared';

type Place = Pick<StoreSettings, 'address' | 'city'>;

function placeQuery({ address, city }: Place): string | null {
  // A city alone would put the pin in the middle of town, far from the store.
  if (!address.trim()) return null;
  return encodeURIComponent([address.trim(), city.trim(), 'Argentina'].filter(Boolean).join(', '));
}

/**
 * Address of the embedded map: the one the owner pasted, or else a search for the store's address.
 *
 * @returns Google Maps embed URL, or `null` when there is neither.
 */
export function storeMapUrl(settings: Place & Pick<StoreSettings, 'mapEmbedUrl'>): string | null {
  if (settings.mapEmbedUrl.trim()) return settings.mapEmbedUrl.trim();
  const query = placeQuery(settings);
  return query && `https://www.google.com/maps?q=${query}&z=16&output=embed`;
}

/**
 * Link that opens the store in Google Maps: the one the owner pasted, or else a search for its address.
 *
 * @returns Google Maps URL, or `null` when there is neither.
 */
export function storeDirectionsUrl(settings: Place & Pick<StoreSettings, 'mapLink'>): string | null {
  if (settings.mapLink.trim()) return settings.mapLink.trim();
  const query = placeQuery(settings);
  return query && `https://www.google.com/maps/search/?api=1&query=${query}`;
}
