import { type LogoControls, LogoField } from './logo-field';
import type { SettingsSectionProps } from './section-props';
import { SettingsCard } from './settings-card';
import { SettingsFieldRow, settingsControlProps } from './settings-field';
import { ShopSign } from './shop-sign';

/**
 * Logo, store name, and tagline, with a sample drawn as the shop sign.
 *
 * @returns Settings card.
 */
export function BusinessSection({ form, errors, update, logo }: SettingsSectionProps & { logo: LogoControls }) {
  return (
    <SettingsCard
      title="Negocio"
      icon="store"
      tone="oak"
      preview={<ShopSign name={form.storeName} tagline={form.tagline} logoUrl={logo.url} />}
    >
      <LogoField logo={logo} />
      <SettingsFieldRow field="storeName" label="Nombre" errors={errors}>
        <input
          {...settingsControlProps('storeName', errors)}
          value={form.storeName}
          onChange={(event) => update('storeName', event.target.value)}
          maxLength={60}
          className="field"
        />
      </SettingsFieldRow>
      <SettingsFieldRow field="tagline" label="Bajada del logo" errors={errors}>
        <input
          {...settingsControlProps('tagline', errors)}
          value={form.tagline}
          onChange={(event) => update('tagline', event.target.value)}
          maxLength={80}
          className="field"
        />
      </SettingsFieldRow>
    </SettingsCard>
  );
}
