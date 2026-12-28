import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';
import { Brand } from './brand';

/**
 * Slim header for screens without the sidebar.
 *
 * @returns Brand and storefront link, hidden from the `lg` breakpoint up.
 */
export function TopBar({ logoUrl }: { logoUrl?: string | null }) {
  return (
    <header className="flex items-center justify-between gap-3 bg-ink px-4 py-1.5 text-white lg:hidden">
      <Brand logoUrl={logoUrl} />
      <Link
        href="/"
        aria-label="Ver la tienda"
        className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-white/20 transition-colors hover:border-tint focus-visible:outline-tint"
      >
        <Icon name="store" size={20} />
      </Link>
    </header>
  );
}
