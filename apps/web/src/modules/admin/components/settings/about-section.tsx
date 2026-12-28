import type { SettingsSectionProps } from './section-props';
import { SettingsCard } from './settings-card';
import { SettingsFieldRow, settingsControlProps } from './settings-field';

/**
 * Workshop story, with a sample of the home page section.
 *
 * @returns Settings card.
 */
export function AboutSection({ form, errors, update }: SettingsSectionProps) {
  const paragraphs = form.aboutText.trim().split(/\n{2,}/);
  return (
    <SettingsCard
      title="El taller"
      preview={
        <figure aria-label="Así se ve en el inicio">
          {form.aboutText.trim() ? (
            <div className="flex flex-col gap-2.5 rounded-xl bg-ink p-4 break-words text-[#faf8f5]">
              <p className="font-serif text-[22px] leading-tight font-semibold">{form.aboutTitle || 'El taller'}</p>
              {paragraphs.map((paragraph, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs are plain text without identity.
                <p key={index} className="text-[14px] leading-relaxed text-[#d8cfc5]">
                  {paragraph}
                </p>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-tint p-4 text-[14px] text-muted">La sección no se muestra.</p>
          )}
        </figure>
      }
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
