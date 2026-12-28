import type { StoreSettings } from '@cva/shared';
import type { SettingsErrors, SettingsField } from '../../utils/settings-form';

/** What every group of settings receives. */
export interface SettingsSectionProps {
  form: StoreSettings;
  errors: SettingsErrors;
  update(field: SettingsField, value: string): void;
}
