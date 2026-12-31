import type { IconName } from '@/shared/ui/ui';

/** Destination of the admin panel navigation. */
export interface AdminSection {
  href: string;
  label: string;
  icon: IconName;
  /** Sections without a slot in the phone bottom bar live in its "Más" panel. */
  inBottomBar: boolean;
}

/** Panel sections, in display order. */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { href: '/admin', label: 'Resumen', icon: 'home', inBottomBar: true },
  { href: '/admin/productos', label: 'Productos', icon: 'box', inBottomBar: true },
  { href: '/admin/categorias', label: 'Categorías', icon: 'grid', inBottomBar: true },
  { href: '/admin/galeria', label: 'Galería', icon: 'photo', inBottomBar: true },
  { href: '/admin/ajustes', label: 'Ajustes del local', icon: 'sliders', inBottomBar: false },
  { href: '/admin/usuarios', label: 'Usuarios', icon: 'users', inBottomBar: false },
];

/** Section whose entry shows the number of photos awaiting moderation. */
export const GALLERY_HREF = '/admin/galeria';

/**
 * Tells whether a section is the current one. The overview only matches its exact
 * path, since every other section is nested under it.
 *
 * @param href - Section path.
 * @param pathname - Current path.
 * @returns `true` when the current page belongs to the section.
 */
export function isActiveSection(href: string, pathname: string): boolean {
  return href === '/admin' ? pathname === href : pathname.startsWith(href);
}
