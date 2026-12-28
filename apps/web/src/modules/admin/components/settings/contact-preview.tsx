import type { StoreSettings } from '@cva/shared';
import { Icon } from '@/shared/ui/ui';
import { isMapEmbedUrl } from '../../utils/settings-form';

/**
 * Contact block as customers see it: address, hours, and map. The map only loads for
 * Google Maps embeds and cannot be interacted with.
 *
 * @returns Non-interactive sample.
 */
export function ContactPreview({ form }: { form: StoreSettings }) {
  const fullAddress = [form.address, form.city].filter(Boolean).join(', ');
  return (
    <figure aria-label="Así se ve la ubicación" className="flex flex-col gap-3 rounded-xl bg-tint p-3">
      <p className="flex items-start gap-2.5 text-[15px]">
        <Icon name="pin" size={18} className="mt-0.5 text-acc" />
        <span className="min-w-0 break-words">{fullAddress || 'Corrientes, Argentina'}</span>
      </p>
      {form.hours && (
        <p className="flex items-start gap-2.5 text-[15px]">
          <Icon name="clock" size={18} className="mt-0.5 text-acc" />
          <span className="min-w-0 break-words">{form.hours}</span>
        </p>
      )}
      <div className="h-44 overflow-hidden rounded-lg border border-line bg-white">
        {isMapEmbedUrl(form.mapEmbedUrl) ? (
          <iframe
            src={form.mapEmbedUrl.trim()}
            title="Muestra del mapa"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            tabIndex={-1}
            inert
            className="h-full w-full border-0"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-panel">
            <Icon name="pin" size={32} className="text-oak" />
          </div>
        )}
      </div>
    </figure>
  );
}
