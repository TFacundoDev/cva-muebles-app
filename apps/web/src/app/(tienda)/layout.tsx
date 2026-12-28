import { buildWhatsAppLink, DEFAULT_SETTINGS, type StoreSettingsDto } from '@cva/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { getCategories } from '@/modules/catalog/services/catalog.server';
import { getSettings } from '@/modules/store/services/store.server';
import { orWhenDown } from '@/shared/api/server-client';
import { AuthProvider } from '@/shared/auth/auth-context';
import { FavoritesProvider } from '@/shared/favorites/favorites-context';
import { CvaLogo } from '@/shared/ui/cva-logo';
import { SiteHeader } from '@/shared/ui/site-header';

/** Public store shell: header and footer with store details. */
export default async function StoreLayout({ children }: { children: ReactNode }) {
  // The shell must never bring down the whole site: without the API or a cached copy, render basic defaults.
  const [settings, categories] = await Promise.all([
    orWhenDown<StoreSettingsDto>(getSettings(), DEFAULT_SETTINGS),
    orWhenDown(getCategories(), []),
  ]);
  const whatsappLink = buildWhatsAppLink(settings.whatsappNumber, 'Hola, quería hacer una consulta.');

  return (
    <AuthProvider>
      <FavoritesProvider>
        <div className="flex min-h-screen flex-col">
          <a
            href="#contenido"
            className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-bg focus:px-4 focus:py-2"
          >
            Saltar al contenido
          </a>
          <SiteHeader
            storeName={settings.storeName}
            tagline={settings.tagline}
            logoUrl={settings.logoUrl}
            categories={categories}
            whatsappLink={whatsappLink}
          />
          <main id="contenido" className="flex-1">
            {children}
          </main>
          <footer className="mt-16 bg-[#181412] text-footer md:mt-20">
            <div className="wrap grid gap-8 py-9 text-[14px] sm:grid-cols-2 lg:grid-cols-3 md:py-10">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2.5">
                  <CvaLogo size="sm" logoUrl={settings.logoUrl} />
                  <span className="font-serif text-[22px] font-bold text-white">{settings.storeName}</span>
                </div>
                <span className="max-w-[320px] leading-relaxed">
                  Muebles de madera hechos a mano. Miralos en 3D y probalos en tu casa antes de consultar.
                </span>
              </div>
              <nav aria-label="Pie de página" className="flex flex-col gap-1">
                <b className="mb-1 font-semibold text-white">Tienda</b>
                <Link href="/muebles" className="py-1 hover:underline">
                  Catálogo
                </Link>
                <Link href="/galeria" className="py-1 hover:underline">
                  Galería de clientes
                </Link>
                <Link href="/galeria/subir" className="py-1 hover:underline">
                  Subir mi foto
                </Link>
                <Link href="/privacidad" className="py-1 hover:underline">
                  Privacidad
                </Link>
                <Link href="/admin" className="py-1 hover:underline">
                  Panel del dueño
                </Link>
              </nav>
              <div className="flex flex-col gap-2">
                <b className="font-semibold text-white">Contacto</b>
                {settings.address && (
                  <span>
                    {settings.address}
                    {settings.city && `, ${settings.city}`}
                  </span>
                )}
                {settings.hours && <span>{settings.hours}</span>}
                {whatsappLink && (
                  <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    WhatsApp +{settings.whatsappNumber}
                  </a>
                )}
                {!settings.address && !settings.hours && !whatsappLink && (
                  <span>{settings.city || 'Corrientes, Argentina'}</span>
                )}
              </div>
            </div>
          </footer>
        </div>
      </FavoritesProvider>
    </AuthProvider>
  );
}
