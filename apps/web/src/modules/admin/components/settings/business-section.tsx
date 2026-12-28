import { CvaLogo } from '@/shared/ui/cva-logo';
import type { SettingsSectionProps } from './section-props';
import { SettingsCard } from './settings-card';
import { SettingsFieldRow, settingsControlProps } from './settings-field';

/**
 * Store name and tagline, with a sample of the store's header bar.
 *
 * @returns Settings card.
 */
export function BusinessSection({ form, errors, update }: SettingsSectionProps) {
  return (
    <SettingsCard
      title="Negocio"
      preview={
        <figure aria-label="Así se ve el encabezado" className="flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3">
          <CvaLogo />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-serif text-[20px] font-bold tracking-tight text-[#faf8f5]">
              {form.storeName}
            </span>
            {form.tagline && (
              <span className="mt-1 truncate text-[11px] uppercase tracking-[0.18em] text-footer">{form.tagline}</span>
            )}
          </span>
        </figure>
      }
    >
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
