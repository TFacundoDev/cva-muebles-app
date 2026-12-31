import type { SettingsSectionProps } from './section-props';
import { SettingsCard } from './settings-card';
import { SettingsFieldRow, settingsControlProps } from './settings-field';
import { WorkshopPreview } from './workshop-preview';

/**
 * Workshop story, with a sample of the home page section.
 *
 * @returns Settings card.
 */
export function AboutSection({ form, errors, update }: SettingsSectionProps) {
  return (
    <SettingsCard
      title="El taller"
      icon="leaf"
      tone="ink"
      preview={<WorkshopPreview title={form.aboutTitle} text={form.aboutText} />}
    >
      <SettingsFieldRow field="aboutTitle" label="Título" errors={errors}>
        <input
          {...settingsControlProps('aboutTitle', errors)}
          value={form.aboutTitle}
          onChange={(event) => update('aboutTitle', event.target.value)}
          maxLength={100}
          className="field"
        />
      </SettingsFieldRow>
      <SettingsFieldRow field="aboutText" label="Historia del taller" errors={errors}>
        <textarea
          {...settingsControlProps('aboutText', errors)}
          rows={6}
          value={form.aboutText}
          onChange={(event) => update('aboutText', event.target.value)}
          maxLength={1500}
          className="field"
        />
      </SettingsFieldRow>
    </SettingsCard>
  );
}
