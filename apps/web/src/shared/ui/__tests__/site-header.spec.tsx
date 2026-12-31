import type { CategoryDto, MeDto } from '@cva/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOptionalAuth as mockUseOptionalAuth } from '@/test/auth-context.mock';
import { makeAuth } from '@/test/mocks';
import { SiteHeader } from '../site-header';

const nav = vi.hoisted(() => ({ pathname: '/', favorites: null as { count: number } | null }));

vi.mock('next/link', () => import('@/test/next-link.mock'));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);
vi.mock('@/shared/favorites/favorites-context', () => ({ useOptionalFavorites: () => nav.favorites }));

const categories = [{ id: 'c1', name: 'Mesas', slug: 'mesas' }] as unknown as CategoryDto[];
const me = { id: 'u-1', displayName: 'Lucía Gómez', avatarUrl: null } as unknown as MeDto;

const header = (whatsappLink: string | null = 'https://wa.me/1') => (
  <SiteHeader storeName="CVA Muebles" tagline="Carpintería" categories={categories} whatsappLink={whatsappLink} />
);

describe('SiteHeader', () => {
  beforeEach(() => {
    nav.pathname = '/';
    nav.favorites = null;
    mockUseOptionalAuth.mockReturnValue(makeAuth());
  });

  it('enlaza las secciones y marca la página actual', () => {
    nav.pathname = '/muebles/mesas';
    render(header());

    const main = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(main).getByRole('link', { name: 'Catálogo' })).toHaveAttribute('aria-current', 'page');
    expect(within(main).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
    expect(within(main).getByRole('link', { name: 'Galería' })).toHaveAttribute('href', '/galeria');
    expect(within(main).getByRole('link', { name: 'Contacto' })).toHaveAttribute('href', '/contacto');
    expect(screen.getByRole('link', { name: /CVA Muebles/ })).toHaveAttribute('href', '/');
  });

  it('abre y cierra el menú del celular informando su estado', async () => {
    render(header());
    const toggle = screen.getByRole('button', { name: 'Abrir menú' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Menú' })).not.toBeInTheDocument();

    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAccessibleName('Cerrar menú');
    const menu = screen.getByRole('navigation', { name: 'Menú' });
    expect(within(menu).getByRole('link', { name: 'Mesas' })).toHaveAttribute('href', '/muebles/mesas');
    expect(within(menu).getByRole('link', { name: 'Subir mi foto' })).toHaveAttribute('href', '/galeria/subir');

    await userEvent.click(toggle);

    expect(screen.queryByRole('navigation', { name: 'Menú' })).not.toBeInTheDocument();
  });

  it('cierra el menú al cambiar de página', async () => {
    const view = render(header());
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));

    nav.pathname = '/galeria';
    view.rerender(header());

    expect(screen.queryByRole('navigation', { name: 'Menú' })).not.toBeInTheDocument();
  });

  it('cierra el menú al tocar Contacto estando ya en esa página', async () => {
    nav.pathname = '/contacto';
    render(header());
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const menu = screen.getByRole('navigation', { name: 'Menú' });

    await userEvent.click(within(menu).getByRole('link', { name: 'Contacto' }));

    expect(screen.queryByRole('navigation', { name: 'Menú' })).not.toBeInTheDocument();
  });

  it('invita a ingresar a quien no tiene sesión', async () => {
    render(header());
    expect(screen.getByRole('link', { name: 'Ingresar' })).toHaveAttribute('href', '/ingresar');

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));

    const menu = screen.getByRole('navigation', { name: 'Menú' });
    expect(within(menu).getByRole('link', { name: 'Ingresar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Mi cuenta/ })).not.toBeInTheDocument();
  });

  it('muestra la cuenta con el nombre de pila y los favoritos', async () => {
    nav.favorites = { count: 3 };
    mockUseOptionalAuth.mockReturnValue(makeAuth({ status: 'user', me }));
    render(header());

    const account = screen.getByRole('link', { name: /Lucía/ });
    expect(account).toHaveAttribute('href', '/mi-cuenta');
    expect(account).toHaveTextContent('3 favoritos');
    expect(account).not.toHaveTextContent('Gómez');
    expect(screen.queryByRole('link', { name: 'Ingresar' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));

    const menu = screen.getByRole('navigation', { name: 'Menú' });
    expect(within(menu).getByRole('link', { name: /Mi cuenta/ })).toHaveTextContent('3');
  });

  it('ofrece WhatsApp solo cuando la tienda tiene número', () => {
    const view = render(header());
    expect(screen.getByRole('link', { name: 'Escribir por WhatsApp' })).toHaveAttribute('href', 'https://wa.me/1');

    view.rerender(header(null));

    expect(screen.queryByRole('link', { name: /WhatsApp/ })).not.toBeInTheDocument();
  });
});
