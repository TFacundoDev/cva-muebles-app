'use client';

import type { CategoryDto } from '@cva/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CvaLogo } from './cva-logo';
import { Icon } from './ui';

interface Props {
  storeName: string;
  tagline: string;
  categories: CategoryDto[];
  whatsappLink: string | null;
}

/**
 * Encabezado compacto de la tienda en carbón. En escritorio: logo, navegación y acciones en una fila.
 * En el celular quedan el logo, WhatsApp y un botón que despliega el menú.
 */
export function SiteHeader({ storeName, tagline, categories, whatsappLink }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Al cambiar de página se cierra el menú del celular.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname dispara el cierre del menú al navegar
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
          <CvaLogo />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-serif text-[20px] font-bold tracking-tight text-[#faf8f5]">{storeName}</span>
            {tagline && (
              <span className="mt-1 truncate text-[11px] uppercase tracking-[0.18em] text-[#c9c0b6]">{tagline}</span>
            )}
          </span>
        </Link>

        {/* Escritorio */}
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
          <Link href="/ingresar" className="text-[14px] font-medium text-[#d6cec5] transition-colors hover:text-white">
            Ingresar
          </Link>
          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-wa px-4 py-1.5 text-[14px] font-semibold text-white transition-colors hover:bg-wa-dark"
            >
              <Icon name="phone" size={16} /> WhatsApp
            </a>
          )}
        </div>

        {/* Celular */}
        <div className="flex flex-none items-center gap-2 lg:hidden">
          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Escribir por WhatsApp"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-wa text-white transition-colors hover:bg-wa-dark"
            >
              <Icon name="phone" size={17} />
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
              <Link href="/ingresar" className="btn border-white/25 text-[#faf8f5] hover:bg-white/10 hover:text-white">
                Ingresar
              </Link>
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
