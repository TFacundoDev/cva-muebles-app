import { buildWhatsAppLink, type StoreSettings } from '@cva/shared';
import Link from 'next/link';
import { storeDirectionsUrl, storeMapUrl } from '@/shared/lib/store-map';
import { Icon, SectionTitle } from '@/shared/ui/ui';

/**
 * Store contact and workshop location view featuring business hours, WhatsApp link,
 * custom-measurement guidance, and an embedded map.
 *
 * @param props - Component properties.
 * @returns Rendered contact page section.
 */
export function ContactView({
  settings,
}: {
  /** Store configuration with address, hours, WhatsApp number, and map URLs. */
  settings: StoreSettings;
}) {
  const fullAddress = [settings.address, settings.city].filter(Boolean).join(', ');
  const whatsappLink = buildWhatsAppLink(settings.whatsappNumber, 'Hola, quería hacer una consulta.');

  const mapUrl = storeMapUrl(settings);
  const directions = storeDirectionsUrl(settings);

  return (
    <section className="wrap flex flex-col gap-8 pt-8 md:gap-10 md:pt-12">
      <div className="flex flex-col gap-4">
        <nav aria-label="Migas de pan" className="flex items-center gap-2 text-[14px] text-muted">
          <Link href="/" className="transition-colors hover:text-ink">
            Inicio
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-ink">Contacto</span>
        </nav>
        <SectionTitle
          as="h1"
          size="lg"
          eyebrow="CONTACTO"
          title="Visitá el taller o escribinos"
          subtitle="Venite a ver y tocar la madera, o consultanos directo por WhatsApp."
        />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-sm md:p-7">
            <ul className="flex flex-col gap-4 text-[16px]">
              <li className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-acc">
                  <Icon name="pin" size={18} />
                </span>
                <div className="flex flex-col">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Dirección</span>
                  <span className="text-ink">{fullAddress || 'Corrientes, Argentina'}</span>
                </div>
              </li>

              {settings.hours && (
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-acc">
                    <Icon name="clock" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Horarios</span>
                    <span className="text-ink">{settings.hours}</span>
                  </div>
                </li>
              )}

              {settings.whatsappNumber && (
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-acc">
                    <Icon name="phone" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">WhatsApp</span>
                    <span className="text-ink">+{settings.whatsappNumber}</span>
                  </div>
                </li>
              )}
            </ul>

            {(whatsappLink || directions) && (
              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-wa !px-5 !py-3 !text-[15px]"
                  >
                    <Icon name="phone" size={18} /> Escribinos por WhatsApp
                  </a>
                )}
                {directions && (
                  <a
                    href={directions}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary !px-5 !py-3 !text-[15px]"
                  >
                    <Icon name="pin" size={18} /> Cómo llegar
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl bg-ink p-6 text-[#faf8f5]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#e08c69]">A MEDIDA</span>
            <h2 className="font-serif text-[24px] leading-tight text-white">¿Querés un mueble con tus medidas?</h2>
            <ul className="space-y-2 pt-1 text-[15px] text-[#ded6cc]">
              <li className="flex items-start gap-2.5">
                <Icon name="check" size={17} className="mt-0.5 text-[#e08c69]" />
                <span>Elegí la madera maciza que mejor va con tu espacio.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Icon name="check" size={17} className="mt-0.5 text-[#e08c69]" />
                <span>Pasanos ancho, profundidad y alto aproximados.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Icon name="check" size={17} className="mt-0.5 text-[#e08c69]" />
                <span>Recibís presupuesto directo con el carpintero.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="flex min-h-[360px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-line bg-white shadow-sm md:min-h-[460px]">
            {mapUrl ? (
              <iframe
                src={mapUrl}
                title="Mapa con la ubicación del taller"
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full min-h-[360px] w-full border-0 md:min-h-[460px]"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 p-8 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-tint text-acc">
                  <Icon name="pin" size={28} />
                </span>
                <h2 className="font-serif text-[24px] text-ink">{settings.city || 'Corrientes, Argentina'}</h2>
                {settings.address && <p className="max-w-sm text-[15px] text-muted">{settings.address}</p>}
                <Link href="/muebles" className="btn btn-outline mt-2 !px-5 !py-2.5 !text-[14px]">
                  Ver catálogo de muebles
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
