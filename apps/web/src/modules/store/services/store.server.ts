import { CACHE_TAGS, type StoreSettings } from '@cva/shared';
import { readExisting } from '@/shared/api/server-client';

export function getSettings(): Promise<StoreSettings> {
  return readExisting('/settings/public', [CACHE_TAGS.settings]);
}
