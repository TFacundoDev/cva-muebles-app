import { CACHE_TAGS, type StoreSettingsDto } from '@cva/shared';
import { readExisting } from '@/shared/api/server-client';

/**
 * Fetches public store configuration and branding settings for SSR pages.
 *
 * @returns Public store settings object.
 */
export function getSettings(): Promise<StoreSettingsDto> {
  return readExisting('/settings/public', [CACHE_TAGS.settings]);
}
