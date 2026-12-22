import { CACHE_TAGS, DEFAULT_SETTINGS, type StoreSettings } from '@cva/shared';
import { readOr } from '@/shared/api/server-client';

export function getSettings(): Promise<StoreSettings> {
  return readOr('/settings/public', [CACHE_TAGS.settings], DEFAULT_SETTINGS);
}
