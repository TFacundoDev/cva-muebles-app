import type { CategoryDto, GalleryPostDto } from '@cva/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GalleryView } from '../gallery-view';

vi.mock('next/link', () => import('@/test/next-link.mock'));

const categories = [
  { id: 'c1', name: 'Mesas', slug: 'mesas' },
  { id: 'c2', name: 'Sillas', slug: 'sillas' },
] as unknown as CategoryDto[];

const post = {
  id: 'g1',
  imageUrl: '/p.jpg',
  caption: 'En el living',
  authorName: 'Lucía',
  authorAvatarUrl: null,
  product: { name: 'Mesa', slug: 'mesa', categorySlug: 'mesas' },
} as unknown as GalleryPostDto;

function setup({ items = [post], total = 1, page = 1, activeCategory = undefined as string | undefined } = {}) {
  render(
    <GalleryView
      categories={categories}
      gallery={{ items, total, page, pageSize: 24 }}
      page={page}
      activeCategory={activeCategory}
    />,
  );
}

describe('GalleryView', () => {
  it('muestra las fotos con enlace al mueble y la invitación a subir una', () => {
    setup();

    const tile = screen.getByRole('link', { name: /En el living/ });
    expect(tile).toHaveAttribute('href', '/muebles/mesas/mesa');
    expect(screen.getByRole('link', { name: 'Subir mi foto' })).toHaveAttribute('href', '/galeria/subir');
    expect(screen.queryByRole('navigation', { name: 'Páginas' })).not.toBeInTheDocument();
  });

  it('enlaza cada filtro de categoría', () => {
    setup();

    const filters = within(screen.getByRole('navigation', { name: 'Filtrar por categoría' }));
    expect(filters.getByRole('link', { name: 'Todas' })).toHaveAttribute('href', '/galeria');
    expect(filters.getByRole('link', { name: 'Sillas' })).toHaveAttribute('href', '/galeria?categoria=sillas');
  });

  it('avisa cuando no hay ninguna foto', () => {
    setup({ items: [], total: 0 });

    expect(screen.getByText('Todavía no hay fotos. ¡La tuya puede ser la primera!')).toBeInTheDocument();
  });

  it('avisa cuando la categoría elegida no tiene fotos', () => {
    setup({ items: [], total: 0, activeCategory: 'sillas' });

    expect(
      screen.getByText('Todavía no hay fotos en esta categoría. ¡La tuya puede ser la primera!'),
    ).toBeInTheDocument();
  });

  it('en la primera página solo ofrece avanzar', () => {
    setup({ total: 25 });

    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Siguiente' })).toHaveAttribute('href', '/galeria?pagina=2');
    expect(screen.queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument();
  });

  it('conserva la categoría al cambiar de página', () => {
    setup({ total: 60, page: 2, activeCategory: 'mesas' });

    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute('href', '/galeria?categoria=mesas');
    expect(screen.getByRole('link', { name: 'Siguiente' })).toHaveAttribute(
      'href',
      '/galeria?categoria=mesas&pagina=3',
    );
  });

  it('en la última página solo ofrece volver', () => {
    setup({ total: 60, page: 3 });

    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute('href', '/galeria?pagina=2');
    expect(screen.queryByRole('link', { name: 'Siguiente' })).not.toBeInTheDocument();
  });
});
