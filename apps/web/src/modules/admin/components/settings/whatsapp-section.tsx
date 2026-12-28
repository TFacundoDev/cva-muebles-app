import { buildWhatsAppLink } from '@cva/shared';
import { cleanWhatsappNumber } from '../../utils/settings-form';
import { ChatPreview } from './chat-preview';
import { MessageField } from './message-field';
import type { SettingsSectionProps } from './section-props';
import { SettingsCard } from './settings-card';
import { SettingsFieldRow, settingsControlProps } from './settings-field';

/** Message as the customer would send it for an example product. */
function sampleMessage(template: string): string {
  // The number does not matter here; the link builder fills the placeholders the same way the store does.
  const link = buildWhatsAppLink('1', template, {
    producto: 'Sillón Algarrobo',
    link: 'https://…/sillon-algarrobo',
  });
  return decodeURIComponent(link?.split('text=')[1] ?? '');
}

/**
 * WhatsApp number and prefilled message, with a sample chat.
 *
 * @returns Settings card.
 */
export function WhatsappSection({ form, errors, update, logoUrl }: SettingsSectionProps & { logoUrl: string | null }) {
  return (
    <SettingsCard
      title="WhatsApp"
      icon="phone"
      tone="pine"
      missing={!form.whatsappNumber && 'Sin número'}
      preview={
        <ChatPreview
          name={form.storeName}
          number={form.whatsappNumber}
          message={sampleMessage(form.whatsappMessage)}
          logoUrl={logoUrl}
        />
      }
    >
      <SettingsFieldRow field="whatsappNumber" label="Número" errors={errors} hint="549 + 379 + número, sin el 15">
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[15px] text-muted"
          >
            +
          </span>
          <input
            {...settingsControlProps('whatsappNumber', errors)}
            inputMode="numeric"
            value={form.whatsappNumber}
            onChange={(event) => update('whatsappNumber', cleanWhatsappNumber(event.target.value))}
            placeholder="5493794123456"
            className="field !pl-7"
          />
        </div>
      </SettingsFieldRow>
      <MessageField
        value={form.whatsappMessage}
        errors={errors}
        onChange={(value) => update('whatsappMessage', value)}
      />
    </SettingsCard>
  );
}
