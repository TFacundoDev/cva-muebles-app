'use client';

import type { CategoryDto } from '@cva/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useOptionalAuth } from '@/shared/auth/auth-context';
import { useOptionalFavorites } from '@/shared/favorites/favorites-context';
import { CvaLogo } from './cva-logo';
import { Icon } from './ui';
import { UserAvatar } from './user-avatar';

function firstName(displayName: string): string {
  const first = displayName.trim().split(/\s+/)[0];
  return first || displayName;
}

interface Props {
  storeName: string;
  tagline: string;
  logoUrl?: string | null;
  categories: CategoryDto[];
  whatsappLink: string | null;
}

/**
 * Compact charcoal store header. On desktop: logo, navigation, and actions in a single row.
 * On mobile: logo, WhatsApp, and a button that toggles the menu drawer.
 */
export function SiteHeader({ storeName, tagline, logoUrl, categories, whatsappLink }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const auth = useOptionalAuth();
  const favorites = useOptionalFavorites();
  const user = auth?.status === 'user' ? auth.me : null;
  const favCount = favorites?.count ?? 0;

  // Close the mobile menu when navigating to another page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname triggers closing the menu on navigation
  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { href: '/', label: 'Inicio', active: pathname === '/' },
    { href: '/muebles', label: 'Catálogo', active: pathname.startsWith('/muebles') },
    { href: '/galeria', label: 'Galería', active: pathname.startsWith('/galeria') },
    { href: '/contacto', label: 'Contacto', active: pathname === '/contacto' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ink text-[#faf8f5]">
      <div className="wrap flex h-14 min-h-[56px] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 lg:justify-self-start">
          <CvaLogo logoUrl={logoUrl} />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-serif text-[20px] font-bold tracking-tight text-[#faf8f5]">{storeName}</span>
            {tagline && (
              <span className="mt-1 hidden truncate text-[11px] uppercase tracking-[0.18em] text-[#c9c0b6] sm:block">
                {tagline}
              </span>
            )}
          </span>
        </Link>

        {/* Desktop */}
        <nav aria-label="Principal" className="hidden items-center gap-7 lg:flex lg:justify-self-center">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? 'page' : undefined}
              className={`text-[15px] transition-colors ${
                link.active ? 'font-semibold text-white' : 'font-medium text-[#ded6cc] hover:text-white'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex lg:justify-self-end">
          {user ? (
            <Link
              href="/mi-cuenta"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pl-1 pr-3 text-[14px] font-medium text-[#faf8f5] transition-colors hover:border-white/30 hover:bg-white/10"
            >
              <UserAvatar name={user.displayName} avatarUrl={user.avatarUrl} size="xs" />
              <span className="max-w-[110px] truncate">{firstName(user.displayName)}</span>
              {favCount > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#9e4a28] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {favCount}
                  <span className="sr-only"> favoritos</span>
                </span>
              )}
            </Link>
          ) : (
            <Link
              href="/ingresar"
              className="text-[14px] font-medium text-[#d6cec5] transition-colors hover:text-white"
            >
              Ingresar
            </Link>
          )}
          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-full bg-wa px-4 py-1.5 text-[14px] font-semibold text-white transition-colors hover:bg-wa-dark"
            >
              WhatsApp
            </a>
          )}
        </div>

        {/* Mobile */}
        <div className="flex flex-none items-center gap-2 lg:hidden">
          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Escribir por WhatsApp"
              className="inline-flex h-9 items-center justify-center rounded-full bg-wa px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-wa-dark"
            >
              WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="menu-movil"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-[#faf8f5] transition-colors hover:bg-white/10"
          >
            <Icon name={open ? 'x' : 'menu'} size={19} />
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="menu-movil"
          aria-label="Menú"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-56px)] overflow-y-auto border-b border-white/10 bg-[#27221e] shadow-[0_12px_24px_rgba(0,0,0,.35)] lg:hidden"
        >
          <div className="wrap flex flex-col pb-5 pt-1">
            <MenuLink href="/" label="Inicio" big />
            <MenuLink href="/muebles" label="Catálogo" big />
            {categories.map((category) => (
              <MenuLink key={category.id} href={`/muebles/${category.slug}`} label={category.name} />
            ))}
            <MenuLink href="/galeria" label="Galería de clientes" big />
            <MenuLink href="/galeria/subir" label="Subir mi foto" />
            <MenuLink
              href="/contacto"
              label="Contacto"
              big
              active={pathname === '/contacto'}
              onNavigate={() => setOpen(false)}
            />
            <div className="mt-5 flex flex-col gap-2.5">
              {user ? (
                <Link
                  href="/mi-cuenta"
                  className="btn border-white/25 text-[#faf8f5] hover:bg-white/10 hover:text-white"
                >
                  <UserAvatar name={user.displayName} avatarUrl={user.avatarUrl} size="xs" />
                  <span>Mi cuenta</span>
                  {favCount > 0 && (
                    <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#9e4a28] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                      {favCount}
                    </span>
                  )}
                </Link>
              ) : (
                <Link
                  href="/ingresar"
                  className="btn border-white/25 text-[#faf8f5] hover:bg-white/10 hover:text-white"
                >
                  Ingresar
                </Link>
              )}
              {whatsappLink && (
                <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="btn btn-wa">
                  <Icon name="phone" size={18} /> Escribir por WhatsApp
                </a>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

function MenuLink({
  href,
  label,
  big = false,
  active = false,
  onNavigate,
}: {
  href: string;
  label: string;
  big?: boolean;
  active?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[48px] items-center justify-between border-b border-white/10 ${
        big ? 'font-serif text-[20px] font-semibold text-[#f2ece4]' : 'pl-4 text-[15px] text-[#c9c0b6]'
      }`}
    >
      {label}
      <Icon name="right" size={18} />
    </Link>
  );
}
