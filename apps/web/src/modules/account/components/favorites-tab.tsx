'use client';

import { buildFavoritesWhatsAppText, buildWhatsAppLink } from '@cva/shared';
import Link from 'next/link';
import { ProductCard } from '@/modules/catalog/components/product-card';
import { useFavorites } from '@/shared/favorites/favorites-context';
import { Icon, Spinner } from '@/shared/ui/ui';

/**
 * Account tab listing the user's favorited products with a combined WhatsApp inquiry action.
 *
 * @param props - Component properties.
 * @returns Favorites grid, empty state, or loading spinner.
 */
export function FavoritesTab({
  whatsappNumber,
}: {
  /** Store WhatsApp number used to build the prefilled inquiry link. */
  whatsappNumber: string;
}) {
  const { items, loading } = useFavorites();

  if (loading && items.length === 0) {
    return (
      <div className="card flex justify-center p-10">
        <Spinner label="Cargando tus favoritos…" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 px-6 py-12 text-center sm:py-16">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-tint text-acc">
          <Icon name="heart" size={26} />
        </span>
        <div className="flex max-w-md flex-col gap-1.5">
          <h2 className="font-serif text-[24px] text-ink">Todavía no guardaste favoritos</h2>
          <p className="text-[15px] text-muted">
            Tocá el corazón en cualquier mueble del catálogo para tenerlo a mano y consultarnos todo junto por WhatsApp.
          </p>
        </div>
        <Link href="/muebles" className="btn btn-primary mt-1">
          Explorar el catálogo
        </Link>
      </div>
    );
  }

  const whatsappUrl = whatsappNumber
    ? buildWhatsAppLink(whatsappNumber, buildFavoritesWhatsAppText(items.map((item) => item.name)))
    : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <p className="text-[15px] text-muted">
          Tenés{' '}
          <strong className="font-semibold text-ink">
            {items.length} {items.length === 1 ? 'mueble guardado' : 'muebles guardados'}
          </strong>
          .
        </p>
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-wa !px-4 !py-2.5 !text-[14px]"
          >
            <Icon name="phone" size={17} /> Consultar mis favoritos por WhatsApp
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        {items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
