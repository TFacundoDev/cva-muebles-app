'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { useOptionalAuth } from '@/shared/auth/auth-context';
import { Icon } from '@/shared/ui/ui';
import { savePendingFavorite, useOptionalFavorites } from './favorites-context';

/**
 * Toggle button for saving or removing a product from the user's favorites.
 *
 * @remarks
 * Guests clicking the button have the product ID stored as a pending favorite and are
 * redirected to the sign-in page.
 */
export function FavoriteButton({
  productId,
  productName,
  variant = 'overlay',
  className = '',
}: {
  productId: string;
  productName: string;
  variant?: 'overlay' | 'inline';
  className?: string;
}) {
  const auth = useOptionalAuth();
  const favorites = useOptionalFavorites();
  const router = useRouter();
  const pathname = usePathname();

  const active = favorites?.isFavorite(productId) ?? false;
  const label = active
    ? `Quitar ${productName} de favoritos`
    : `Guardar ${productName} en favoritos`;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (auth?.status !== 'user') {
      savePendingFavorite(productId);
      router.push(`/ingresar?next=${encodeURIComponent(pathname || '/')}`);
      return;
    }

    void favorites?.toggle(productId);
  }

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={active}
        aria-label={label}
        className={`btn transition-colors ${
          active
            ? 'border-[#9e4a28]/40 bg-[#f8efe9] text-[#9e4a28] hover:bg-[#f2e2d8]'
            : 'btn-outline'
        } ${className}`}
      >
        <Icon name={active ? 'heart-filled' : 'heart'} size={18} />
        {active ? 'En favoritos' : 'Guardar en favoritos'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      aria-label={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acc sm:h-9 sm:w-9 ${
        active ? 'text-[#9e4a28]' : 'text-ink/75 hover:text-[#9e4a28]'
      } ${className}`}
    >
      <Icon name={active ? 'heart-filled' : 'heart'} size={17} />
    </button>
  );
}
