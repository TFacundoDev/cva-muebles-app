import { storeMapUrl } from '@/shared/lib/store-map';
import { extractMapSrc } from '../../utils/settings-form';
import { ContactPreview } from './contact-preview';
import type { SettingsSectionProps } from './section-props';
import { SettingsCard } from './settings-card';
import { SettingsFieldRow, settingsControlProps } from './settings-field';

/**
 * Address, opening hours, and map links, with a sample of the contact block.
 *
 * @returns Settings card.
 */
export function LocationSection({ form, errors, update }: SettingsSectionProps) {
  return (
    <SettingsCard
      title="Ubicación y horarios"
      icon="pin"
      tone="brick"
      missing={!storeMapUrl(form) && 'Sin mapa'}
      preview={<ContactPreview form={form} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SettingsFieldRow field="address" label="Dirección" errors={errors}>
          <input
            {...settingsControlProps('address', errors)}
            value={form.address}
            onChange={(event) => update('address', event.target.value)}
            maxLength={160}
            placeholder="Calle y número"
            className="field"
          />
        </SettingsFieldRow>
        <SettingsFieldRow field="city" label="Ciudad" errors={errors}>
          <input
            {...settingsControlProps('city', errors)}
            value={form.city}
            onChange={(event) => update('city', event.target.value)}
            maxLength={80}
            className="field"
          />
        </SettingsFieldRow>
      </div>
      <SettingsFieldRow field="hours" label="Horarios" errors={errors}>
        <input
          {...settingsControlProps('hours', errors)}
          value={form.hours}
          onChange={(event) => update('hours', event.target.value)}
          maxLength={160}
          placeholder="Lunes a sábado de 9 a 13"
          className="field"
        />
      </SettingsFieldRow>
      <SettingsFieldRow
        field="mapLink"
        label="Link de “Cómo llegar”"
        errors={errors}
        hint="Opcional: si queda vacío, lleva a la dirección."
      >
        <input
          {...settingsControlProps('mapLink', errors)}
          type="url"
          value={form.mapLink}
          onChange={(event) => update('mapLink', event.target.value)}
          placeholder="https://maps.app.goo.gl/…"
          className="field"
        />
      </SettingsFieldRow>
      <SettingsFieldRow
        field="mapEmbedUrl"
        label="Mapa"
        errors={errors}
        hint="Opcional, si el punto no cae justo. En Google Maps: Compartir → Insertar un mapa → Copiar HTML."
      >
        <input
          {...settingsControlProps('mapEmbedUrl', errors)}
          type="url"
          value={form.mapEmbedUrl}
          onChange={(event) => update('mapEmbedUrl', extractMapSrc(event.target.value))}
          className="field"
        />
      </SettingsFieldRow>
    </SettingsCard>
  );
}
