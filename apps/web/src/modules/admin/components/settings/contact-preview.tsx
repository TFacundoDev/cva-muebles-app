import type { StoreSettings } from '@cva/shared';
import { useState } from 'react';
import { storeDirectionsUrl, storeMapUrl } from '@/shared/lib/store-map';
import { Icon } from '@/shared/ui/ui';
import { useDebounced } from '../../hooks/use-debounced';
import { isMapEmbedUrl } from '../../utils/settings-form';
import { Modal } from '../modal';
import { StreetMap } from './street-map';

function MapFrame({ src, title }: { src: string; title: string }) {
  return (
    <iframe
      src={src}
      title={title}
      loading="lazy"
      allowFullScreen
      referrerPolicy="no-referrer-when-downgrade"
      className="absolute inset-0 h-full w-full border-0"
    />
  );
}

/**
 * Contact block as customers see it: a map to move around in, address, and hours. A drawing
 * takes the place of the map until there is an address.
 *
 * @returns Sample with a button that enlarges the map.
 */
export function ContactPreview({ form }: { form: StoreSettings }) {
  const [enlarged, setEnlarged] = useState(false);
  const fullAddress = [form.address, form.city].filter(Boolean).join(', ');
  // Only Google Maps can be framed, and only once the address is written: each change reloads the map.
  const src = useDebounced(
    storeMapUrl({ ...form, mapEmbedUrl: isMapEmbedUrl(form.mapEmbedUrl) ? form.mapEmbedUrl : '' }),
  );
  const directions = storeDirectionsUrl(form);

  return (
    <figure aria-label="Así se ve la ubicación" className="flex flex-1 flex-col">
      <div className="relative min-h-80 flex-1 overflow-hidden bg-tint">
        {src ? <MapFrame src={src} title="Muestra del mapa" /> : <StreetMap />}
      </div>
      <div className="flex flex-col gap-3 p-5 text-[15px] text-white">
        <p className="flex items-start gap-2.5">
          <Icon name="pin" size={18} className="mt-0.5 text-honey-soft" />
          <span className="min-w-0 break-words">{fullAddress || 'Corrientes, Argentina'}</span>
        </p>
        {form.hours && (
          <p className="flex items-start gap-2.5">
            <Icon name="clock" size={18} className="mt-0.5 text-honey-soft" />
            <span className="min-w-0 break-words">{form.hours}</span>
          </p>
        )}
        {src && (
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-white/35 font-semibold transition-colors hover:bg-white/10 focus-visible:outline-tint"
          >
            <Icon name="expand" size={18} /> Agrandar mapa
          </button>
        )}
      </div>
      {enlarged && src && (
        <Modal title={fullAddress || 'Mapa'} wide onClose={() => setEnlarged(false)}>
          <div className="relative min-h-0 flex-1 bg-tint">
            <MapFrame src={src} title="Mapa grande" />
          </div>
          {directions && (
            <a
              href={directions}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 flex-none items-center justify-center gap-2 font-semibold text-acc"
            >
              <Icon name="pin" size={18} /> Abrir en Google Maps
            </a>
          )}
        </Modal>
      )}
    </figure>
  );
}
